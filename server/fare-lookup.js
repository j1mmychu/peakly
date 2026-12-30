'use strict';

const fs = require('fs');

// Flight lookup with a hard time budget.
//
// Travelpayouts calendar + month-matrix are cached data, usually well under a
// second, but a slow or hung upstream used to sit on an 8s socket timeout.
// A batch of 12 airports at concurrency 6 was two of those waves — up to 16s
// — and the phone aborted before any fare, including the fast empty misses,
// could be applied. Each lookup now settles inside `upstreamMs`. A batch
// settles inside `batchDeadlineMs` even if a lookup ignores its own timer.

const IATA_RE = /^[A-Z]{3}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function callWithTimeout(fn, ms) {
  return new Promise(resolve => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish({ entries: [], timedOut: true }), ms);
    Promise.resolve()
      .then(fn)
      .then(entries => finish({
        entries: Array.isArray(entries) ? entries : [],
        timedOut: false,
      }))
      .catch(() => finish({ entries: [], timedOut: true }));
  });
}

function emptyBody(destination, depart_date, return_date, settled) {
  const dated = !!(depart_date && return_date);
  return {
    success: true,
    data: { [destination]: {} },
    mode: dated ? 'specific' : 'undated',
    requested: { depart_date: depart_date || null, return_date: return_date || null },
    settled: !!settled,
  };
}

function createFareService(opts) {
  const selectExactFare = opts.selectExactFare;
  const fetchCalendar = opts.fetchCalendar;
  const fetchMatrix = opts.fetchMatrix;
  const fetchFallback = opts.fetchFallback;
  const fallbackMs = opts.fallbackMs || 3000;
  const upstreamMs = opts.upstreamMs || 1600;
  const now = opts.now || Date.now;
  const hitTtlMs = opts.hitTtlMs != null ? opts.hitTtlMs : 30 * 60 * 1000;
  const missTtlMs = opts.missTtlMs != null ? opts.missTtlMs : 15 * 60 * 1000;
  // A timeout is "we could not check", not "there is no fare". Short TTL so
  // the next open can try again without hammering a sick upstream.
  const timeoutTtlMs = opts.timeoutTtlMs != null ? opts.timeoutTtlMs : 60 * 1000;
  const maxAgeMs = opts.maxAgeMs != null ? opts.maxAgeMs : 6 * 60 * 60 * 1000;
  const batchConcurrency = opts.batchConcurrency || 6;
  const batchDeadlineMs = opts.batchDeadlineMs || 3800;
  const cacheFile = opts.cacheFile || null;
  const cache = new Map();
  const inflight = new Map();
  let saveTimer = null;

  function persist() {
    if (!cacheFile) return;
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        const obj = {};
        const t = now();
        for (const [k, v] of cache) {
          if (v && v.body && t - v.ts <= maxAgeMs) obj[k] = v;
        }
        fs.writeFileSync(cacheFile, JSON.stringify(obj));
      } catch { /* cache is an optimization */ }
    }, 400);
  }

  function loadDisk() {
    if (!cacheFile) return;
    try {
      const obj = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      const t = now();
      for (const [k, v] of Object.entries(obj || {})) {
        if (v && v.body && v.ts && v.ttl && t - v.ts <= maxAgeMs) cache.set(k, v);
      }
    } catch { /* no cache yet */ }
  }
  loadDisk();

  function cacheGet(key) {
    const hit = cache.get(key);
    if (!hit) return null;
    const age = now() - hit.ts;
    if (!(age >= 0) || age > maxAgeMs) {
      cache.delete(key);
      return null;
    }
    return { body: stampBody(hit.body, hit.ts), stale: age >= hit.ttl, kind: hit.kind || 'ok', ts: hit.ts };
  }

  function stampBody(body, ts) {
    if (!body || typeof body !== 'object') return body;
    const fetched = new Date(ts || now()).toISOString();
    const data = body.data && typeof body.data === 'object' ? { ...body.data } : body.data;
    if (data) {
      for (const dest of Object.keys(data)) {
        const months = data[dest];
        if (!months || typeof months !== 'object') continue;
        const nextMonths = {};
        for (const [month, row] of Object.entries(months)) {
          nextMonths[month] = row && typeof row === 'object' && row.price > 0
            ? { ...row, fetched_at: row.fetched_at || fetched }
            : row;
        }
        data[dest] = nextMonths;
      }
    }
    return { ...body, data, fetched_at: body.fetched_at || fetched };
  }

  function cacheSet(key, body, kind) {
    const ttl = kind === 'hit' ? hitTtlMs : kind === 'miss' ? missTtlMs : timeoutTtlMs;
    if (cache.size > 4000) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, { ts: now(), body, ttl, kind });
    persist();
  }

  async function lookupFare(originRaw, destinationRaw, depart_date, return_date, opts) {
    const skipFallback = !!(opts && opts.skipFallback);
    const origin = String(originRaw || '').toUpperCase();
    const destination = String(destinationRaw || '').toUpperCase();
    if (!IATA_RE.test(origin) || !IATA_RE.test(destination)) {
      return { status: 400, body: { success: false, error: 'origin and destination must be 3-letter IATA codes' }, cache: 'error' };
    }
    if (depart_date && !DATE_RE.test(depart_date)) {
      return { status: 400, body: { success: false, error: 'depart_date must be YYYY-MM-DD' }, cache: 'error' };
    }
    if (return_date && !DATE_RE.test(return_date)) {
      return { status: 400, body: { success: false, error: 'return_date must be YYYY-MM-DD' }, cache: 'error' };
    }

    const fareKey = `${origin}|${destination}|${depart_date || ''}|${return_date || ''}`;
    const cached = cacheGet(fareKey);
    if (cached && !cached.stale) return { status: 200, body: cached.body, cache: 'hit' };

    const pending = inflight.get(fareKey);
    if (pending) {
      // A stale price is already on the phone's next paint. Don't make this
      // caller wait for the refresh that is filling the cache.
      if (cached && cached.stale && cached.kind !== 'timeout') {
        return { status: 200, body: cached.body, cache: 'stale' };
      }
      return pending;
    }

    const job = computeFare(origin, destination, depart_date, return_date, fareKey, skipFallback)
      .finally(() => { inflight.delete(fareKey); });
    inflight.set(fareKey, job);
    if (cached && cached.stale && cached.kind !== 'timeout') {
      return { status: 200, body: cached.body, cache: 'stale' };
    }
    return job;
  }

  async function computeFare(origin, destination, depart_date, return_date, fareKey, skipFallback) {
    if (!depart_date || !return_date) {
      const body = emptyBody(destination, depart_date, return_date, true);
      cacheSet(fareKey, body, 'miss');
      return { status: 200, body: stampBody(body, now()), cache: 'miss' };
    }

    const month = depart_date.slice(0, 7);
    // Seller lookup runs beside the calendar. A miss on the calendar is often
    // a real trip the calendar dropped, and waiting for the miss before asking
    // pushes the phone past its 4s batch budget.
    const fallbackJob = fetchFallback && !skipFallback
      ? callWithTimeout(
        () => fetchFallback(origin, destination, depart_date, return_date).then(fare => (fare ? [fare] : [])),
        fallbackMs,
      )
      : Promise.resolve({ entries: [], timedOut: false });
    const [cal, matrix, fallback] = await Promise.all([
      callWithTimeout(() => fetchCalendar(origin, destination, month), upstreamMs),
      callWithTimeout(() => fetchMatrix(origin, destination, month), upstreamMs),
      fallbackJob,
    ]);
    const timedOut = !!(cal.timedOut || matrix.timedOut || fallback.timedOut);
    let exact = selectExactFare([...(cal.entries || []), ...(matrix.entries || [])], depart_date, return_date);
    if (!exact && fallback.entries && fallback.entries[0]) {
      const fare = fallback.entries[0];
      if (fare.depart_date === depart_date && fare.return_date === return_date && fare.price > 0) {
        exact = fare;
      }
    }

    if (!exact) {
      // A timeout is "we could not check". Keep the last trustworthy hit
      // until max age instead of flipping a $473 card to empty on the next
      // request. A confirmed miss still clears the fare.
      const prev = cache.get(fareKey);
      if (timedOut && prev && prev.kind === 'hit' && prev.body && (now() - prev.ts) <= maxAgeMs) {
        return { status: 200, body: stampBody(prev.body, prev.ts), cache: 'timeout' };
      }
      // Both sources answered and neither had this exact round trip.
      // A timeout is not that answer — don't pin it for the long miss TTL.
      // A calendar-only warm must not store a miss: the phone still asks
      // the seller path, and a cached empty would hide that later fare.
      const body = emptyBody(destination, depart_date, return_date, !timedOut);
      if (!skipFallback) cacheSet(fareKey, body, timedOut ? 'timeout' : 'miss');
      return { status: 200, body: stampBody(body, now()), cache: timedOut ? 'timeout' : 'miss' };
    }

    const dateKey = depart_date.slice(0, 7);
    const body = {
      success: true,
      data: { [destination]: { [dateKey]: {
        price: exact.price,
        depart_date: exact.depart_date,
        return_date: exact.return_date,
        found_at: exact.found_at,
        exact: true,
        book_url: exact.book_url || null,
      } } },
      mode: 'specific',
      source: exact.source,
      settled: true,
    };
    cacheSet(fareKey, body, 'hit');
    return { status: 200, body: stampBody(body, now()), cache: 'miss' };
  }

  async function lookupBatch({ origin, destinations, depart_date, return_date }) {
    const from = String(origin || '').toUpperCase();
    const dests = [];
    const seen = new Set();
    const list = Array.isArray(destinations) ? destinations.slice(0, 12) : [];
    for (const raw of list) {
      const destination = String(raw || '').toUpperCase();
      if (!IATA_RE.test(destination) || seen.has(destination)) continue;
      seen.add(destination);
      dests.push(destination);
    }
    if (!IATA_RE.test(from) || dests.length === 0) {
      return { status: 400, body: { success: false, error: 'origin and destinations required' } };
    }

    const results = {};
    let cursor = 0;
    const worker = async () => {
      while (cursor < dests.length) {
        const destination = dests[cursor++];
        const out = await lookupFare(from, destination, depart_date || '', return_date || '');
        results[destination] = out.body;
      }
    };
    const n = Math.min(batchConcurrency, dests.length);
    let timer;
    await new Promise(resolve => {
      let pending = n;
      timer = setTimeout(resolve, batchDeadlineMs);
      for (let i = 0; i < n; i++) {
        worker().then(() => {
          pending -= 1;
          if (pending === 0) {
            clearTimeout(timer);
            resolve();
          }
        }, () => {
          pending -= 1;
          if (pending === 0) {
            clearTimeout(timer);
            resolve();
          }
        });
      }
    });
    clearTimeout(timer);

    for (const destination of dests) {
      if (!results[destination]) {
        // The lookup is still running. Hand the phone an empty body so it
        // can leave the loading state. settled:false means "don't remember
        // this as a real miss" — the in-flight lookup will cache the truth.
        results[destination] = emptyBody(destination, depart_date || '', return_date || '', false);
      }
    }
    return { status: 200, body: { success: true, results } };
  }

  return { lookupFare, lookupBatch, cache, inflight };
}

module.exports = { createFareService, callWithTimeout, emptyBody };
