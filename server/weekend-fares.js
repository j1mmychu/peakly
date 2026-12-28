'use strict';

// Dated round trips from whentofly (no key). It reads the Travelpayouts
// v3 cache plus Kiwi.com seller quotes and returns a booking link bound to
// that price. The Aviasales calendar our /api/flights route uses keeps only
// the cheapest trip per departure day, so Friday–Monday is often missing
// even when this source has it. Callers must drop rows outside the window.

const https = require('https');
const fs = require('fs');
const path = require('path');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;
// Fresh window: skip the network. Older than this is still served immediately
// (stale-while-revalidate) until CACHE_MAX_AGE_MS, then refreshed in the background.
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CACHE_FILE = process.env.WEEKEND_FARE_CACHE || path.join(__dirname, 'weekend-fare-cache.json');

const _cache = new Map(); // key -> { fare, fetchedAt }
const _inflight = new Map();

function cacheKey(origin, dest, start, end) {
  return origin + '|' + dest + '|' + start + '|' + end;
}

function cacheGet(key) {
  const hit = _cache.get(key);
  if (!hit) return null;
  const age = Date.now() - hit.fetchedAt;
  if (!(age >= 0) || age > CACHE_MAX_AGE_MS) {
    _cache.delete(key);
    return null;
  }
  return { fare: hit.fare, fetchedAt: hit.fetchedAt, stale: age > CACHE_TTL_MS };
}

function cacheSet(key, fare) {
  _cache.set(key, { fare, fetchedAt: Date.now() });
  scheduleSave();
}

let _saveTimer = null;
function scheduleSave() {
  if (_saveTimer) return;
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    try {
      const obj = {};
      for (const [k, v] of _cache) {
        if (Date.now() - v.fetchedAt <= CACHE_MAX_AGE_MS) obj[k] = v;
      }
      fs.writeFileSync(CACHE_FILE, JSON.stringify(obj));
    } catch { /* cache is an optimization */ }
  }, 400);
}

function loadCache() {
  try {
    const obj = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    const now = Date.now();
    for (const [k, v] of Object.entries(obj || {})) {
      if (v && v.fare && v.fetchedAt && now - v.fetchedAt <= CACHE_MAX_AGE_MS) _cache.set(k, v);
    }
  } catch { /* no cache yet */ }
}
loadCache();

function getJson(url, timeoutMs) {
  const ms = timeoutMs || 4000;
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'Peakly/1.0', Accept: 'application/json' },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(text)); }
        catch (e) { reject(e); }
      });
    });
    req.setTimeout(ms, () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
  });
}

function nights(dep, ret) {
  const a = Date.parse(dep + 'T00:00:00Z');
  const b = Date.parse(ret + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

// Cheapest real trip inside [start, end], preferring the exact endpoints.
function pickInWindow(rows, dest, start, end) {
  let best = null;
  for (const row of rows || []) {
    if (!row || row.outside_requested_window === true) continue;
    const ap = String(row.destination_airport || row.destination || '').toUpperCase();
    if (ap !== dest) continue;
    const dep = String(row.departure_date || '').slice(0, 10);
    const ret = String(row.return_date || '').slice(0, 10);
    if (!DATE_RE.test(dep) || !DATE_RE.test(ret)) continue;
    if (dep < start || ret > end || ret <= dep) continue;
    const n = nights(dep, ret);
    if (n == null || n < 2 || n > 4) continue;
    const price = row.price && typeof row.price.amount === 'number' ? row.price.amount : null;
    if (!(price > 0)) continue;
    const book = typeof row.book_url === 'string' && row.book_url.startsWith('https://') ? row.book_url : null;
    if (!book) continue;
    const exact = dep === start && ret === end;
    const candidate = {
      price: Math.round(price),
      depart_date: dep,
      return_date: ret,
      book_url: book,
      source: (row.price_provenance && row.price_provenance.provider) || 'whentofly',
      exact,
    };
    if (!best) { best = candidate; continue; }
    if (candidate.exact !== best.exact) {
      if (candidate.exact) best = candidate;
      continue;
    }
    if (candidate.price < best.price) best = candidate;
  }
  if (!best) return null;
  return {
    price: best.price,
    depart_date: best.depart_date,
    return_date: best.return_date,
    book_url: best.book_url,
    source: best.source,
  };
}

function searchUrl(origin, dest, start, end, sellers) {
  const q = new URLSearchParams({
    from: origin,
    to: dest,
    earliest: start,
    latest: end,
    min_days: '2',
    max_days: '3',
    one_way: 'false',
    currency: 'USD',
    top_n: '5',
    // sellers=true asks Kiwi for a live quote. It is slow, so the phone
    // request stays on the cached seller=false rows. The warm pass uses it
    // only for airports that pass missed.
    sellers: sellers ? 'true' : 'false',
  });
  return 'https://whentofly.io/search?' + q.toString();
}

// Airport codes live on the catalog in app.jsx. ski-venues.json is only
// lat/lon for the forecast, so warming from that file looks up nothing.
function venueAirports(src) {
  const skiing = new Set();
  const beach = new Set();
  const marker = String(src || '').indexOf('const VENUES');
  if (marker < 0) return { skiing: [], beach: [] };
  let i = src.indexOf('[', marker);
  if (i < 0) return { skiing: [], beach: [] };
  let depth = 0;
  let objStart = -1;
  let quote = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') { i++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{' || c === '[') {
      if (c === '{' && depth === 1) objStart = i;
      depth++;
    } else if (c === '}' || c === ']') {
      depth--;
      if (c === '}' && depth === 1 && objStart >= 0) {
        const obj = src.slice(objStart, i + 1);
        const cat = /(?:"category"|category)\s*:\s*"([^"]+)"/.exec(obj);
        const ap = /(?:"ap"|ap)\s*:\s*"([A-Z]{3})"/.exec(obj);
        if (cat && ap) {
          if (cat[1] === 'skiing') skiing.add(ap[1]);
          else if (cat[1] === 'beach') beach.add(ap[1]);
        }
        objStart = -1;
      }
      if (depth === 0) break;
    }
  }
  return { skiing: [...skiing], beach: [...beach] };
}

async function lookupWindowFares({ origin, destinations, start, end, concurrency, deadlineMs, timeoutMs, sellers, refreshStale }) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  const dests = [];
  const seen = new Set();
  for (const raw of destinations || []) {
    const ap = String(raw || '').toUpperCase();
    if (!IATA_RE.test(ap) || seen.has(ap) || ap === from) continue;
    seen.add(ap);
    dests.push(ap);
    if (dests.length >= 250) break;
  }
  const results = {};
  if (!IATA_RE.test(from) || !DATE_RE.test(winS) || !DATE_RE.test(winE) || winE <= winS || !dests.length) {
    return results;
  }
  const missing = [];
  const stale = [];
  for (const dest of dests) {
    const hit = cacheGet(cacheKey(from, dest, winS, winE));
    if (hit && !(refreshStale && hit.stale)) {
      results[dest] = hit.fare;
      if (hit.stale) stale.push(dest);
    } else missing.push(dest);
  }
  // Stale prices are this response. Refresh them after the phone already has
  // a number, so a 30-minute-old fare does not become a cold wait.
  if (stale.length) {
    setImmediate(() => {
      lookupWindowFares({
        origin: from, destinations: stale, start: winS, end: winE,
        concurrency, deadlineMs: Math.max(deadlineMs || 3400, 8000), timeoutMs, sellers,
        refreshStale: true,
      }).catch(() => {});
    });
  }
  if (!missing.length) return results;

  const conc = Math.max(1, Math.min(concurrency || 12, missing.length));
  const deadline = deadlineMs == null ? 3400 : deadlineMs;
  // Prices already in the cache are this response. A few airports still
  // missing must not hold those prices until the slow ones time out.
  const waitMs = Object.keys(results).length ? Math.min(deadline, 700) : deadline;
  const perReq = timeoutMs || 3200;
  let cursor = 0;
  let stop = false;
  const timer = setTimeout(() => { stop = true; }, waitMs);

  function fetchDest(dest) {
    const key = cacheKey(from, dest, winS, winE);
    const pending = _inflight.get(key);
    if (pending) return pending;
    const job = (async () => {
      const json = await getJson(searchUrl(from, dest, winS, winE, sellers), perReq);
      const fare = pickInWindow(json && json.results, dest, winS, winE);
      // A miss does not erase a fare we already stored.
      if (fare) cacheSet(key, fare);
      return fare;
    })().finally(() => { _inflight.delete(key); });
    _inflight.set(key, job);
    return job;
  }

  async function worker() {
    while (!stop && cursor < missing.length) {
      const dest = missing[cursor++];
      try {
        const fare = await fetchDest(dest);
        if (fare) results[dest] = fare;
        else {
          const hit = cacheGet(cacheKey(from, dest, winS, winE));
          if (hit) results[dest] = hit.fare;
        }
      } catch {
        const hit = cacheGet(cacheKey(from, dest, winS, winE));
        if (hit) results[dest] = hit.fare;
      }
    }
  }
  await Promise.race([
    Promise.all(Array.from({ length: conc }, worker)),
    new Promise(resolve => setTimeout(resolve, waitMs + 50)),
  ]);
  clearTimeout(timer);
  stop = true;
  // Anything the deadline cut off may already be in the cache from an earlier pass.
  for (const dest of missing) {
    if (results[dest]) continue;
    const hit = cacheGet(cacheKey(from, dest, winS, winE));
    if (hit) results[dest] = hit.fare;
  }
  return results;
}

function cacheCount(origin, start, end) {
  const prefix = String(origin || '').toUpperCase() + '|';
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  let n = 0;
  for (const [k, v] of _cache) {
    if (!k.startsWith(prefix) || !k.endsWith('|' + winS + '|' + winE)) continue;
    if (Date.now() - v.fetchedAt <= CACHE_MAX_AGE_MS) n++;
  }
  return n;
}

// Instant cache read for one origin and weekend. No upstream call.
function cacheSnapshot(origin, start, end) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  const results = {};
  let stale = 0;
  if (!IATA_RE.test(from) || !DATE_RE.test(winS) || !DATE_RE.test(winE)) {
    return { results, stale, cached: 0 };
  }
  const prefix = from + '|';
  const suffix = '|' + winS + '|' + winE;
  const refresh = [];
  for (const [k, v] of _cache) {
    if (!k.startsWith(prefix) || !k.endsWith(suffix) || !v || !v.fare) continue;
    const age = Date.now() - v.fetchedAt;
    if (!(age >= 0) || age > CACHE_MAX_AGE_MS) continue;
    const dest = k.split('|')[1];
    if (!IATA_RE.test(dest)) continue;
    results[dest] = v.fare;
    if (age > CACHE_TTL_MS) {
      stale++;
      refresh.push(dest);
    }
  }
  if (refresh.length) {
    setImmediate(() => {
      lookupWindowFares({
        origin: from, destinations: refresh, start: winS, end: winE,
        concurrency: 8, deadlineMs: 12000, timeoutMs: 4000, refreshStale: true,
      }).catch(() => {});
    });
  }
  return { results, stale, cached: Object.keys(results).length };
}

module.exports = { pickInWindow, lookupWindowFares, cacheCount, cacheSnapshot, venueAirports };
