import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  lookupWindowFares, rememberFare, cacheSnapshot, getCachedWindowMiss,
  _resetCacheForTests, _setFetchedAtForTest, BATCH_SIZE,
} from './weekend-fares.js';
import { createFareWarmer, fareWindows } from './fare-warm.js';

const require = createRequire(import.meta.url);
const budget = require('./fare-budget.js');
const { createFareService } = require('./fare-lookup.js');
const { selectExactFare } = require('./fare-policy.js');
const { fetchExactSellerBatch, _resetSellerForTests } = require('./seller-fare.js');

const ORIGINS = ['LAX', 'SFO', 'JFK', 'BOS'];
const DESTS = [
  'DEN', 'SLC', 'BZN', 'JAC', 'ASE', 'EGE', 'RNO', 'SEA',
  'CUN', 'HNL', 'MIA', 'SAN', 'AUS', 'PDX', 'LAS', 'PHX',
  'BOS', 'MCO', 'FLL', 'TPA', 'SJU', 'SJD', 'PVR', 'OGG',
];

function sellerPayload(url, start, end) {
  const tos = String(new URL(url).searchParams.get('to') || '').split(',').filter(Boolean);
  return {
    results: tos.map(dest => ({
      destination_airport: dest,
      departure_date: start,
      return_date: end,
      outside_requested_window: false,
      price: { amount: 280 },
      book_url: 'https://whentofly.io/book/' + dest.toLowerCase(),
      price_provenance: { provider: 'tp_v3' },
    })),
  };
}

function emptyTpService(fetchJson) {
  return createFareService({
    selectExactFare,
    fetchCalendar: async () => [],
    fetchMatrix: async () => [],
    readSharedFare: (origin, dest, dep, ret) => require('./weekend-fares.js').getCachedExactFare(origin, dest, dep, ret),
    readSharedWindowFare: (origin, dest, dep, ret) => require('./weekend-fares.js').getCachedWindowFare(origin, dest, dep, ret),
    readSharedMiss: (origin, dest, dep, ret) => getCachedWindowMiss(origin, dest, dep, ret),
    rememberSharedFare: (origin, dest, dep, ret, fare) => rememberFare(origin, dest, dep, ret, fare),
    fetchFallbackBatch: ({ origin, destinations, depart_date, return_date, budgetCategory, endpoint }) =>
      fetchExactSellerBatch(origin, destinations, depart_date, return_date, {
        timeoutMs: 400,
        budgetCategory,
        endpoint,
        fetchJson,
      }),
    upstreamMs: 80,
    fallbackMs: 80,
    batchConcurrency: 12,
    batchDeadlineMs: 800,
  });
}

test('a simulated cold app open for 4 origins cannot drain the daily budget', async () => {
  budget.resetForTests({ used: 0 });
  _resetCacheForTests();
  _resetSellerForTests();
  const start = '2099-06-05';
  const end = '2099-06-08';
  const pairs = [[start, end], [start, '2099-06-07'], ['2099-06-06', end]];
  let sellerCalls = 0;
  const fetchJson = async (url) => {
    sellerCalls += 1;
    const q = new URL(url).searchParams;
    return sellerPayload(url, q.get('earliest'), q.get('latest'));
  };
  const svc = emptyTpService(fetchJson);
  const dests = DESTS.filter(d => d !== 'BOS');

  for (const origin of ORIGINS) {
    const originDests = dests.filter(d => d !== origin);
    const batchJobs = [];
    for (const [dep, ret] of pairs) {
      for (let i = 0; i < originDests.length; i += 12) {
        batchJobs.push(svc.lookupBatch({
          origin,
          destinations: originDests.slice(i, i + 12),
          depart_date: dep,
          return_date: ret,
          budgetCategory: 'phone',
          endpoint: '/api/flights/batch',
        }));
      }
    }
    await Promise.all([
      lookupWindowFares({
        origin,
        destinations: originDests,
        start,
        end,
        concurrency: 4,
        deadlineMs: 2000,
        timeoutMs: 800,
        waitFull: true,
        budgetCategory: 'phone',
        endpoint: '/api/weekend-fares',
        fetchJson,
      }),
      ...batchJobs,
    ]);
  }

  const used = budget.snapshot().used;
  const maxBatched = ORIGINS.length * Math.ceil(dests.length / BATCH_SIZE) * 4;
  assert.ok(used < 400, `cold open used ${used} checks`);
  assert.ok(used <= maxBatched, `cold open used ${used} checks, batched ceiling ${maxBatched}`);
  assert.ok(sellerCalls <= maxBatched, `seller HTTP calls ${sellerCalls} exceeded batched ceiling`);
  assert.ok(budget.remaining() > 200, `remaining ${budget.remaining()} is too low after 4 cold opens`);
  const snap = cacheSnapshot('LAX', start, end);
  assert.ok(snap.cached > 0, 'weekend cache should hold fares after the cold open');
});

test('warm falls back to Travelpayouts when the whentofly budget is 0', async () => {
  budget.resetForTests({ used: 400 });
  _resetCacheForTests();
  const start = '2099-07-03';
  const end = '2099-07-06';
  let sellerCalls = 0;
  const fareService = createFareService({
    selectExactFare,
    fetchCalendar: async (origin, destination) => [{
      price: 412,
      depart_date: start,
      return_date: end,
      source: 'calendar',
      found_at: null,
    }],
    fetchMatrix: async () => [],
    upstreamMs: 80,
    batchDeadlineMs: 400,
  });
  const warmer = createFareWarmer({
    fareService,
    catalogPath: new URL('../app.jsx', import.meta.url).pathname,
  });
  const before = budget.snapshot().used;
  await warmer.warm('LAX', ['DEN', 'SLC', 'SEA'], { start, end }, {
    category: 'current',
    refreshOnly: false,
    fetchJson: async () => {
      sellerCalls += 1;
      return { results: [] };
    },
  });
  const snap = cacheSnapshot('LAX', start, end);
  assert.equal(snap.results.DEN.price, 412);
  assert.equal(snap.results.SLC.price, 412);
  assert.equal(snap.results.SEA.depart_date, start);
  assert.equal(snap.results.DEN.return_date, end);
  assert.equal(sellerCalls, 0);
  assert.equal(budget.snapshot().used, before);
});

test('a confirmed re-fetch refreshes the fare timestamp even when the price is unchanged', () => {
  _resetCacheForTests();
  const start = '2099-08-07';
  const end = '2099-08-10';
  rememberFare('JFK', 'DEN', start, end, {
    price: 473,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/den',
    source: 'seller',
  });
  const first = cacheSnapshot('JFK', start, end).results.DEN.fetched_at;
  _setFetchedAtForTest('JFK', 'DEN', start, end, Date.now() - 5 * 60 * 60 * 1000);
  const aged = cacheSnapshot('JFK', start, end).results.DEN.fetched_at;
  assert.notEqual(aged, first);
  rememberFare('JFK', 'DEN', start, end, {
    price: 473,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/den',
    source: 'seller',
  }, { fresh: true });
  const refreshed = cacheSnapshot('JFK', start, end).results.DEN.fetched_at;
  assert.ok(Date.parse(refreshed) > Date.parse(aged));
});

test('reading a cached fare does not bump fetched_at', () => {
  _resetCacheForTests();
  const start = '2099-08-14';
  const end = '2099-08-17';
  rememberFare('LAX', 'ORD', start, end, {
    price: 282,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/ord',
    source: 'calendar',
  });
  const original = Date.now() - 4 * 60 * 60 * 1000;
  _setFetchedAtForTest('LAX', 'ORD', start, end, original);
  const before = cacheSnapshot('LAX', start, end).results.ORD.fetched_at;
  rememberFare('LAX', 'ORD', start, end, {
    price: 282,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/ord',
    source: 'calendar',
    fetched_at: before,
  });
  const after = cacheSnapshot('LAX', start, end).results.ORD.fetched_at;
  assert.equal(after, before);
  assert.equal(Date.parse(after), original);
});

test('budget exhaustion is not stored as a confirmed miss', async () => {
  budget.resetForTests({ used: 400 });
  _resetCacheForTests();
  const start = '2099-09-04';
  const end = '2099-09-07';
  let calls = 0;
  await lookupWindowFares({
    origin: 'SFO',
    destinations: ['ASE'],
    start,
    end,
    concurrency: 1,
    deadlineMs: 400,
    timeoutMs: 200,
    waitFull: true,
    fetchJson: async () => {
      calls += 1;
      return { results: [] };
    },
  });
  assert.equal(calls, 0);
  assert.equal(getCachedWindowMiss('SFO', 'ASE', start, end), false);
});

test('warm does not negative-cache routes skipped because the seller budget is gone', async () => {
  budget.resetForTests({ used: 400 });
  _resetCacheForTests();
  const start = '2099-09-11';
  const end = '2099-09-14';
  let sellerCalls = 0;
  const fareService = createFareService({
    selectExactFare,
    fetchCalendar: async () => [],
    fetchMatrix: async () => [],
    upstreamMs: 80,
    batchDeadlineMs: 400,
  });
  const warmer = createFareWarmer({
    fareService,
    catalogPath: new URL('../app.jsx', import.meta.url).pathname,
  });
  await warmer.warm('LAX', ['DEN', 'SLC', 'ORD'], { start, end }, {
    category: 'current',
    refreshOnly: false,
    fetchJson: async () => {
      sellerCalls += 1;
      return { results: [] };
    },
  });
  assert.equal(sellerCalls, 0);
  assert.equal(getCachedWindowMiss('LAX', 'DEN', start, end), false);
  assert.equal(getCachedWindowMiss('LAX', 'SLC', start, end), false);
  assert.equal(getCachedWindowMiss('LAX', 'ORD', start, end), false);
});

test('next weekend is filled by Travelpayouts when the seller budget is 0', async () => {
  budget.resetForTests({ used: 400 });
  _resetCacheForTests();
  const fareService = createFareService({
    selectExactFare,
    fetchCalendar: async () => ([
      { price: 301, depart_date: '2099-11-06', return_date: '2099-11-09', source: 'calendar', found_at: null },
      { price: 355, depart_date: '2099-11-13', return_date: '2099-11-16', source: 'calendar', found_at: null },
    ]),
    fetchMatrix: async () => [],
    upstreamMs: 80,
    batchDeadlineMs: 400,
  });
  const warmer = createFareWarmer({
    fareService,
    catalogPath: new URL('../app.jsx', import.meta.url).pathname,
    now: () => new Date('2099-11-05T18:00:00Z'),
  });
  await warmer.runWarm('test');
  const health = warmer.health();
  assert.equal(health.next_window.start, '2099-11-13');
  assert.equal(health.next_window.end, '2099-11-16');
  const next = cacheSnapshot('LAX', health.next_window.start, health.next_window.end);
  assert.equal(next.results.DEN.price, 355);
  assert.equal(next.results.DEN.depart_date, '2099-11-13');
  assert.equal(budget.snapshot().used, 400);
});

test('a warm pass gives BOS next-weekend seller checks instead of spending the cap on earlier origins', async () => {
  budget.resetForTests({ used: 0 });
  _resetCacheForTests();
  const asked = [];
  const fareService = createFareService({
    selectExactFare,
    fetchCalendar: async () => [],
    fetchMatrix: async () => [],
    upstreamMs: 40,
    batchDeadlineMs: 200,
  });
  const warmer = createFareWarmer({
    fareService,
    catalogPath: new URL('../app.jsx', import.meta.url).pathname,
    now: () => new Date('2099-11-05T18:00:00Z'),
    fetchJson: async (url) => {
      const q = new URL(url).searchParams;
      asked.push({
        origin: q.get('from'),
        start: q.get('earliest'),
        dests: String(q.get('to') || ''),
      });
      return sellerPayload(url, q.get('earliest'), q.get('latest'));
    },
  });
  await warmer.runWarm('test');
  const health = warmer.health();
  const nextAsked = asked.filter(row => row.start === health.next_window.start);
  const nextOrigins = new Set(nextAsked.map(row => row.origin));
  assert.ok(nextOrigins.has('BOS'), `BOS missing from next-weekend warm: ${[...nextOrigins]}`);
  assert.ok(nextOrigins.has('LAX'));
  assert.ok(nextOrigins.has('SFO'));
  assert.ok(nextOrigins.has('JFK'));
  const snap = budget.snapshot();
  assert.ok((snap.used_by_origin.next.BOS || 0) > 0);
  assert.ok(snap.used_by.current <= snap.window.current.allowance);
  assert.ok(snap.used_by.next <= snap.window.next.allowance);
});

test('after 7 PM ET on New Year Eve the priced weekend is still Jan 1-4', () => {
  const windows = fareWindows(new Date('2027-01-01T00:30:00Z'));
  assert.equal(windows.current.start, '2027-01-01');
  assert.equal(windows.current.end, '2027-01-04');
  assert.equal(windows.next.start, '2027-01-08');
  assert.equal(windows.next.end, '2027-01-11');
});

test('Friday night Pacific still warms this weekend before the next one', () => {
  const windows = fareWindows(new Date('2027-01-02T06:00:00Z'));
  assert.equal(windows.current.start, '2027-01-01');
  assert.equal(windows.next.start, '2027-01-08');
});

test('a recent confirmed miss is still eligible for Travelpayouts refresh', () => {
  _resetCacheForTests();
  const start = '2099-12-11';
  const end = '2099-12-14';
  const { markMisses, routesNeedingRefresh } = require('./weekend-fares.js');
  markMisses('LAX', ['ORD'], start, end);
  assert.equal(getCachedWindowMiss('LAX', 'ORD', start, end), true);
  assert.deepEqual(routesNeedingRefresh('LAX', ['ORD'], start, end), ['ORD']);
});

test('a scheduled refresh re-queries Travelpayouts instead of rewriting the cache', async () => {
  _resetCacheForTests();
  const start = '2099-12-04';
  const end = '2099-12-07';
  rememberFare('LAX', 'DEN', start, end, {
    price: 282,
    depart_date: start,
    return_date: end,
    book_url: null,
    source: 'calendar',
  });
  const original = Date.now() - 5 * 60 * 60 * 1000;
  _setFetchedAtForTest('LAX', 'DEN', start, end, original);
  let calendarCalls = 0;
  const fareService = createFareService({
    selectExactFare,
    fetchCalendar: async () => {
      calendarCalls += 1;
      return [{
        price: 282,
        depart_date: start,
        return_date: end,
        source: 'calendar',
        found_at: null,
      }];
    },
    fetchMatrix: async () => [],
    readSharedFare: (origin, dest, dep, ret) => require('./weekend-fares.js').getCachedExactFare(origin, dest, dep, ret),
    rememberSharedFare: (origin, dest, dep, ret, fare, opts) => rememberFare(origin, dest, dep, ret, fare, opts),
    upstreamMs: 80,
    batchDeadlineMs: 400,
  });
  const warmer = createFareWarmer({
    fareService,
    catalogPath: new URL('../app.jsx', import.meta.url).pathname,
  });
  await warmer.fillCalendarFares('LAX', ['DEN'], { start, end });
  assert.ok(calendarCalls > 0, 'refresh must fetch Travelpayouts');
  const after = cacheSnapshot('LAX', start, end).results.DEN.fetched_at;
  assert.ok(Date.parse(after) > original);
});

test('late batch results still land in the shared weekend cache', async () => {
  budget.resetForTests({ used: 0 });
  _resetCacheForTests();
  const start = '2099-10-02';
  const end = '2099-10-05';
  const pending = lookupWindowFares({
    origin: 'BOS',
    destinations: ['DEN', 'SLC'],
    start,
    end,
    concurrency: 1,
    deadlineMs: 40,
    timeoutMs: 400,
    waitFull: false,
    fetchJson: async (url) => {
      await new Promise(r => setTimeout(r, 120));
      return sellerPayload(url, start, end);
    },
  });
  const early = await pending;
  assert.equal(early.DEN, undefined);
  await new Promise(r => setTimeout(r, 200));
  const snap = cacheSnapshot('BOS', start, end);
  assert.equal(snap.results.DEN.price, 280);
  assert.equal(snap.results.SLC.price, 280);
});
