'use strict';

// Travelpayouts calendar and month-matrix are each capped at 300 requests
// per minute. Bursting that quota in a few seconds blocks the method until
// the window resets. Stay well under, space the calls, retry 429s.

const WINDOW_MS = 60 * 1000;
const DEFAULT_PER_MINUTE = 180;
const DEFAULT_GAP_MS = 280;
const DEFAULT_CONCURRENT = 2;
const DEFAULT_RETRIES = 3;

function methodKey(url) {
  const raw = String(url || '');
  if (raw.includes('/v1/prices/calendar')) return 'calendar';
  if (raw.includes('/v2/prices/month-matrix')) return 'month-matrix';
  return 'other';
}

function headerValue(headers, name) {
  if (!headers) return null;
  const want = String(name).toLowerCase();
  if (typeof headers.get === 'function') {
    const got = headers.get(name) || headers.get(want);
    return got == null ? null : String(got);
  }
  for (const [key, value] of Object.entries(headers)) {
    if (String(key).toLowerCase() === want) return value == null ? null : String(value);
  }
  return null;
}

function retryWaitMs(headers, attempt, fallbackMs) {
  const reset = Number(headerValue(headers, 'x-rate-limit-reset'));
  if (Number.isFinite(reset) && reset > 0) return Math.min(60_000, Math.ceil(reset * 1000));
  const retryAfter = Number(headerValue(headers, 'retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(60_000, Math.ceil(retryAfter * 1000));
  const base = fallbackMs == null ? 1000 : fallbackMs;
  return Math.min(16_000, base * (2 ** attempt));
}

function createTravelpayoutsClient(opts) {
  const fetchJson = opts && opts.fetchJson;
  if (typeof fetchJson !== 'function') throw new Error('fetchJson is required');
  const perMinute = (opts && opts.perMinute) || DEFAULT_PER_MINUTE;
  const gapMs = (opts && opts.gapMs) != null ? opts.gapMs : DEFAULT_GAP_MS;
  const maxConcurrent = (opts && opts.maxConcurrent) || DEFAULT_CONCURRENT;
  const maxRetries = (opts && opts.maxRetries) != null ? opts.maxRetries : DEFAULT_RETRIES;
  const now = (opts && opts.now) || Date.now;
  const sleep = (opts && opts.sleep) || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const log = (opts && opts.log) || console.log;

  const buckets = new Map();

  function bucket(method) {
    let state = buckets.get(method);
    if (!state) {
      state = { times: [], inflight: 0, lastAt: 0, queue: [] };
      buckets.set(method, state);
    }
    return state;
  }

  function prune(state, t) {
    state.times = state.times.filter(at => t - at < WINDOW_MS);
  }

  function pump(method) {
    const state = bucket(method);
    if (!state.queue.length) return;
    const t = now();
    prune(state, t);
    if (state.inflight >= maxConcurrent) return;
    if (state.times.length >= perMinute) {
      const wait = Math.max(20, WINDOW_MS - (t - state.times[0]) + 5);
      setTimeout(() => pump(method), wait);
      return;
    }
    const since = t - state.lastAt;
    if (state.lastAt && since < gapMs) {
      setTimeout(() => pump(method), gapMs - since);
      return;
    }
    const next = state.queue.shift();
    state.inflight += 1;
    state.lastAt = t;
    state.times.push(t);
    next();
  }

  function acquire(method) {
    return new Promise(resolve => {
      bucket(method).queue.push(resolve);
      pump(method);
    });
  }

  function release(method) {
    const state = bucket(method);
    state.inflight = Math.max(0, state.inflight - 1);
    pump(method);
  }

  async function request(url, timeoutMs) {
    const method = methodKey(url);
    await acquire(method);
    try {
      let last = null;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        last = await fetchJson(url, timeoutMs);
        const status = last && last.status;
        if (status !== 429) return last;
        const wait = retryWaitMs(last && last.headers, attempt);
        log(`[travelpayouts] 429 method=${method} attempt=${attempt + 1}/${maxRetries + 1} waitMs=${wait}`);
        if (attempt === maxRetries) {
          const err = new Error('upstream 429');
          err.status = 429;
          err.headers = last && last.headers;
          throw err;
        }
        await sleep(wait);
      }
      return last;
    } finally {
      release(method);
    }
  }

  return { request, methodKey };
}

module.exports = {
  createTravelpayoutsClient,
  methodKey,
  retryWaitMs,
  DEFAULT_PER_MINUTE,
  WINDOW_MS,
};
