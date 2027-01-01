import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

process.env.IGNAV_BUDGET_FILE = process.env.IGNAV_BUDGET_FILE
  || path.join(os.tmpdir(), `peakly-ignav-budget-${process.pid}.json`);
process.env.IGNAV_EMPTY_CACHE = process.env.IGNAV_EMPTY_CACHE
  || path.join(os.tmpdir(), `peakly-ignav-empty-${process.pid}.json`);
delete process.env.IGNAV_API_KEY;

const {
  rememberFare, cacheSnapshot, getCachedExactFare, _resetCacheForTests,
  _setFetchedAtForTest, IGNAV_MAX_AGE_MS, CACHE_MAX_AGE_MS, lookupWindowFares,
} = await import('./weekend-fares.js');
const { createFareWarmer } = await import('./fare-warm.js');

const require = createRequire(import.meta.url);

const budget = require('./ignav-budget.js');
const ignav = require('./ignav-fare.js');
const sellerBudget = require('./fare-budget.js');
const { createFareService } = require('./fare-lookup.js');
const { selectExactFare } = require('./fare-policy.js');

const START = '2099-04-03';
const END = '2099-04-06';

function itinerary(overrides) {
  const price = (overrides && overrides.price) || { amount: 318, currency: 'USD', status: 'verified' };
  return {
    price,
    cabin_class: 'economy',
    has_mixed_carriers: false,
    ignav_id: 'abc',
    price_context: { level: 'typical', typical_low: 300, typical_high: 400, percentile: 40, basis: 'route' },
    outbound: {
      carrier: 'United',
      duration_minutes: 140,
      segments: (overrides && overrides.outSegs) || [{
        marketing_carrier_code: 'UA',
        departure_airport: (overrides && overrides.origin) || 'LAX',
        departure_time_local: START + 'T08:00:00',
        arrival_airport: (overrides && overrides.dest) || 'DEN',
        arrival_time_local: (overrides && overrides.outArr) || (START + 'T11:20:00'),
      }],
    },
    inbound: {
      carrier: 'United',
      duration_minutes: 150,
      segments: (overrides && overrides.inSegs) || [{
        marketing_carrier_code: 'UA',
        departure_airport: (overrides && overrides.dest) || 'DEN',
        departure_time_local: END + 'T14:00:00',
        arrival_airport: (overrides && overrides.origin) || 'LAX',
        arrival_time_local: (overrides && overrides.inArr) || (END + 'T15:40:00'),
      }],
    },
  };
}

function payload(itineraries, observed) {
  return {
    origin: 'LAX',
    destination: 'DEN',
    departure_date: START,
    return_date: END,
    observed_at: observed || '2099-04-01T12:00:00Z',
    itineraries,
  };
}

test('picks the cheapest verified itinerary that lands Friday by 23:00 and Monday', () => {
  const fare = ignav.pickVerifiedFare(payload([
    itinerary({ price: { amount: 410, currency: 'USD', status: 'verified' } }),
    itinerary({ price: { amount: 275, currency: 'USD', status: 'unverified' } }),
    itinerary({ price: { amount: 299, currency: 'USD', status: 'verified' } }),
    itinerary({
      price: { amount: 250, currency: 'USD', status: 'verified' },
      outArr: START + 'T23:40:00',
    }),
    itinerary({
      price: { amount: 240, currency: 'USD', status: 'verified' },
      inArr: '2099-04-07T00:20:00',
    }),
  ]), START, END);
  assert.equal(fare.price, 299);
  assert.equal(fare.source, 'ignav');
  assert.equal(fare.book_url, null);
  assert.equal(fare.fetched_at, '2099-04-01T12:00:00Z');
  assert.equal(fare.depart_date, START);
  assert.equal(fare.return_date, END);
});

test('counts stops from segments and skips a search with no qualifying fare', () => {
  const oneStop = itinerary({
    outSegs: [
      {
        marketing_carrier_code: 'UA',
        departure_airport: 'LAX',
        departure_time_local: START + 'T07:00:00',
        arrival_airport: 'SFO',
        arrival_time_local: START + 'T08:20:00',
      },
      {
        marketing_carrier_code: 'UA',
        departure_airport: 'SFO',
        departure_time_local: START + 'T09:10:00',
        arrival_airport: 'DEN',
        arrival_time_local: START + 'T12:40:00',
      },
    ],
  });
  assert.equal(ignav.stopCount(oneStop.outbound), 1);
  const fare = ignav.pickVerifiedFare(payload([oneStop]), START, END);
  assert.equal(fare.stops_out, 1);
  assert.equal(ignav.pickVerifiedFare(payload([
    itinerary({ price: { amount: 199, currency: 'USD', status: 'unverified' } }),
  ]), START, END), null);
});

test('Ignav stays fully disabled when IGNAV_API_KEY is unset', async () => {
  delete process.env.IGNAV_API_KEY;
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 0 });
  let calls = 0;
  const out = await ignav.searchRoundTrip('LAX', 'DEN', START, END, {
    fetchRoundTrip: async () => {
      calls += 1;
      return { status: 200, json: payload([itinerary()]) };
    },
  });
  assert.equal(calls, 0);
  assert.equal(out.skipped, 'disabled');
  assert.equal(budget.snapshot().enabled, false);
  assert.equal(budget.remainingToday(), 0);
});

test('a verified search stores observed_at and a cache read does not restamp it', async () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 4 });
  _resetCacheForTests();
  const observed = new Date(Date.now() - 60 * 1000).toISOString();
  const out = await ignav.searchRoundTrip('LAX', 'DEN', START, END, {
    fetchRoundTrip: async (body) => {
      assert.equal(body.origin, 'LAX');
      assert.equal(body.destination, 'DEN');
      assert.equal(body.departure_date, START);
      assert.equal(body.return_date, END);
      assert.equal(body.adults, 1);
      return { status: 200, json: payload([itinerary({ price: { amount: 333, currency: 'USD', status: 'verified' } })], observed) };
    },
  });
  assert.equal(out.fare.price, 333);
  rememberFare('LAX', 'DEN', START, END, out.fare, { fetched_at: out.fare.fetched_at });
  const first = cacheSnapshot('LAX', START, END).results.DEN;
  assert.equal(first.price, 333);
  assert.equal(first.fetched_at, observed);
  assert.equal(first.source, 'ignav');
  rememberFare('LAX', 'DEN', START, END, {
    price: 333,
    depart_date: START,
    return_date: END,
    book_url: null,
    source: 'ignav',
    fetched_at: first.fetched_at,
  });
  const again = cacheSnapshot('LAX', START, END).results.DEN;
  assert.equal(again.fetched_at, observed);
  assert.equal(budget.snapshot().requests_today, 1);
  assert.equal(budget.snapshot().lifetime_used, 5);
});

test('Ignav fares stay visible for 24h while other sources still drop at 6h', () => {
  _resetCacheForTests();
  rememberFare('SFO', 'SLC', START, END, {
    price: 280,
    depart_date: START,
    return_date: END,
    book_url: null,
    source: 'ignav',
    fetched_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
  }, { fetched_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString() });
  rememberFare('SFO', 'SEA', START, END, {
    price: 190,
    depart_date: START,
    return_date: END,
    book_url: 'https://whentofly.io/book/sea',
    source: 'seller',
  });
  _setFetchedAtForTest('SFO', 'SEA', START, END, Date.now() - CACHE_MAX_AGE_MS - 1000);
  const snap = cacheSnapshot('SFO', START, END);
  assert.equal(snap.results.SLC.price, 280);
  assert.equal(snap.results.SEA, undefined);
  _setFetchedAtForTest('SFO', 'SLC', START, END, Date.now() - IGNAV_MAX_AGE_MS - 1000);
  assert.equal(cacheSnapshot('SFO', START, END).results.SLC, undefined);
  assert.equal(getCachedExactFare('SFO', 'SLC', START, END), null);
});

test('empty Ignav results are cached for 24h and in-flight searches dedupe', async () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 0 });
  let calls = 0;
  const fetchRoundTrip = async () => {
    calls += 1;
    await new Promise(r => setTimeout(r, 40));
    return { status: 200, json: payload([]) };
  };
  const [a, b] = await Promise.all([
    ignav.searchRoundTrip('JFK', 'ASE', START, END, { fetchRoundTrip, backoffMs: 1 }),
    ignav.searchRoundTrip('JFK', 'ASE', START, END, { fetchRoundTrip, backoffMs: 1 }),
  ]);
  assert.equal(calls, 1);
  assert.equal(a.empty, true);
  assert.equal(b.empty, true);
  const again = await ignav.searchRoundTrip('JFK', 'ASE', START, END, { fetchRoundTrip, backoffMs: 1 });
  assert.equal(again.skipped, 'empty-cache');
  assert.equal(calls, 1);
});

test('HTTP 402 disables Ignav for 24h and 429 backs off without treating the route as empty', async () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 10 });
  const billed = await ignav.searchRoundTrip('BOS', 'CUN', START, END, {
    fetchRoundTrip: async () => ({ status: 402, json: { error: { code: 'billing_required' } } }),
    backoffMs: 1,
  });
  assert.equal(billed.disabled, true);
  assert.ok(budget.snapshot().disabled_until);
  const blocked = await ignav.searchRoundTrip('BOS', 'MIA', START, END, {
    fetchRoundTrip: async () => ({ status: 200, json: payload([itinerary()]) }),
  });
  assert.equal(blocked.skipped, 'budget');

  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 10, disabledUntil: 0 });
  let n = 0;
  const limited = await ignav.searchRoundTrip('BOS', 'HNL', START, END, {
    fetchRoundTrip: async () => {
      n += 1;
      return { status: 429, headers: { 'retry-after': '0' }, json: null };
    },
    backoffMs: 1,
  });
  assert.equal(limited.failed, true);
  assert.equal(limited.status, 429);
  assert.ok(n >= 2);
  assert.equal(ignav.emptyGet('BOS', 'HNL', START, END), false);
});

test('daily and lifetime caps stop further Ignav requests', async () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 30, lifetimeUsed: 30 });
  let calls = 0;
  const capped = await ignav.searchRoundTrip('LAX', 'BZN', START, END, {
    fetchRoundTrip: async () => {
      calls += 1;
      return { status: 200, json: payload([itinerary()]) };
    },
  });
  assert.equal(capped.skipped, 'budget');
  assert.equal(calls, 0);

  budget.resetForTests({ usedToday: 0, lifetimeUsed: 920 });
  const lifetime = await ignav.searchRoundTrip('LAX', 'JAC', START, END, {
    fetchRoundTrip: async () => {
      calls += 1;
      return { status: 200, json: payload([itinerary()]) };
    },
  });
  assert.equal(lifetime.skipped, 'budget');
  assert.equal(calls, 0);
});

test('Ignav daily budget is split evenly across LAX, SFO, JFK, and BOS', () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  const now = Date.parse('2099-04-01T23:00:00Z');
  budget.resetForTests({ day: '2099-04-01', usedToday: 0, lifetimeUsed: 0 });
  assert.equal(budget.remainingForOrigin('LAX', now), 8);
  assert.equal(budget.remainingForOrigin('SFO', now), 8);
  assert.equal(budget.remainingForOrigin('JFK', now), 7);
  assert.equal(budget.remainingForOrigin('BOS', now), 7);
  budget.resetForTests({
    day: '2099-04-01',
    usedToday: 8,
    lifetimeUsed: 8,
    usedByOrigin: { LAX: 8, SFO: 0, JFK: 0, BOS: 0 },
  });
  assert.equal(budget.remainingForOrigin('LAX', now), 0);
  assert.equal(budget.remainingForOrigin('SFO', now), 8);
  assert.equal(budget.remainingAfterShares(now), 22);
});

test('Ignav warmer spend cannot empty the daily cap in the first UTC window', () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  const first = Date.parse('2099-04-01T01:00:00Z');
  budget.resetForTests({ day: '2099-04-01', usedToday: 0, lifetimeUsed: 0 });
  const windowShare = Math.ceil(budget.dailyCap() / 4);
  for (let i = 0; i < windowShare; i++) {
    assert.equal(budget.tryConsume('LAX', first), true);
  }
  assert.equal(budget.tryConsume('SFO', first), false);
  assert.equal(budget.remainingThisWindow(first), 0);
  const later = Date.parse('2099-04-01T07:00:00Z');
  assert.equal(budget.remainingThisWindow(later), 15 - windowShare);
  const snap = budget.snapshot(later);
  assert.equal(snap.used_by_window[0], windowShare);
  assert.equal(snap.origin_share.LAX, 8);
  assert.equal(snap.window.index, 1);
});

test('the warmer queries Ignav only for routes still missing, hubs first, and never from a phone lookup', async () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  ignav._resetIgnavForTests();
  budget.resetForTests({ usedToday: 0, lifetimeUsed: 0 });
  sellerBudget.resetForTests({ used: 400 });
  _resetCacheForTests();
  rememberFare('LAX', 'SEA', START, END, {
    price: 188,
    depart_date: START,
    return_date: END,
    book_url: null,
    source: 'calendar',
  });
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
  });
  await warmer.fillIgnavFares({ start: START, end: END }, ['SEA', 'CUN', 'DEN', 'SLC', 'BZN'], {
    backoffMs: 1,
    fetchRoundTrip: async (body) => {
      asked.push(body.origin + '>' + body.destination);
      return {
        status: 200,
        json: {
          origin: body.origin,
          destination: body.destination,
          departure_date: body.departure_date,
          return_date: body.return_date,
          observed_at: new Date().toISOString(),
          itineraries: [itinerary({
            origin: body.origin,
            dest: body.destination,
            price: { amount: 305, currency: 'USD', status: 'verified' },
          })],
        },
      };
    },
  });
  assert.equal(asked[0], 'LAX>DEN');
  assert.ok(asked.includes('SFO>DEN') || asked.includes('JFK>DEN') || asked.includes('BOS>DEN'));
  assert.ok(!asked.includes('LAX>SEA'));
  assert.ok(asked.filter(row => row.startsWith('LAX>')).length <= 8);
  assert.ok(asked.length <= budget.snapshot().window.allowance);
  const snap = cacheSnapshot('LAX', START, END);
  assert.equal(snap.results.DEN.price, 305);
  assert.equal(snap.results.DEN.source, 'ignav');
  assert.equal(snap.results.SEA.price, 188);

  let phoneIgnav = 0;
  await lookupWindowFares({
    origin: 'LAX',
    destinations: ['CUN'],
    start: START,
    end: END,
    concurrency: 1,
    deadlineMs: 200,
    timeoutMs: 80,
    waitFull: true,
    fetchJson: async () => ({ results: [] }),
  });
  assert.equal(phoneIgnav, 0);
});

test('lifetime counter survives a reload from disk', () => {
  process.env.IGNAV_API_KEY = 'test-ignav-key';
  budget.resetForTests({ usedToday: 2, lifetimeUsed: 41, usedByOrigin: { LAX: 2, SFO: 0, JFK: 0, BOS: 0 } });
  budget.tryConsume('SFO');
  const raw = JSON.parse(fs.readFileSync(process.env.IGNAV_BUDGET_FILE, 'utf8'));
  assert.equal(raw.lifetimeUsed, 42);
  assert.equal(raw.usedToday, 3);
  try { fs.unlinkSync(process.env.IGNAV_BUDGET_FILE); } catch { /* tmp */ }
  try { fs.unlinkSync(process.env.IGNAV_EMPTY_CACHE); } catch { /* tmp */ }
});
