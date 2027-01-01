'use strict';

// Fare warm + refresh. Travelpayouts fill always runs for missing or
// near-expiry routes. whentofly runs only after that, inside the paced
// daily budget. Startup does not spend checks on a cache that is still fresh.
//
// Each weekend's warmer allocation is split evenly across LAX, SFO, JFK, and
// BOS, round-robin, and paced across four 6-hour UTC windows so a reset
// cannot empty the day before every origin is served.

const fs = require('fs');
const path = require('path');
const fareBudget = require('./fare-budget');
const ignavBudget = require('./ignav-budget');
const { searchRoundTrip } = require('./ignav-fare');
const {
  lookupWindowFares, venueAirports, cacheSnapshot, rememberFare, markMisses,
  windowPairs, prioritizeAirports, orderedWarmRoutes, originCacheStats,
  getCachedWindowMiss, getCachedWindowFare, WARM_ORIGINS, REFRESH_AGE_MS,
  BATCH_SIZE,
} = require('./weekend-fares');

const SCHEDULER_MS = 20 * 60 * 1000;
const UTC_WARM_DELAY_MS = 60 * 1000;
const US_ZONES = ['America/Los_Angeles', 'America/New_York'];
const WARM_UPSTREAM_MS = 10000;

function zonedWeekday(now, timeZone) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(now);
  return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[wd];
}

function zonedISODate(now, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function addDaysISO(iso, days) {
  const [year, month, day] = String(iso || '').split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

// Same rule as app.jsx upcomingFridayISO: Friday is today on Friday; Sat/Sun
// skip to next Friday because a same-day fare is not a useful price. The
// calendar day is a US zone, not UTC — after 7 PM ET the UTC date has already
// rolled, but a Thursday-evening US user is still booking tomorrow's Friday.
function upcomingFriMonInZone(now, timeZone) {
  const day = zonedWeekday(now, timeZone);
  const today = zonedISODate(now, timeZone);
  const daysToFri = day === 5 ? 0 : (5 - day + 7) % 7;
  const start = addDaysISO(today, daysToFri);
  return { start, end: addDaysISO(start, 3) };
}

function upcomingFriMon(now = new Date()) {
  return fareWindows(now).current;
}

// Warm the weekend the app is showing first. East and west coast can disagree
// for a few Friday-night hours; keep the sooner window as current and always
// include the following weekend.
function fareWindows(now = new Date()) {
  const seen = new Set();
  const found = [];
  for (const zone of US_ZONES) {
    const win = upcomingFriMonInZone(now, zone);
    const key = win.start + '|' + win.end;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(win);
  }
  found.sort((a, b) => (a.start < b.start ? -1 : 1));
  const current = found[0];
  const next = found[1] || { start: addDaysISO(current.start, 7), end: addDaysISO(current.end, 7) };
  return { current, next };
}

function msUntilNextUtcWarm(now = Date.now()) {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 1, 0);
  return Math.max(1000, next - now);
}

function warmKey(origin, window) {
  return origin + '|' + window.start + '|' + window.end;
}

function createFareWarmer(opts) {
  const fareService = opts.fareService;
  const catalogPath = opts.catalogPath || path.join(__dirname, '..', 'app.jsx');
  const nowFn = opts.now || (() => new Date());
  const warmerFetchJson = opts.fetchJson;
  let cats = { skiing: [], beach: [] };
  try {
    cats = venueAirports(fs.readFileSync(catalogPath, 'utf8'));
  } catch (err) {
    console.error('[weekend-fares] catalog', err.message);
  }
  const airports = prioritizeAirports(cats.skiing || [], cats.beach || [], nowFn());
  const lastWarmAt = { LAX: null, SFO: null, JFK: null, BOS: null };
  const unsettledBy = new Map();
  let lastWarmIso = null;
  let running = false;
  let schedulerTimer = null;
  let utcTimer = null;

  const missingAfterOtherSources = (origin, aps, window) => {
    const snap = cacheSnapshot(origin, window.start, window.end);
    const hubs = [];
    const rest = [];
    for (const raw of aps || []) {
      const ap = String(raw || '').toUpperCase();
      if (!ap || ap === origin) continue;
      if (snap.results[ap] || getCachedWindowFare(origin, ap, window.start, window.end)) continue;
      if (ap === 'DEN' || ap === 'SLC') hubs.push(ap);
      else rest.push(ap);
    }
    return [...hubs, ...rest];
  };

  const searchIgnavRoute = async (origin, dest, window, ignavOpts) => {
    const fetchRoundTrip = ignavOpts && ignavOpts.fetchRoundTrip;
    const backoffMs = ignavOpts && ignavOpts.backoffMs;
    const out = await searchRoundTrip(origin, dest, window.start, window.end, {
      fetchRoundTrip,
      backoffMs,
    });
    let filled = 0;
    if (out && out.fare) {
      const stored = rememberFare(origin, dest, window.start, window.end, {
        price: out.fare.price,
        depart_date: out.fare.depart_date,
        return_date: out.fare.return_date,
        book_url: null,
        source: 'ignav',
        fetched_at: out.fare.fetched_at || null,
      }, { fetched_at: out.fare.fetched_at || null });
      if (stored) filled = 1;
    }
    return { filled, out };
  };

  const fillIgnavFares = async (window, ordered, ignavOpts) => {
    if (!ignavBudget.enabled()) return { filled: 0, skipped: 'disabled' };
    if (ignavBudget.remainingThisWindow() <= 0) {
      const snap = ignavBudget.snapshot();
      console.log(`[ignav] skip remaining=0 today=${snap.requests_today}/${snap.daily_cap} window=${snap.remaining_window} lifetime=${snap.lifetime_used}/${snap.lifetime_cap} disabled_until=${snap.disabled_until || '-'}`);
      return { filled: 0, skipped: 'budget' };
    }
    let filled = 0;
    const queues = {};
    for (const origin of WARM_ORIGINS) {
      queues[origin] = missingAfterOtherSources(origin, ordered, window);
    }

    const takeOne = async (origin, respectShare) => {
      if (ignavBudget.snapshot().disabled_until) return 'stop';
      if (ignavBudget.remainingThisWindow() <= 0) return 'stop';
      if (respectShare && ignavBudget.remainingForOrigin(origin) <= 0) return 'skip';
      if (!queues[origin].length) return 'skip';
      const dest = queues[origin].shift();
      const { filled: got, out } = await searchIgnavRoute(origin, dest, window, ignavOpts);
      filled += got;
      if (out && out.disabled) return 'stop';
      if (out && out.skipped === 'budget') return 'stop';
      if (out && out.failed && (out.status === 429 || out.status === 503)) return 'stop';
      return 'ok';
    };

    // Round-robin inside each origin's even share, then roll unused share to
    // origins that still have missing routes.
    for (const respectShare of [true, false]) {
      let progressed = true;
      while (progressed) {
        progressed = false;
        for (const origin of WARM_ORIGINS) {
          const step = await takeOne(origin, respectShare);
          if (step === 'stop') {
            const snap = ignavBudget.snapshot();
            console.log(`[ignav] prefetch filled=${filled} today=${snap.requests_today}/${snap.daily_cap} lifetime=${snap.lifetime_used}/${snap.lifetime_cap} window=${window.start}/${window.end}`);
            return { filled };
          }
          if (step === 'ok') progressed = true;
        }
      }
    }
    const snap = ignavBudget.snapshot();
    console.log(`[ignav] prefetch filled=${filled} today=${snap.requests_today}/${snap.daily_cap} lifetime=${snap.lifetime_used}/${snap.lifetime_cap} window=${window.start}/${window.end}`);
    return { filled };
  };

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
            // Refresh must hit Travelpayouts. Reading the shared cache and
            // writing it back would reset fetched_at without a new quote.
            const out = await fareService.lookupFare(origin, dest, dep, ret, {
              skipFallback: true,
              skipShared: true,
              waitFresh: true,
              upstreamMs: WARM_UPSTREAM_MS,
            });
            if (!out || out.cache === 'timeout' || (out.body && out.body.settled === false)) {
              unsettled.add(dest);
              continue;
            }
            const row = out.body && out.body.data && out.body.data[dest]
              ? out.body.data[dest][dep.slice(0, 7)]
              : null;
            if (!row || !(row.price > 0) || row.exact !== true) continue;
            const fetched = out.cache === 'miss';
            if (rememberFare(origin, dest, window.start, window.end, {
              price: row.price,
              depart_date: row.depart_date,
              return_date: row.return_date,
              book_url: row.book_url || null,
              source: out.body.source || 'calendar',
              fetched_at: row.fetched_at || out.body.fetched_at || null,
            }, { fresh: fetched })) filled += 1;
          } catch {
            unsettled.add(dest);
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(2, missing.length || 1) }, worker));
    return { filled, unsettled };
  };

  const warmTargets = (origin, aps, window, refreshOnly) => {
    const ranked = orderedWarmRoutes(origin, aps, window.start, window.end, REFRESH_AGE_MS);
    if (refreshOnly) return ranked;
    const seen = new Set(ranked);
    const rest = [];
    for (const raw of aps || []) {
      const ap = String(raw || '').toUpperCase();
      if (!ap || ap === origin || seen.has(ap)) continue;
      seen.add(ap);
      rest.push(ap);
    }
    return [...ranked, ...rest];
  };

  const warm = async (origin, aps, window, warmOpts) => {
    const category = (warmOpts && warmOpts.category) || 'current';
    const refreshOnly = !!(warmOpts && warmOpts.refreshOnly);
    const skipCalendar = !!(warmOpts && warmOpts.skipCalendar);
    const skipSeller = !!(warmOpts && warmOpts.skipSeller);
    const maxSellerChecks = warmOpts && Number.isFinite(warmOpts.maxSellerChecks)
      ? Math.max(0, Math.floor(warmOpts.maxSellerChecks))
      : null;
    const targets = warmTargets(origin, aps, window, refreshOnly);
    const key = warmKey(origin, window);
    if (!targets.length) {
      lastWarmAt[origin] = new Date().toISOString();
      return { filled: 0, skipped: true };
    }

    // Travelpayouts is free and does not depend on the whentofly budget.
    let calendar = { filled: 0, unsettled: unsettledBy.get(key) || new Set() };
    if (!skipCalendar) {
      calendar = await fillCalendarFares(origin, targets, window);
      unsettledBy.set(key, calendar.unsettled);
    }

    const sellerNeedAll = orderedWarmRoutes(origin, targets, window.start, window.end, REFRESH_AGE_MS);
    const sellerNeed = maxSellerChecks == null
      ? sellerNeedAll
      : sellerNeedAll.slice(0, maxSellerChecks * BATCH_SIZE);

    let seller = {};
    let sellerAttempted = false;
    let sellerExhausted = false;
    if (!skipSeller && sellerNeed.length && fareBudget.remainingFor(category) > 0 && (maxSellerChecks == null || maxSellerChecks > 0)) {
      sellerAttempted = true;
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
        refreshMinAgeMs: REFRESH_AGE_MS,
        sellers: false,
        budgetCategory: category,
        endpoint: 'warm',
        fetchJson: (warmOpts && warmOpts.fetchJson) || warmerFetchJson,
      });
    } else if (!skipSeller && sellerNeed.length) {
      sellerExhausted = true;
      console.log(`[weekend-fares] warm seller skip ${origin} category=${category} budget=${fareBudget.snapshot().used}/${fareBudget.DAILY_LIMIT}`);
    }

    const snap = cacheSnapshot(origin, window.start, window.end);
    // A route is a confirmed miss only when every source was actually queried
    // and returned nothing. Budget skip, 429, and timeout stay retryable.
    if (sellerAttempted && !sellerExhausted) {
      markMisses(
        origin,
        sellerNeed.filter(ap => (
          !snap.results[ap]
          && !calendar.unsettled.has(ap)
          && getCachedWindowMiss(origin, ap, window.start, window.end)
        )),
        window.start,
        window.end,
      );
    }
    lastWarmAt[origin] = new Date().toISOString();
    lastWarmIso = lastWarmAt[origin];
    console.log(`[weekend-fares] warm ${origin} cal=${calendar.filled} seller=${Object.keys(seller).length} of ${targets.length} cached=${snap.cached} budget=${fareBudget.snapshot().used} ${window.start} ${window.end}`);
    return { filled: calendar.filled, seller: Object.keys(seller).length, cached: snap.cached };
  };

  const sellerRoundRobin = async (window, category, ordered, fetchJson) => {
    let guard = 0;
    while (fareBudget.remainingFor(category) > 0 && guard++ < 48) {
      const active = [];
      for (const origin of WARM_ORIGINS) {
        const need = orderedWarmRoutes(origin, ordered, window.start, window.end, REFRESH_AGE_MS);
        if (need.length) active.push(origin);
      }
      if (!active.length) break;
      const remaining = fareBudget.remainingFor(category);
      const share = Math.max(1, Math.ceil(remaining / active.length));
      let spent = 0;
      for (const origin of WARM_ORIGINS) {
        if (!active.includes(origin)) continue;
        const before = fareBudget.snapshot().used_by[category] || 0;
        await warm(origin, ordered, window, {
          category,
          refreshOnly: true,
          skipCalendar: true,
          maxSellerChecks: share,
          fetchJson,
        });
        const after = fareBudget.snapshot().used_by[category] || 0;
        spent += Math.max(0, after - before);
      }
      if (spent <= 0) break;
    }
  };

  const runWarm = async (reason) => {
    if (running) return;
    running = true;
    try {
      const now = nowFn();
      const { current: win, next: nextWin } = fareWindows(now);
      const ordered = prioritizeAirports(cats.skiing || [], cats.beach || [], now);
      const refreshOnly = true;
      console.log(`[weekend-fares] scheduler reason=${reason || 'tick'} refreshOnly=${refreshOnly} budget=${fareBudget.snapshot().used}/${fareBudget.DAILY_LIMIT} window=${win.start}/${win.end} next=${nextWin.start}/${nextWin.end}`);
      for (const origin of WARM_ORIGINS) {
        await warm(origin, ordered, win, { category: 'current', refreshOnly, skipSeller: true });
      }
      await sellerRoundRobin(win, 'current', ordered, warmerFetchJson);
      // Ignav is slow (4–10s) and budget-capped. It runs only here, after
      // Travelpayouts and whentofly, and only for the current weekend.
      await fillIgnavFares(win, ordered);
      // Next weekend still gets a Travelpayouts fill when the seller budget
      // is gone. Seller checks for that window stay inside the leftover cap.
      for (const origin of WARM_ORIGINS) {
        await warm(origin, ordered, nextWin, { category: 'next', refreshOnly, skipSeller: true });
      }
      await sellerRoundRobin(nextWin, 'next', ordered, warmerFetchJson);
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
    const { current: win, next: nextWin } = fareWindows(now);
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
      ignav: ignavBudget.snapshot(),
      whentofly: fareBudget.snapshot(),
    };
  };

  return {
    fillCalendarFares,
    fillIgnavFares,
    warm,
    runWarm,
    start,
    stop,
    health,
    airports,
    upcomingFriMon,
    fareWindows,
  };
}

module.exports = {
  createFareWarmer, upcomingFriMon, fareWindows, upcomingFriMonInZone,
  msUntilNextUtcWarm, SCHEDULER_MS,
};
