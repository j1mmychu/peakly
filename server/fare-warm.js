'use strict';

// Fare warm + refresh. Travelpayouts fill always runs for missing or
// near-expiry routes. whentofly runs only after that, inside the paced
// daily budget. Startup does not spend checks on a cache that is still fresh.

const fs = require('fs');
const path = require('path');
const fareBudget = require('./fare-budget');
const {
  lookupWindowFares, venueAirports, cacheSnapshot, rememberFare, markMisses,
  windowPairs, prioritizeAirports, routesNeedingRefresh, originCacheStats,
  WARM_ORIGINS, REFRESH_AGE_MS,
} = require('./weekend-fares');

const SCHEDULER_MS = 20 * 60 * 1000;
const UTC_WARM_DELAY_MS = 60 * 1000;

function upcomingFriMon(now = new Date()) {
  const day = now.getUTCDay();
  const daysToFri = day === 5 ? 0 : (5 - day + 7) % 7;
  const fri = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToFri));
  const mon = new Date(fri.getTime() + 3 * 86400000);
  const iso = dt => dt.toISOString().slice(0, 10);
  return { start: iso(fri), end: iso(mon) };
}

function msUntilNextUtcWarm(now = Date.now()) {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 1, 0);
  return Math.max(1000, next - now);
}

function createFareWarmer(opts) {
  const fareService = opts.fareService;
  const catalogPath = opts.catalogPath || path.join(__dirname, '..', 'app.jsx');
  const nowFn = opts.now || (() => new Date());
  let cats = { skiing: [], beach: [] };
  try {
    cats = venueAirports(fs.readFileSync(catalogPath, 'utf8'));
  } catch (err) {
    console.error('[weekend-fares] catalog', err.message);
  }
  const airports = prioritizeAirports(cats.skiing || [], cats.beach || [], nowFn());
  const lastWarmAt = { LAX: null, SFO: null, JFK: null, BOS: null };
  let lastWarmIso = null;
  let running = false;
  let schedulerTimer = null;
  let utcTimer = null;

  const fillCalendarFares = async (origin, aps, window) => {
    const pairs = windowPairs(window.start, window.end);
    let filled = 0;
    const unsettled = new Set();
    const missing = aps.filter(ap => ap !== origin);
    let cursor = 0;
    const worker = async () => {
      while (cursor < missing.length) {
        const dest = missing[cursor++];
        for (const [dep, ret] of pairs) {
          try {
            const out = await fareService.lookupFare(origin, dest, dep, ret, { skipFallback: true });
            if (!out || out.cache === 'timeout' || (out.body && out.body.settled === false)) {
              unsettled.add(dest);
              continue;
            }
            const row = out.body && out.body.data && out.body.data[dest]
              ? out.body.data[dest][dep.slice(0, 7)]
              : null;
            if (!row || !(row.price > 0) || row.exact !== true) continue;
            if (rememberFare(origin, dest, window.start, window.end, {
              price: row.price,
              depart_date: row.depart_date,
              return_date: row.return_date,
              book_url: row.book_url || null,
              source: out.body.source || 'calendar',
            })) filled += 1;
          } catch {
            unsettled.add(dest);
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, missing.length || 1) }, worker));
    return { filled, unsettled };
  };

  const warm = async (origin, aps, window, warmOpts) => {
    const category = (warmOpts && warmOpts.category) || 'current';
    const refreshOnly = !!(warmOpts && warmOpts.refreshOnly);
    const targets = refreshOnly
      ? routesNeedingRefresh(origin, aps, window.start, window.end, REFRESH_AGE_MS)
      : aps.filter(ap => ap !== origin);
    if (!targets.length) {
      lastWarmAt[origin] = new Date().toISOString();
      return { filled: 0, skipped: true };
    }

    // Travelpayouts is free and does not depend on the whentofly budget.
    const calendar = await fillCalendarFares(origin, targets, window);
    const afterCal = cacheSnapshot(origin, window.start, window.end);
    const sellerNeed = targets.filter(ap => !afterCal.results[ap]);

    let seller = {};
    if (sellerNeed.length && fareBudget.remainingFor(category) > 0) {
      seller = await lookupWindowFares({
        origin,
        destinations: sellerNeed,
        start: window.start,
        end: window.end,
        concurrency: 4,
        deadlineMs: 180000,
        timeoutMs: 8000,
        waitFull: true,
        ignoreMisses: true,
        sellers: false,
        budgetCategory: category,
        endpoint: 'warm',
        fetchJson: warmOpts && warmOpts.fetchJson,
      });
    } else if (sellerNeed.length) {
      console.log(`[weekend-fares] warm seller skip ${origin} category=${category} budget=${fareBudget.snapshot().used}/${fareBudget.DAILY_LIMIT}`);
    }

    const snap = cacheSnapshot(origin, window.start, window.end);
    markMisses(
      origin,
      targets.filter(ap => !snap.results[ap] && !calendar.unsettled.has(ap)),
      window.start,
      window.end,
    );
    lastWarmAt[origin] = new Date().toISOString();
    lastWarmIso = lastWarmAt[origin];
    console.log(`[weekend-fares] warm ${origin} cal=${calendar.filled} seller=${Object.keys(seller).length} of ${targets.length} cached=${snap.cached} budget=${fareBudget.snapshot().used} ${window.start} ${window.end}`);
    return { filled: calendar.filled, seller: Object.keys(seller).length, cached: snap.cached };
  };

  const runWarm = async (reason) => {
    if (running) return;
    running = true;
    try {
      const now = nowFn();
      const win = upcomingFriMon(now);
      const nextWin = upcomingFriMon(new Date(now.getTime() + 7 * 86400000));
      const ordered = prioritizeAirports(cats.skiing || [], cats.beach || [], now);
      const refreshOnly = true;
      console.log(`[weekend-fares] scheduler reason=${reason || 'tick'} refreshOnly=${refreshOnly} budget=${fareBudget.snapshot().used}/${fareBudget.DAILY_LIMIT}`);
      for (const origin of WARM_ORIGINS) {
        await warm(origin, ordered, win, { category: 'current', refreshOnly });
      }
      for (const origin of WARM_ORIGINS) {
        if (fareBudget.remainingFor('next') <= 0) break;
        await warm(origin, ordered, nextWin, { category: 'next', refreshOnly });
      }
    } catch (err) {
      console.error('[weekend-fares] warm', err.message);
    } finally {
      running = false;
    }
  };

  const start = () => {
    // Load persisted fares and misses first. Only missing or near-expiry
    // routes are refreshed — a pm2 restart must not burn the daily budget.
    setTimeout(() => { runWarm('startup').catch(() => {}); }, 800);
    schedulerTimer = setInterval(() => { runWarm('tick').catch(() => {}); }, SCHEDULER_MS);
    const armUtc = () => {
      utcTimer = setTimeout(() => {
        runWarm('utc-reset').catch(() => {});
        armUtc();
      }, msUntilNextUtcWarm() + UTC_WARM_DELAY_MS);
    };
    armUtc();
  };

  const stop = () => {
    if (schedulerTimer) clearInterval(schedulerTimer);
    if (utcTimer) clearTimeout(utcTimer);
  };

  const health = () => {
    const now = nowFn();
    const win = upcomingFriMon(now);
    const nextWin = upcomingFriMon(new Date(now.getTime() + 7 * 86400000));
    const origins = {};
    for (const origin of WARM_ORIGINS) {
      origins[origin] = {
        current: originCacheStats(origin, airports, win.start, win.end),
        next: originCacheStats(origin, airports, nextWin.start, nextWin.end),
        last_warm_at: lastWarmAt[origin],
      };
    }
    return {
      last_warm_at: lastWarmIso,
      window: win,
      next_window: nextWin,
      origins,
    };
  };

  return {
    fillCalendarFares,
    warm,
    runWarm,
    start,
    stop,
    health,
    airports,
    upcomingFriMon,
  };
}

module.exports = { createFareWarmer, upcomingFriMon, msUntilNextUtcWarm, SCHEDULER_MS };
