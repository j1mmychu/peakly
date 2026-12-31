'use strict';

// Exact-date round trips the Travelpayouts calendar drops.
// The calendar keeps one cheapest return per departure day, and the month
// matrix is often empty for the same trip. whentofly reads the Travelpayouts
// v3 cache, needs no key, and returns a booking link bound to that price.
// Callers must keep only the requested depart and return dates.

const https = require('https');
const { parseJsonBuffer } = require('./upstream-json');
const budget = require('./fare-budget');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;
const BATCH_SIZE = 8;

const _inflight = new Map();
const _exactMiss = new Map();
const MISS_TTL_MS = 6 * 60 * 60 * 1000;

function getJson(url, timeoutMs) {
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
    req.setTimeout(timeoutMs, () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
  });
}

function nights(depart, ret) {
  const a = Date.parse(depart + 'T00:00:00Z');
  const b = Date.parse(ret + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function pickExact(rows, destination, depart, ret) {
  let best = null;
  for (const row of rows || []) {
    if (!row || row.outside_requested_window === true) continue;
    const ap = String(row.destination_airport || row.destination || '').toUpperCase();
    if (ap !== destination) continue;
    const dep = String(row.departure_date || row.depart_date || '').slice(0, 10);
    const back = String(row.return_date || '').slice(0, 10);
    if (dep !== depart || back !== ret) continue;
    const arriveDep = typeof row.outbound_departure_local === 'string' ? row.outbound_departure_local : '';
    const arriveAt = typeof row.outbound_arrival_local === 'string' ? row.outbound_arrival_local : '';
    if (arriveDep.length >= 16 && arriveAt.length >= 16) {
      const depDay = arriveDep.slice(0, 10);
      const arrDay = arriveAt.slice(0, 10);
      if (arrDay > depDay || (arrDay === depDay && arriveAt.slice(11, 16) > '23:00')) continue;
    }
    const price = row.price && typeof row.price.amount === 'number'
      ? row.price.amount
      : (typeof row.price === 'number' ? row.price : null);
    if (!(price > 0)) continue;
    const book = typeof row.book_url === 'string' && row.book_url.startsWith('https://') ? row.book_url : null;
    if (!book) continue;
    if (!best || price < best.price) {
      best = {
        price: Math.round(price),
        depart_date: dep,
        return_date: back,
        book_url: book,
        found_at: null,
        exact: true,
        source: 'seller',
      };
    }
  }
  return best;
}

function missKey(origin, dest, depart, ret) {
  return origin + '|' + dest + '|' + depart + '|' + ret;
}

function exactMissGet(origin, dest, depart, ret) {
  const key = missKey(origin, dest, depart, ret);
  const at = _exactMiss.get(key);
  if (!at) return false;
  if (Date.now() - at > MISS_TTL_MS) {
    _exactMiss.delete(key);
    return false;
  }
  return true;
}

function exactMissSet(origin, dest, depart, ret) {
  _exactMiss.set(missKey(origin, dest, depart, ret), Date.now());
}

function sellerSearchUrl(origin, destination, depart, ret) {
  const dests = Array.isArray(destination) ? destination.join(',') : String(destination || '');
  const n = nights(depart, ret);
  const q = new URLSearchParams({
    from: origin, to: dests,
    earliest: depart,
    latest: ret,
    min_days: String(n),
    max_days: String(n),
    one_way: 'false',
    currency: 'USD',
    top_n: dests.includes(',') ? '40' : '5',
    sellers: 'false',
    ch: 'out-peakly',
    outbound_arrive_by: '23:00',
  });
  return 'https://whentofly.io/search?' + q.toString();
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function fetchExactSellerBatch(origin, destinations, depart, ret, opts) {
  const from = String(origin || '').toUpperCase();
  const timeoutMs = (opts && opts.timeoutMs) || 2800;
  const fetchJson = (opts && opts.fetchJson) || ((url, ms) => getJson(url, ms));
  const meta = {
    category: (opts && opts.budgetCategory) || 'phone',
    endpoint: (opts && opts.endpoint) || '/api/flights',
    origin: from,
  };
  const dests = [];
  const seen = new Set();
  for (const raw of destinations || []) {
    const to = String(raw || '').toUpperCase();
    if (!IATA_RE.test(to) || to === from || seen.has(to)) continue;
    seen.add(to);
    dests.push(to);
  }
  const results = {};
  if (!IATA_RE.test(from) || !DATE_RE.test(depart) || !DATE_RE.test(ret) || ret <= depart) {
    return { results, exhausted: false, searched: false };
  }
  const n = nights(depart, ret);
  if (n == null || n < 1 || n > 14) return { results, exhausted: false, searched: false };

  const missing = dests.filter(dest => !exactMissGet(from, dest, depart, ret));
  if (!missing.length) return { results, exhausted: false, searched: false };

  let exhausted = false;
  let searched = false;
  for (const batch of chunk(missing, BATCH_SIZE)) {
    const batchKey = from + '|' + batch.join(',') + '|' + depart + '|' + ret;
    let job = _inflight.get(batchKey);
    if (!job) {
      job = (async () => {
        const found = {};
        if (!budget.tryConsume(1, meta)) return { found, exhausted: true, searched: false };
        let json;
        try {
          json = await fetchJson(sellerSearchUrl(from, batch, depart, ret), timeoutMs);
        } catch {
          return { found, exhausted: false, searched: false, failed: true };
        }
        const rows = json && json.results;
        for (const dest of batch) {
          const fare = pickExact(rows, dest, depart, ret);
          if (fare) found[dest] = fare;
          else exactMissSet(from, dest, depart, ret);
        }
        return { found, exhausted: false, searched: true };
      })().finally(() => { _inflight.delete(batchKey); });
      _inflight.set(batchKey, job);
    }
    const outcome = await job;
    if (outcome.exhausted) exhausted = true;
    if (outcome.searched) searched = true;
    Object.assign(results, outcome.found || {});
  }
  return { results, exhausted, searched };
}

async function fetchExactSellerFare(origin, destination, depart, ret, timeoutMs, opts) {
  const from = String(origin || '').toUpperCase();
  const to = String(destination || '').toUpperCase();
  if (!IATA_RE.test(from) || !IATA_RE.test(to) || from === to) return null;
  if (!DATE_RE.test(depart) || !DATE_RE.test(ret) || ret <= depart) return null;
  const out = await fetchExactSellerBatch(from, [to], depart, ret, {
    timeoutMs: timeoutMs || 2800,
    budgetCategory: (opts && opts.budgetCategory) || 'phone',
    endpoint: (opts && opts.endpoint) || '/api/flights',
    fetchJson: opts && opts.fetchJson,
  });
  if (out.exhausted) {
    const err = new Error('budget');
    err.code = 'BUDGET';
    throw err;
  }
  return out.results[to] || null;
}

function _resetSellerForTests() {
  _inflight.clear();
  _exactMiss.clear();
}

module.exports = {
  fetchExactSellerFare, fetchExactSellerBatch, pickExact, sellerSearchUrl,
  BATCH_SIZE, _resetSellerForTests,
};
