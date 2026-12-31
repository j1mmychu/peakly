import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  lookupWindowFares, rememberFare, cacheSnapshot, getCachedWindowMiss,
  _resetCacheForTests, _setFetchedAtForTest, BATCH_SIZE,
} from './weekend-fares.js';
import { createFareWarmer } from './fare-warm.js';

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
  });
  const refreshed = cacheSnapshot('JFK', start, end).results.DEN.fetched_at;
  assert.ok(Date.parse(refreshed) > Date.parse(aged));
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
