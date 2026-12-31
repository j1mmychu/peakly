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
//
// Lookup order: shared weekend cache, then Travelpayouts, then a batched
// whentofly search only when both miss.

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

function fareBody(destination, exact) {
  const dateKey = String(exact.depart_date || '').slice(0, 7);
  return {
    success: true,
    data: { [destination]: { [dateKey]: {
      price: exact.price,
      depart_date: exact.depart_date,
      return_date: exact.return_date,
      found_at: exact.found_at || null,
      fetched_at: exact.fetched_at || null,
      exact: true,
      book_url: exact.book_url || null,
      source: exact.source || null,
    } } },
    mode: 'specific',
    source: exact.source,
    settled: true,
    fetched_at: exact.fetched_at || null,
  };
}

function createFareService(opts) {
  const selectExactFare = opts.selectExactFare;
  const fetchCalendar = opts.fetchCalendar;
  const fetchMatrix = opts.fetchMatrix;
  const fetchFallback = opts.fetchFallback;
  const fetchFallbackBatch = opts.fetchFallbackBatch;
  const readSharedFare = opts.readSharedFare;
  const readSharedWindowFare = opts.readSharedWindowFare;
  const readSharedMiss = opts.readSharedMiss;
  const rememberSharedFare = opts.rememberSharedFare;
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

  function sharedHit(origin, destination, depart_date, return_date) {
    if (!readSharedFare || !depart_date || !return_date) return null;
    const fare = readSharedFare(origin, destination, depart_date, return_date);
    if (!fare || !(fare.price > 0)) return null;
    if (fare.depart_date !== depart_date || fare.return_date !== return_date) return null;
    return fare;
  }

  async function lookupFare(originRaw, destinationRaw, depart_date, return_date, opts) {
    const skipFallback = !!(opts && opts.skipFallback);
    const skipShared = !!(opts && (opts.skipShared || opts.waitFresh));
    const waitFresh = !!(opts && opts.waitFresh);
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

    if (!skipShared) {
      const shared = sharedHit(origin, destination, depart_date, return_date);
      if (shared) {
        const body = fareBody(destination, shared);
        return { status: 200, body: stampBody(body, Date.parse(shared.fetched_at) || now()), cache: 'hit' };
      }
    }

    const fareKey = `${origin}|${destination}|${depart_date || ''}|${return_date || ''}`;
    const cached = cacheGet(fareKey);
    if (cached && !cached.stale && !waitFresh) return { status: 200, body: cached.body, cache: 'hit' };

    const pending = inflight.get(fareKey);
    if (pending) {
      // A stale price is already on the phone's next paint. Don't make this
      // caller wait for the refresh that is filling the cache.
      if (!waitFresh && cached && cached.stale && cached.kind !== 'timeout') {
        return { status: 200, body: cached.body, cache: 'stale' };
      }
      return pending;
    }

    const job = computeFare(origin, destination, depart_date, return_date, fareKey, skipFallback, opts)
      .finally(() => { inflight.delete(fareKey); });
    inflight.set(fareKey, job);
    if (!waitFresh && cached && cached.stale && cached.kind !== 'timeout') {
      return { status: 200, body: cached.body, cache: 'stale' };
    }
    return job;
  }

  async function runFallback(origin, destination, depart_date, return_date, skipFallback, callOpts) {
    if (skipFallback) return { entries: [], timedOut: false, exhausted: false };
    if (readSharedMiss && readSharedMiss(origin, destination, depart_date, return_date)) {
      return { entries: [], timedOut: false, exhausted: false };
    }
    if (fetchFallbackBatch) {
      try {
        const out = await fetchFallbackBatch({
          origin, destinations: [destination], depart_date, return_date,
          budgetCategory: (callOpts && callOpts.budgetCategory) || 'phone',
          endpoint: (callOpts && callOpts.endpoint) || '/api/flights',
        });
        if (out && out.exhausted) return { entries: [], timedOut: false, exhausted: true };
        const fare = out && out.results ? out.results[destination] : null;
        return { entries: fare ? [fare] : [], timedOut: false, exhausted: false };
      } catch (err) {
        if (err && err.code === 'BUDGET') return { entries: [], timedOut: false, exhausted: true };
        return { entries: [], timedOut: true, exhausted: false };
      }
    }
    if (!fetchFallback) return { entries: [], timedOut: false, exhausted: false };
    try {
      const wrapped = await callWithTimeout(
        () => fetchFallback(origin, destination, depart_date, return_date).then(fare => (fare ? [fare] : [])),
        fallbackMs,
      );
      return { ...wrapped, exhausted: false };
    } catch (err) {
      if (err && err.code === 'BUDGET') return { entries: [], timedOut: false, exhausted: true };
      return { entries: [], timedOut: true, exhausted: false };
    }
  }

  async function computeFare(origin, destination, depart_date, return_date, fareKey, skipFallback, callOpts) {
    if (!depart_date || !return_date) {
      const body = emptyBody(destination, depart_date, return_date, true);
      cacheSet(fareKey, body, 'miss');
      return { status: 200, body: stampBody(body, now()), cache: 'miss' };
    }

    const month = depart_date.slice(0, 7);
    const upMs = (callOpts && callOpts.upstreamMs) || upstreamMs;
    const [cal, matrix] = await Promise.all([
      callWithTimeout(() => fetchCalendar(origin, destination, month), upMs),
      callWithTimeout(() => fetchMatrix(origin, destination, month), upMs),
    ]);
    let timedOut = !!(cal.timedOut || matrix.timedOut);
    let exact = selectExactFare([...(cal.entries || []), ...(matrix.entries || [])], depart_date, return_date);

    let fallback = { entries: [], timedOut: false, exhausted: false };
    if (!exact) {
      fallback = await runFallback(origin, destination, depart_date, return_date, skipFallback, callOpts);
      timedOut = timedOut || !!fallback.timedOut;
      if (fallback.entries && fallback.entries[0]) {
        const fare = fallback.entries[0];
        if (fare.depart_date === depart_date && fare.return_date === return_date && fare.price > 0) {
          exact = fare;
        }
      }
    }

    if (!exact) {
      // A timeout is "we could not check". Keep the last trustworthy hit
      // until max age instead of flipping a $473 card to empty on the next
      // request. A confirmed miss still clears the fare.
      const prev = cache.get(fareKey);
      if ((timedOut || fallback.exhausted) && prev && prev.kind === 'hit' && prev.body && (now() - prev.ts) <= maxAgeMs) {
        return { status: 200, body: stampBody(prev.body, prev.ts), cache: timedOut ? 'timeout' : 'miss' };
      }
      // Both sources answered and neither had this exact round trip.
      // A timeout or budget exhaustion is not that answer — don't pin it.
      // A calendar-only warm must not store a miss: the phone still asks
      // the seller path, and a cached empty would hide that later fare.
      const unsettled = timedOut || fallback.exhausted;
      const body = emptyBody(destination, depart_date, return_date, !unsettled);
      if (!skipFallback && !unsettled) cacheSet(fareKey, body, 'miss');
      else if (!skipFallback && timedOut) cacheSet(fareKey, body, 'timeout');
      return { status: 200, body: stampBody(body, now()), cache: unsettled ? (timedOut ? 'timeout' : 'miss') : 'miss' };
    }

    const body = fareBody(destination, exact);
    cacheSet(fareKey, body, 'hit');
    if (rememberSharedFare) {
      rememberSharedFare(origin, destination, depart_date, return_date, {
        price: exact.price,
        depart_date: exact.depart_date,
        return_date: exact.return_date,
        book_url: exact.book_url || null,
        source: exact.source || 'calendar',
        found_at: exact.found_at || null,
      }, { fresh: true });
    }
    return { status: 200, body: stampBody(body, now()), cache: 'miss' };
  }

  async function lookupBatch({ origin, destinations, depart_date, return_date, budgetCategory, endpoint }) {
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
    const callOpts = { budgetCategory: budgetCategory || 'phone', endpoint: endpoint || '/api/flights/batch' };
    const batchStarted = Date.now();
    const remainingMs = () => Math.max(0, batchDeadlineMs - (Date.now() - batchStarted));

    // Shared weekend cache first — a card that already has this exact trip
    // must not spend a Travelpayouts or seller check.
    const afterShared = [];
    for (const destination of dests) {
      const shared = sharedHit(from, destination, depart_date, return_date);
      if (shared) results[destination] = stampBody(fareBody(destination, shared), Date.parse(shared.fetched_at) || now());
      else afterShared.push(destination);
    }

    let cursor = 0;
    const jobs = [];
    const worker = async () => {
      while (cursor < afterShared.length) {
        const destination = afterShared[cursor++];
        const out = await lookupFare(from, destination, depart_date || '', return_date || '', {
          skipFallback: true,
          ...callOpts,
        });
        results[destination] = out.body;
      }
    };
    const n = Math.min(batchConcurrency, afterShared.length || 1);
    let timer;
    const calendarDone = afterShared.length === 0
      ? Promise.resolve()
      : new Promise(resolve => {
        let pending = n;
        timer = setTimeout(resolve, Math.max(200, remainingMs() - 900));
        for (let i = 0; i < n; i++) {
          const job = worker().then(() => {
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
          jobs.push(job);
        }
      });
    await calendarDone;
    clearTimeout(timer);

    const sellerNeed = [];
    for (const destination of dests) {
      const body = results[destination];
      const month = String(depart_date || '').slice(0, 7);
      const row = body && body.data && body.data[destination] ? body.data[destination][month] : null;
      if (row && row.price > 0 && row.exact === true) continue;
      if (!body) continue;
      if (body.settled === false) continue;
      // A window fare already stored for this pair means the card can paint.
      // Do not spend a second seller check on the exact-date batch.
      if (readSharedWindowFare && readSharedWindowFare(from, destination, depart_date, return_date)) continue;
      if (readSharedMiss && readSharedMiss(from, destination, depart_date, return_date)) continue;
      sellerNeed.push(destination);
    }

    const storeSeller = (found) => {
      for (const destination of Object.keys(found || {})) {
        const fare = found[destination];
        if (!fare || fare.depart_date !== depart_date || fare.return_date !== return_date) continue;
        const body = fareBody(destination, fare);
        results[destination] = stampBody(body, now());
        cacheSet(`${from}|${destination}|${depart_date || ''}|${return_date || ''}`, body, 'hit');
        if (rememberSharedFare) {
          rememberSharedFare(from, destination, depart_date, return_date, fare, { fresh: true });
        }
      }
    };

    if (sellerNeed.length && (fetchFallbackBatch || fetchFallback) && depart_date && return_date) {
      const sellerJob = (async () => {
        if (fetchFallbackBatch) {
          const out = await fetchFallbackBatch({
            origin: from,
            destinations: sellerNeed,
            depart_date,
            return_date,
            budgetCategory: callOpts.budgetCategory,
            endpoint: callOpts.endpoint,
          });
          storeSeller(out && out.results);
          if (out && !out.exhausted && out.searched) {
            for (const destination of sellerNeed) {
              if (results[destination] && results[destination].data
                && results[destination].data[destination]
                && Object.keys(results[destination].data[destination]).length) continue;
              const body = emptyBody(destination, depart_date, return_date, true);
              results[destination] = stampBody(body, now());
              cacheSet(`${from}|${destination}|${depart_date}|${return_date}`, body, 'miss');
            }
          }
          return;
        }
        for (const destination of sellerNeed) {
          const fallback = await runFallback(from, destination, depart_date, return_date, false, callOpts);
          if (fallback.entries && fallback.entries[0]) storeSeller({ [destination]: fallback.entries[0] });
        }
      })();
      jobs.push(sellerJob);
      await Promise.race([
        sellerJob,
        new Promise(resolve => setTimeout(resolve, Math.max(200, remainingMs()))),
      ]);
      // Late seller results still land in both caches for the next paint.
      sellerJob.then(() => {}, () => {});
    }

    // Calendar lookups that finish after the deadline still write fare-lookup
    // cache; copy confirmed hits into the shared weekend cache too.
    Promise.allSettled(jobs).then(() => {
      if (!rememberSharedFare || !depart_date || !return_date) return;
      for (const destination of dests) {
        const fareKey = `${from}|${destination}|${depart_date}|${return_date}`;
        const hit = cache.get(fareKey);
        if (!hit || hit.kind !== 'hit' || !hit.body) continue;
        const month = depart_date.slice(0, 7);
        const row = hit.body.data && hit.body.data[destination] ? hit.body.data[destination][month] : null;
        if (!row || !(row.price > 0)) continue;
        rememberSharedFare(from, destination, depart_date, return_date, {
          price: row.price,
          depart_date: row.depart_date,
          return_date: row.return_date,
          book_url: row.book_url || null,
          source: hit.body.source || 'calendar',
          fetched_at: row.fetched_at || hit.body.fetched_at || null,
        }, { fresh: false });
      }
    }).catch(() => {});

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
