'use strict';

// Background-only Ignav round-trip search. The phone never calls this:
// searches take 4–10s and the free remainder is tiny. One POST is one
// budgeted request. Booking links stay on Peakly's existing date-exact
// deep links — /api/fares/booking-links is never called.

const https = require('https');
const fs = require('fs');
const path = require('path');
const { parseJsonBuffer } = require('./upstream-json');
const budget = require('./ignav-budget');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;
const SEARCH_URL = 'https://ignav.com/api/fares/round-trip';
const TIMEOUT_MS = 15000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_RESULTS = 40;
const EMPTY_TTL_MS = 24 * 60 * 60 * 1000;
const BACKOFF_MS = [1000, 3000, 8000];

const _inflight = new Map();
const _empty = new Map();
let _saveTimer = null;

function emptyCacheFile() {
  return process.env.IGNAV_EMPTY_CACHE || path.join(__dirname, 'ignav-empty-cache.json');
}

function emptyKey(origin, dest, start, end) {
  return origin + '|' + dest + '|' + start + '|' + end;
}

function loadEmpty() {
  try {
    const obj = JSON.parse(fs.readFileSync(emptyCacheFile(), 'utf8'));
    const now = Date.now();
    for (const [k, at] of Object.entries(obj || {})) {
      if (Number.isFinite(at) && now - at <= EMPTY_TTL_MS) _empty.set(k, at);
    }
  } catch { /* no cache yet */ }
}
loadEmpty();

function persistEmpty() {
  if (_saveTimer) return;
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    try {
      const obj = {};
      const now = Date.now();
      for (const [k, at] of _empty) {
        if (now - at <= EMPTY_TTL_MS) obj[k] = at;
      }
      fs.writeFileSync(emptyCacheFile(), JSON.stringify(obj));
    } catch { /* cache is an optimization */ }
  }, 200);
}

function emptyGet(origin, dest, start, end) {
  const key = emptyKey(origin, dest, start, end);
  const at = _empty.get(key);
  if (!at) return false;
  if (Date.now() - at > EMPTY_TTL_MS) {
    _empty.delete(key);
    return false;
  }
  return true;
}

function emptySet(origin, dest, start, end) {
  _empty.set(emptyKey(origin, dest, start, end), Date.now());
  persistEmpty();
}

function localParts(value) {
  const raw = String(value || '');
  if (raw.length < 16) return null;
  const day = raw.slice(0, 10);
  const hm = raw.slice(11, 16);
  if (!DATE_RE.test(day) || !/^\d{2}:\d{2}$/.test(hm)) return null;
  return { day, hm };
}

function lastSegment(leg) {
  const segs = leg && Array.isArray(leg.segments) ? leg.segments : [];
  return segs.length ? segs[segs.length - 1] : null;
}

function firstSegment(leg) {
  const segs = leg && Array.isArray(leg.segments) ? leg.segments : [];
  return segs.length ? segs[0] : null;
}

function stopCount(leg) {
  const segs = leg && Array.isArray(leg.segments) ? leg.segments : [];
  return Math.max(0, segs.length - 1);
}

function outboundArrivesFridayEvening(itinerary, departDate) {
  const last = lastSegment(itinerary && itinerary.outbound);
  if (!last) return false;
  const arr = localParts(last.arrival_time_local);
  if (!arr) return false;
  if (arr.day !== departDate) return false;
  return arr.hm <= '23:00';
}

function inboundArrivesByReturnDay(itinerary, returnDate) {
  const last = lastSegment(itinerary && itinerary.inbound);
  if (!last) return false;
  const arr = localParts(last.arrival_time_local);
  if (!arr) return false;
  return arr.day <= returnDate;
}

function itineraryDatesMatch(itinerary, departDate, returnDate) {
  const outFirst = firstSegment(itinerary && itinerary.outbound);
  const inFirst = firstSegment(itinerary && itinerary.inbound);
  if (!outFirst || !inFirst) return false;
  const dep = localParts(outFirst.departure_time_local);
  const back = localParts(inFirst.departure_time_local);
  if (!dep || !back) return false;
  return dep.day === departDate && back.day === returnDate;
}

function itineraryAirportsMatch(itinerary, origin, dest) {
  const outFirst = firstSegment(itinerary && itinerary.outbound);
  const outLast = lastSegment(itinerary && itinerary.outbound);
  const inFirst = firstSegment(itinerary && itinerary.inbound);
  const inLast = lastSegment(itinerary && itinerary.inbound);
  if (!outFirst || !outLast || !inFirst || !inLast) return false;
  if (origin && String(outFirst.departure_airport || '').toUpperCase() !== origin) return false;
  if (dest && String(outLast.arrival_airport || '').toUpperCase() !== dest) return false;
  if (dest && String(inFirst.departure_airport || '').toUpperCase() !== dest) return false;
  if (origin && String(inLast.arrival_airport || '').toUpperCase() !== origin) return false;
  return true;
}

function pickVerifiedFare(payload, departDate, returnDate, origin, dest) {
  const itineraries = payload && Array.isArray(payload.itineraries) ? payload.itineraries : [];
  const from = String(origin || (payload && payload.origin) || '').toUpperCase();
  const ap = String(dest || (payload && payload.destination) || '').toUpperCase();
  let best = null;
  for (const row of itineraries) {
    if (!row || !row.price) continue;
    if (row.price.status !== 'verified') continue;
    const amount = typeof row.price.amount === 'number' ? row.price.amount : Number(row.price.amount);
    if (!(amount > 0)) continue;
    const currency = String(row.price.currency || '').toUpperCase();
    if (currency && currency !== 'USD') continue;
    if (!itineraryAirportsMatch(row, from, ap)) continue;
    if (!itineraryDatesMatch(row, departDate, returnDate)) continue;
    if (!outboundArrivesFridayEvening(row, departDate)) continue;
    if (!inboundArrivesByReturnDay(row, returnDate)) continue;
    const candidate = {
      price: Math.round(amount),
      depart_date: departDate,
      return_date: returnDate,
      book_url: null,
      source: 'ignav',
      stops_out: stopCount(row.outbound),
      stops_in: stopCount(row.inbound),
      carrier_out: row.outbound && row.outbound.carrier ? String(row.outbound.carrier) : null,
      carrier_in: row.inbound && row.inbound.carrier ? String(row.inbound.carrier) : null,
    };
    if (!best || candidate.price < best.price) best = candidate;
  }
  if (!best) return null;
  const observed = payload && typeof payload.observed_at === 'string' && payload.observed_at
    ? payload.observed_at
    : null;
  return {
    price: best.price,
    depart_date: best.depart_date,
    return_date: best.return_date,
    book_url: null,
    source: 'ignav',
    fetched_at: observed,
    stops_out: best.stops_out,
    stops_in: best.stops_in,
  };
}

function postRoundTrip(body, timeoutMs) {
  const key = budget.apiKey();
  if (!key) return Promise.reject(Object.assign(new Error('ignav disabled'), { code: 'DISABLED' }));
  const payload = Buffer.from(JSON.stringify(body));
  const ms = timeoutMs || TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const req = https.request(SEARCH_URL, {
      method: 'POST',
      headers: {
        'X-Api-Key': key,
        'Content-Type': 'application/json',
        'Content-Length': payload.length,
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'User-Agent': 'Peakly/1.0',
      },
    }, res => {
      const chunks = [];
      let size = 0;
      let overflow = false;
      res.on('data', chunk => {
        if (overflow) return;
        size += chunk.length;
        if (size > MAX_RESPONSE_BYTES) {
          overflow = true;
          req.destroy();
          reject(Object.assign(new Error('ignav response too large'), { status: res.statusCode }));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => {
        if (overflow) return;
        const buf = Buffer.concat(chunks);
        chunks.length = 0;
        const parsed = parseJsonBuffer(buf, res.headers['content-encoding']);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          json: parsed.json,
          parseError: parsed.parseError,
        });
      });
    });
    req.setTimeout(ms, () => {
      req.destroy();
      reject(Object.assign(new Error('timeout'), { code: 'TIMEOUT' }));
    });
    req.on('error', err => {
      reject(err);
    });
    req.end(payload);
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function retryAfterMs(headers, attempt) {
  const raw = headers && (headers['retry-after'] || headers['Retry-After']);
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return Math.min(30000, Math.ceil(n * 1000));
  return BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
}

async function searchRoundTrip(origin, dest, start, end, opts) {
  const from = String(origin || '').toUpperCase();
  const ap = String(dest || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  if (!budget.enabled()) return { fare: null, skipped: 'disabled' };
  if (!IATA_RE.test(from) || !IATA_RE.test(ap) || from === ap) return { fare: null, skipped: 'bad-route' };
  if (!DATE_RE.test(winS) || !DATE_RE.test(winE) || winE <= winS) return { fare: null, skipped: 'bad-dates' };
  if (emptyGet(from, ap, winS, winE)) return { fare: null, skipped: 'empty-cache' };

  const key = emptyKey(from, ap, winS, winE);
  const pending = _inflight.get(key);
  if (pending) return pending;

  const job = (async () => {
    const body = {
      origin: from,
      destination: ap,
      departure_date: winS,
      return_date: winE,
      adults: 1,
      cabin_class: 'economy',
      market: 'US',
      max_results: MAX_RESULTS,
    };
    const fetchFn = (opts && opts.fetchRoundTrip) || postRoundTrip;
    let lastErr = null;
    let consumed = false;
    for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
      if (!consumed || attempt > 0) {
        if (!budget.tryConsume(from)) return { fare: null, skipped: 'budget' };
        consumed = true;
      }
      let out;
      try {
        out = await fetchFn(body, TIMEOUT_MS);
      } catch (err) {
        lastErr = err;
        if (attempt < BACKOFF_MS.length) {
          await sleep((opts && opts.backoffMs) || BACKOFF_MS[attempt]);
          continue;
        }
        return { fare: null, failed: true, error: 'timeout' };
      }
      const status = out && out.status;
      if (status === 402) {
        budget.disableForBilling();
        return { fare: null, disabled: true, status: 402 };
      }
      if (status === 429 || status === 503) {
        console.log(`[ignav] ${status} origin=${from} dest=${ap} attempt=${attempt + 1}`);
        if (attempt < BACKOFF_MS.length) {
          const wait = (opts && opts.backoffMs) != null
            ? opts.backoffMs
            : retryAfterMs(out.headers, attempt);
          await sleep(wait);
          continue;
        }
        return { fare: null, failed: true, status };
      }
      if (status !== 200 || !out.json) {
        return { fare: null, failed: true, status: status || 0 };
      }
      const fare = pickVerifiedFare(out.json, winS, winE, from, ap);
      out.json = null;
      if (!fare) {
        emptySet(from, ap, winS, winE);
        return { fare: null, empty: true };
      }
      return { fare };
    }
    return { fare: null, failed: true, error: lastErr ? 'upstream' : 'retry' };
  })().finally(() => {
    _inflight.delete(key);
  });

  _inflight.set(key, job);
  return job;
}

function _resetIgnavForTests() {
  _inflight.clear();
  _empty.clear();
}

module.exports = {
  pickVerifiedFare,
  searchRoundTrip,
  outboundArrivesFridayEvening,
  inboundArrivesByReturnDay,
  stopCount,
  emptyGet,
  EMPTY_TTL_MS,
  SEARCH_URL,
  _resetIgnavForTests,
};
