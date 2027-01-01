'use strict';

// Dated round trips from whentofly (no key). It reads the Travelpayouts
// v3 cache plus Kiwi.com seller quotes and returns a booking link bound to
// that price. The Aviasales calendar our /api/flights route uses keeps only
// the cheapest trip per departure day, so Friday–Monday is often missing
// even when this source has it. Callers must drop rows outside the window.

const https = require('https');
const fs = require('fs');
const path = require('path');
const { parseJsonBuffer } = require('./upstream-json');
const budget = require('./fare-budget');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;
// whentofly caches answers, including empty ones, for 6 hours. Refreshing
// sooner spends the daily live-check budget on the same reply. Past 6 hours
// the fare is gone and the card says Check flights.
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;
// Ignav searches are capped at ~30/day, so a 6h drop would erase the fare
// before the warmer could refill it. Keep those rows visible for 24h with
// the original fetched_at. Other sources stay on the 6h rule.
const IGNAV_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const REFRESH_AGE_MS = Math.round(4.5 * 60 * 60 * 1000);
const CACHE_FILE = process.env.WEEKEND_FARE_CACHE || path.join(__dirname, 'weekend-fare-cache.json');
const BATCH_SIZE = 8;
const WARM_ORIGINS = ['LAX', 'SFO', 'JFK', 'BOS'];

const _cache = new Map(); // key -> { fare, fetchedAt }
const _miss = new Map(); // key -> fetchedAt. Confirmed empty after a finished lookup.
const _inflight = new Map();
const _destInflight = new Map();
const MISS_TTL_MS = 6 * 60 * 60 * 1000;

function cacheKey(origin, dest, start, end) {
  return origin + '|' + dest + '|' + start + '|' + end;
}

function maxAgeForFare(fare) {
  return fare && fare.source === 'ignav' ? IGNAV_MAX_AGE_MS : CACHE_MAX_AGE_MS;
}

function cacheGet(key) {
  const hit = _cache.get(key);
  if (!hit) return null;
  const age = Date.now() - hit.fetchedAt;
  if (!(age >= 0) || age > maxAgeForFare(hit.fare)) {
    _cache.delete(key);
    return null;
  }
  return { fare: publicFare(hit), fetchedAt: hit.fetchedAt, stale: age > CACHE_TTL_MS, age };
}

function publicFare(hit) {
  if (!hit || !hit.fare) return null;
  return {
    ...hit.fare,
    fetched_at: new Date(hit.fetchedAt).toISOString(),
  };
}

function parseFetchedAt(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string' && value) {
    const ts = Date.parse(value);
    return Number.isFinite(ts) ? ts : null;
  }
  return null;
}

function cacheSet(key, fare, fetchedAt) {
  const at = parseFetchedAt(fetchedAt) || Date.now();
  _cache.set(key, { fare, fetchedAt: at });
  _miss.delete(key);
  scheduleSave();
}

function missGet(key) {
  const at = _miss.get(key);
  if (!at) return false;
  if (Date.now() - at > MISS_TTL_MS) {
    _miss.delete(key);
    return false;
  }
  return true;
}

function missSet(key) {
  if (_cache.has(key)) return;
  _miss.set(key, Date.now());
  scheduleSave();
}

let _saveTimer = null;
function scheduleSave() {
  if (_saveTimer) return;
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    persistNow();
  }, 400);
}

function persistNow() {
  try {
    const fares = {};
    const misses = {};
    const now = Date.now();
    for (const [k, v] of _cache) {
      if (Date.now() - v.fetchedAt <= maxAgeForFare(v.fare)) fares[k] = v;
    }
    for (const [k, at] of _miss) {
      if (now - at <= MISS_TTL_MS) misses[k] = at;
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify({ fares, misses }));
  } catch { /* cache is an optimization */ }
}

function loadCache() {
  try {
    const obj = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    const now = Date.now();
    const fareObj = obj && obj.fares && typeof obj.fares === 'object' ? obj.fares : obj;
    for (const [k, v] of Object.entries(fareObj || {})) {
      if (v && v.fare && v.fetchedAt && now - v.fetchedAt <= maxAgeForFare(v.fare)) _cache.set(k, v);
    }
    const missObj = obj && obj.misses && typeof obj.misses === 'object' ? obj.misses : {};
    for (const [k, at] of Object.entries(missObj)) {
      if (Number.isFinite(at) && now - at <= MISS_TTL_MS && !_cache.has(k)) _miss.set(k, at);
    }
  } catch { /* no cache yet */ }
}
loadCache();

function getJson(url, timeoutMs) {
  const ms = timeoutMs || 4000;
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Peakly/1.0',
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
      },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        const parsed = parseJsonBuffer(Buffer.concat(chunks), res.headers['content-encoding']);
        if (parsed.parseError) return reject(new Error('JSON parse error: ' + parsed.parseError));
        resolve(parsed.json);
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

// outbound_arrive_by=23:00 drops a landing after midnight. Keep the same
// rule here when the row carries local times, so a cached overnight arrival
// cannot paint as a same-day ski or beach arrival.
function outboundArrivesInTime(row) {
  const dep = typeof row.outbound_departure_local === 'string' ? row.outbound_departure_local : '';
  const arr = typeof row.outbound_arrival_local === 'string' ? row.outbound_arrival_local : '';
  if (dep.length < 16 || arr.length < 16) return true;
  const depDay = dep.slice(0, 10);
  const arrDay = arr.slice(0, 10);
  const arrHm = arr.slice(11, 16);
  if (arrDay < depDay) return true;
  if (arrDay > depDay) return false;
  return arrHm <= '23:00';
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// Cheapest real trip inside [start, end], preferring the exact endpoints.
function pickInWindow(rows, dest, start, end) {
  let best = null;
  for (const row of rows || []) {
    if (!row || row.outside_requested_window === true) continue;
    const ap = String(row.destination_airport || row.destination || '').toUpperCase();
    if (ap !== dest) continue;
    const dep = String(row.departure_date || row.depart_date || '').slice(0, 10);
    const ret = String(row.return_date || '').slice(0, 10);
    if (!DATE_RE.test(dep) || !DATE_RE.test(ret)) continue;
    if (dep < start || ret > end || ret <= dep) continue;
    if (!outboundArrivesInTime(row)) continue;
    const n = nights(dep, ret);
    if (n == null || n < 2 || n > 4) continue;
    const price = row.price && typeof row.price.amount === 'number'
      ? row.price.amount
      : (typeof row.price === 'number' ? row.price : null);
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
  const dests = Array.isArray(dest) ? dest.join(',') : String(dest || '');
  const q = new URLSearchParams({
    from: origin,
    to: dests,
    earliest: start,
    latest: end,
    min_days: '2',
    max_days: '3',
    one_way: 'false',
    currency: 'USD',
    // A batch of 8 needs more than one row per destination so each airport
    // can keep its own cheapest in-window trip.
    top_n: dests.includes(',') ? '40' : '5',
    ch: 'out-peakly',
    outbound_arrive_by: '23:00',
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
  for (; i < src.length; i++) {
    const c = src[i];
    // Plain bracket counting. Quote-skipping dies on an apostrophe in a
    // comment (`world's`) and then drops every venue after that line,
    // including BZN and a couple dozen beach airports.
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

function windowPairs(start, end) {
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  if (!DATE_RE.test(winS) || !DATE_RE.test(winE) || winE <= winS) return [];
  const days = [];
  let cursor = Date.parse(winS + 'T00:00:00Z');
  const last = Date.parse(winE + 'T00:00:00Z');
  while (cursor <= last && days.length < 8) {
    days.push(new Date(cursor).toISOString().slice(0, 10));
    cursor += 86400000;
  }
  const pairs = [];
  for (let i = 0; i < days.length; i++) {
    for (let j = i + 1; j < days.length; j++) {
      const n = j - i;
      if (n < 2 || n > 4) continue;
      pairs.push([days[i], days[j]]);
    }
  }
  pairs.sort((a, b) => {
    const ae = a[0] === winS && a[1] === winE ? 0 : 1;
    const be = b[0] === winS && b[1] === winE ? 0 : 1;
    return ae - be;
  });
  return pairs;
}

function fareFitsWindow(fare, dest, start, end) {
  if (!fare || !(fare.price > 0)) return false;
  const dep = String(fare.depart_date || '').slice(0, 10);
  const ret = String(fare.return_date || '').slice(0, 10);
  if (!DATE_RE.test(dep) || !DATE_RE.test(ret)) return false;
  if (dep < start || ret > end || ret <= dep) return false;
  const n = nights(dep, ret);
  return n != null && n >= 2 && n <= 4;
}

function rememberFare(origin, dest, start, end, fare, opts) {
  const from = String(origin || '').toUpperCase();
  const ap = String(dest || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  if (!IATA_RE.test(from) || !IATA_RE.test(ap) || !fareFitsWindow(fare, ap, winS, winE)) return false;
  const key = cacheKey(from, ap, winS, winE);
  const prev = cacheGet(key);
  const fresh = !!(opts && opts.fresh);
  const incomingAt = parseFetchedAt(fare && fare.fetched_at) || parseFetchedAt(opts && opts.fetched_at);
  const next = {
    price: Math.round(fare.price),
    depart_date: String(fare.depart_date).slice(0, 10),
    return_date: String(fare.return_date).slice(0, 10),
    book_url: typeof fare.book_url === 'string' && fare.book_url.startsWith('https://') ? fare.book_url : null,
    source: fare.source || 'calendar',
  };
  // fetched_at moves only when an upstream source actually returned this
  // fare. A cache read that writes the same quote back keeps the original
  // observation time so the 6h max age cannot be bait-and-switched.
  const stamp = () => {
    if (fresh) return Date.now();
    if (incomingAt) return incomingAt;
    if (prev) return prev.fetchedAt;
    return Date.now();
  };
  if (prev && prev.fare) {
    const prevExact = prev.fare.depart_date === winS && prev.fare.return_date === winE;
    const nextExact = next.depart_date === winS && next.return_date === winE;
    const sameTrip = prev.fare.depart_date === next.depart_date && prev.fare.return_date === next.return_date;
    if (prevExact !== nextExact) {
      if (prevExact) return false;
    } else if (sameTrip) {
      const stored = next.book_url || !prev.fare.book_url ? next : { ...next, book_url: prev.fare.book_url };
      if (!fresh) {
        cacheSet(key, {
          ...prev.fare,
          book_url: prev.fare.book_url || stored.book_url,
        }, incomingAt && incomingAt < prev.fetchedAt ? incomingAt : prev.fetchedAt);
        return false;
      }
      cacheSet(key, stored, Date.now());
      return true;
    } else if (prev.fare.price <= next.price) {
      return false;
    }
  }
  cacheSet(key, next, stamp());
  return true;
}

function markMisses(origin, destinations, start, end) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  for (const raw of destinations || []) {
    const ap = String(raw || '').toUpperCase();
    if (!IATA_RE.test(ap)) continue;
    const key = cacheKey(from, ap, winS, winE);
    if (!cacheGet(key)) missSet(key);
  }
}

function budgetMeta(opts, origin) {
  return {
    category: (opts && opts.budgetCategory) || 'phone',
    endpoint: (opts && opts.endpoint) || 'weekend-fares',
    origin: origin,
  };
}

async function lookupWindowFares({ origin, destinations, start, end, concurrency, deadlineMs, timeoutMs, sellers, refreshStale, refreshMinAgeMs, waitFull, ignoreMisses, fetchJson, budgetCategory, endpoint }) {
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
  const meta = budgetMeta({ budgetCategory, endpoint }, from);
  for (const dest of dests) {
    const key = cacheKey(from, dest, winS, winE);
    const hit = cacheGet(key);
    const due = !!(hit && (
      (refreshStale && hit.stale)
      || (Number.isFinite(refreshMinAgeMs) && hit.age >= refreshMinAgeMs)
    ));
    if (hit && !due) {
      results[dest] = hit.fare;
      if (hit.stale) stale.push(dest);
    } else if (!due && !refreshStale && !ignoreMisses && missGet(key)) {
      // A finished lookup already checked this route. Don't make the phone wait
      // on the same empty seller search. The warm pass sets ignoreMisses so
      // empty routes are retried when they near expiry.
      continue;
    } else missing.push(dest);
  }
  // Stale prices are this response. Refresh them after the phone already has
  // a number, and only when budget remains for this category.
  if (stale.length && budget.remainingFor(meta.category) > 0) {
    setImmediate(() => {
      lookupWindowFares({
        origin: from, destinations: stale, start: winS, end: winE,
        concurrency, deadlineMs: Math.max(deadlineMs || 3400, 8000), timeoutMs, sellers,
        refreshStale: true, budgetCategory: meta.category, endpoint: meta.endpoint,
      }).catch(() => {});
    });
  }
  if (!missing.length) return results;

  const batches = chunk(missing, BATCH_SIZE);
  const conc = Math.max(1, Math.min(concurrency || 4, batches.length));
  const deadline = deadlineMs == null ? 3400 : deadlineMs;
  // Phone requests that already have some prices return those immediately.
  // Warm passes set waitFull so a disk-cache hit cannot cut the remaining
  // airports off after 700ms.
  const waitMs = waitFull
    ? deadline
    : (Object.keys(results).length ? Math.min(deadline, 700) : deadline);
  const perReq = timeoutMs || 3200;
  const fetchJsonFn = fetchJson || getJson;
  let cursor = 0;
  let stop = false;
  const timer = setTimeout(() => { stop = true; }, waitMs);
  const lateJobs = [];

  function fetchBatch(batch) {
    const batchKey = from + '|' + batch.join(',') + '|' + winS + '|' + winE + '|' + (sellers ? '1' : '0');
    const pending = _inflight.get(batchKey);
    if (pending) return pending;
    const job = (async () => {
      const found = {};
      const outcome = { found, searched: false, exhausted: false, failed: false };
      if (!budget.tryConsume(1, meta)) {
        outcome.exhausted = true;
        return outcome;
      }
      let json;
      try {
        json = await fetchJsonFn(searchUrl(from, batch, winS, winE, sellers), perReq);
      } catch {
        if (!budget.tryConsume(1, meta)) {
          outcome.exhausted = true;
          outcome.failed = true;
          return outcome;
        }
        try {
          json = await fetchJsonFn(searchUrl(from, batch, winS, winE, sellers), perReq);
        } catch {
          outcome.failed = true;
          return outcome;
        }
      }
      outcome.searched = true;
      const rows = json && json.results;
      for (const dest of batch) {
        const fare = pickInWindow(rows, dest, winS, winE);
        // A miss does not erase a fare we already stored. Confirmed empties
        // are recorded only after a finished search, never after budget
        // exhaustion or a timeout.
        if (fare) {
          const key = cacheKey(from, dest, winS, winE);
          rememberFare(from, dest, winS, winE, fare, { fresh: true });
          const stored = cacheGet(key);
          found[dest] = stored ? stored.fare : fare;
        } else if (!cacheGet(cacheKey(from, dest, winS, winE))) {
          missSet(cacheKey(from, dest, winS, winE));
        }
      }
      return outcome;
    })().finally(() => {
      _inflight.delete(batchKey);
      for (const dest of batch) _destInflight.delete(cacheKey(from, dest, winS, winE));
    });
    _inflight.set(batchKey, job);
    for (const dest of batch) _destInflight.set(cacheKey(from, dest, winS, winE), job);
    return job;
  }

  async function worker() {
    while (cursor < batches.length) {
      if (stop) break;
      const batch = batches[cursor++];
      const job = fetchBatch(batch);
      lateJobs.push(job);
      try {
        const outcome = await job;
        const found = outcome && outcome.found ? outcome.found : {};
        for (const dest of batch) {
          if (found[dest]) results[dest] = found[dest];
          else {
            const hit = cacheGet(cacheKey(from, dest, winS, winE));
            if (hit) results[dest] = hit.fare;
          }
        }
      } catch {
        for (const dest of batch) {
          const hit = cacheGet(cacheKey(from, dest, winS, winE));
          if (hit) results[dest] = hit.fare;
        }
      }
    }
  }
  await Promise.race([
    Promise.all(Array.from({ length: conc }, worker)),
    new Promise(resolve => setTimeout(resolve, waitMs + 50)),
  ]);
  clearTimeout(timer);
  stop = true;
  // Late batches keep running and write the shared cache even after the
  // phone deadline. The next snapshot or open reads those stored fares.
  if (lateJobs.length) {
    Promise.allSettled(lateJobs).catch(() => {});
  }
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
    if (Date.now() - v.fetchedAt <= maxAgeForFare(v.fare)) n++;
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
    if (!(age >= 0) || age > maxAgeForFare(v.fare)) continue;
    const dest = k.split('|')[1];
    if (!IATA_RE.test(dest)) continue;
    results[dest] = publicFare(v);
    if (age > CACHE_TTL_MS) {
      stale++;
      refresh.push(dest);
    }
  }
  if (refresh.length && budget.remainingFor('phone') > 0) {
    setImmediate(() => {
      lookupWindowFares({
        origin: from, destinations: refresh, start: winS, end: winE,
        concurrency: 4, deadlineMs: 12000, timeoutMs: 4000, refreshStale: true,
        budgetCategory: 'phone', endpoint: '/api/weekend-fares/snapshot',
      }).catch(() => {});
    });
  }
  return { results, stale, cached: Object.keys(results).length };
}

// Exact-date fare already stored for this origin/destination, if it is still
// inside CACHE_MAX_AGE_MS. /api/flights uses this so a seller fare found by
// the weekend warm is the same number the detail sheet quotes.
function getCachedExactFare(origin, dest, depart, ret) {
  const from = String(origin || '').toUpperCase();
  const ap = String(dest || '').toUpperCase();
  const dep = String(depart || '').slice(0, 10);
  const back = String(ret || '').slice(0, 10);
  if (!IATA_RE.test(from) || !IATA_RE.test(ap) || !DATE_RE.test(dep) || !DATE_RE.test(back)) return null;
  let best = null;
  for (const [k, v] of _cache) {
    const parts = k.split('|');
    if (parts[0] !== from || parts[1] !== ap || !v || !v.fare) continue;
    const age = Date.now() - v.fetchedAt;
    if (!(age >= 0) || age > maxAgeForFare(v.fare)) continue;
    if (v.fare.depart_date !== dep || v.fare.return_date !== back) continue;
    if (!(v.fare.price > 0)) continue;
    if (!best || v.fare.price < best.fare.price || (v.fare.price === best.fare.price && v.fetchedAt > best.fetchedAt)) {
      best = v;
    }
  }
  return best ? publicFare(best) : null;
}

function getCachedWindowFare(origin, dest, start, end) {
  const from = String(origin || '').toUpperCase();
  const ap = String(dest || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  if (!IATA_RE.test(from) || !IATA_RE.test(ap) || !DATE_RE.test(winS) || !DATE_RE.test(winE)) return null;
  const hit = cacheGet(cacheKey(from, ap, winS, winE));
  return hit ? hit.fare : null;
}

function getCachedWindowMiss(origin, dest, start, end) {
  const from = String(origin || '').toUpperCase();
  const ap = String(dest || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  if (!IATA_RE.test(from) || !IATA_RE.test(ap)) return false;
  return missGet(cacheKey(from, ap, winS, winE));
}

function routesNeedingRefresh(origin, destinations, start, end, maxAgeMs) {
  return orderedWarmRoutes(origin, destinations, start, end, maxAgeMs);
}

// Missing routes first, then existing fares closest to expiry. Destination
// order from prioritizeAirports is preserved inside the missing group so
// DEN/SLC hubs and popular airports stay ahead of the rest.
function orderedWarmRoutes(origin, destinations, start, end, maxAgeMs) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  const ageLimit = maxAgeMs == null ? REFRESH_AGE_MS : maxAgeMs;
  const missing = [];
  const refresh = [];
  let order = 0;
  for (const raw of destinations || []) {
    const ap = String(raw || '').toUpperCase();
    if (!IATA_RE.test(ap) || ap === from) continue;
    const key = cacheKey(from, ap, winS, winE);
    const hit = cacheGet(key);
    if (hit) {
      if (hit.age >= ageLimit) refresh.push({ ap, age: hit.age, order });
      order += 1;
      continue;
    }
    // Missing routes and confirmed misses both stay refreshable. Travelpayouts
    // fill does not spend the seller budget, and a miss that was recorded
    // after a budget skip must not sit untouched for 4.5h.
    missing.push(ap);
    order += 1;
  }
  refresh.sort((a, b) => (b.age - a.age) || (a.order - b.order));
  return [...missing, ...refresh.map(row => row.ap)];
}

function originCacheStats(origin, destinations, start, end) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  let fresh = 0;
  let empty = 0;
  let stale = 0;
  let missing = 0;
  for (const raw of destinations || []) {
    const ap = String(raw || '').toUpperCase();
    if (!IATA_RE.test(ap) || ap === from) continue;
    const key = cacheKey(from, ap, winS, winE);
    const hit = cacheGet(key);
    if (hit) {
      if (hit.age >= REFRESH_AGE_MS) stale += 1;
      else fresh += 1;
      continue;
    }
    if (missGet(key)) empty += 1;
    else missing += 1;
  }
  return { fresh, empty, stale, missing, cached: fresh + stale };
}

function _setFetchedAtForTest(origin, dest, start, end, ts) {
  const key = cacheKey(String(origin || '').toUpperCase(), String(dest || '').toUpperCase(), start, end);
  const hit = _cache.get(key);
  if (hit) hit.fetchedAt = ts;
}

function _resetCacheForTests() {
  _cache.clear();
  _miss.clear();
  _inflight.clear();
  _destInflight.clear();
}

function prioritizeAirports(skiing, beach, now = new Date()) {
  const month = now.getUTCMonth();
  const skiFirst = month >= 10 || month <= 3;
  const ski = [...new Set(skiing || [])];
  const sea = [...new Set(beach || [])];
  const hubs = ['DEN', 'SLC'].filter(ap => ski.includes(ap) || sea.includes(ap));
  const primary = skiFirst ? ski : sea;
  const secondary = skiFirst ? sea : ski;
  const ordered = [];
  const seen = new Set();
  for (const ap of [...hubs, ...primary, ...secondary]) {
    if (!IATA_RE.test(ap) || seen.has(ap)) continue;
    seen.add(ap);
    ordered.push(ap);
  }
  return ordered;
}

module.exports = {
  pickInWindow, lookupWindowFares, cacheCount, cacheSnapshot, venueAirports,
  rememberFare, markMisses, windowPairs, getCachedExactFare, getCachedWindowFare,
  getCachedWindowMiss, routesNeedingRefresh, orderedWarmRoutes, originCacheStats,
  searchUrl, outboundArrivesInTime, prioritizeAirports, BATCH_SIZE,
  CACHE_TTL_MS, CACHE_MAX_AGE_MS, IGNAV_MAX_AGE_MS, REFRESH_AGE_MS, WARM_ORIGINS,
  _setFetchedAtForTest, _resetCacheForTests, persistNow,
};
