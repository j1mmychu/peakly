import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  pickInWindow, venueAirports, cacheSnapshot, lookupWindowFares, rememberFare, markMisses, windowPairs,
  searchUrl, prioritizeAirports, orderedWarmRoutes, BATCH_SIZE, getCachedExactFare, CACHE_MAX_AGE_MS, _setFetchedAtForTest, _resetCacheForTests,
} from './weekend-fares.js';

const require = createRequire(import.meta.url);
const budget = require('./fare-budget.js');
budget.resetForTests({ used: 0 });

const start = '2026-12-18';
const end = '2026-12-21';

test('keeps a Friday–Monday seller fare and drops a later weekend', () => {
  const fare = pickInWindow([
    {
      destination_airport: 'BZN',
      departure_date: '2026-12-18',
      return_date: '2026-12-21',
      outside_requested_window: false,
      price: { amount: 650 },
      book_url: 'https://whentofly.io/book/bzn',
    },
    {
      destination_airport: 'BZN',
      departure_date: '2026-12-24',
      return_date: '2026-12-27',
      outside_requested_window: true,
      price: { amount: 200 },
      book_url: 'https://whentofly.io/book/later',
    },
  ], 'BZN', start, end);
  assert.equal(fare.price, 650);
  assert.equal(fare.depart_date, '2026-12-18');
  assert.equal(fare.return_date, '2026-12-21');
  assert.equal(fare.book_url, 'https://whentofly.io/book/bzn');
});

test('prefers the exact window over a cheaper shorter trip', () => {
  const fare = pickInWindow([
    {
      destination_airport: 'DEN',
      departure_date: '2026-12-18',
      return_date: '2026-12-20',
      price: { amount: 257 },
      book_url: 'https://whentofly.io/book/sun',
    },
    {
      destination_airport: 'DEN',
      departure_date: '2026-12-18',
      return_date: '2026-12-21',
      price: { amount: 321 },
      book_url: 'https://whentofly.io/book/mon',
    },
  ], 'DEN', start, end);
  assert.equal(fare.price, 321);
  assert.equal(fare.return_date, '2026-12-21');
});

test('warm airports are the catalog codes, not the coord files', () => {
  const src = fs.readFileSync(new URL('../app.jsx', import.meta.url), 'utf8');
  const got = venueAirports(src);
  assert.ok(got.skiing.includes('DEN'));
  assert.ok(got.skiing.includes('SLC'));
  assert.ok(got.skiing.includes('BZN'));
  assert.ok(got.beach.includes('CUN'));
  assert.ok(got.skiing.length >= 40);
  assert.ok(got.beach.length >= 80);
});

test('whentofly search URLs batch destinations and keep the Peakly channel', () => {
  const url = searchUrl('JFK', ['SLC', 'DEN', 'EGE', 'JAC', 'BZN', 'RNO', 'YYC', 'GVA'], '2027-01-15', '2027-01-18', false);
  const q = new URL(url).searchParams;
  assert.equal(q.get('to'), 'SLC,DEN,EGE,JAC,BZN,RNO,YYC,GVA');
  assert.equal(q.get('ch'), 'out-peakly');
  assert.equal(q.get('outbound_arrive_by'), '23:00');
  assert.equal(q.get('from'), 'JFK');
  assert.equal(BATCH_SIZE, 8);
});

test('an outbound that lands after midnight is dropped', () => {
  const fare = pickInWindow([{
    destination_airport: 'JAC',
    departure_date: start,
    return_date: end,
    outbound_departure_local: start + 'T18:33:00-05:00',
    outbound_arrival_local: '2026-12-19T01:58:00-07:00',
    price: { amount: 640 },
    book_url: 'https://whentofly.io/book/jac',
  }], 'JAC', start, end);
  assert.equal(fare, null);
});

test('December warm order prices ski hubs before beach airports', () => {
  const ordered = prioritizeAirports(['JAC', 'ASE', 'DEN', 'SLC'], ['CUN', 'HNL'], new Date('2026-12-30T00:00:00Z'));
  assert.deepEqual(ordered.slice(0, 2), ['DEN', 'SLC']);
  assert.ok(ordered.indexOf('JAC') < ordered.indexOf('CUN'));
});

test('warm routes fill missing airports before soonest-to-expire fares', () => {
  _resetCacheForTests();
  rememberFare('LAX', 'SEA', start, end, {
    price: 188,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/sea',
    source: 'seller',
  });
  rememberFare('LAX', 'CUN', start, end, {
    price: 240,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/cun',
    source: 'seller',
  });
  _setFetchedAtForTest('LAX', 'SEA', start, end, Date.now() - 5 * 60 * 60 * 1000);
  _setFetchedAtForTest('LAX', 'CUN', start, end, Date.now() - 4.6 * 60 * 60 * 1000);
  const ordered = orderedWarmRoutes('LAX', ['DEN', 'SLC', 'SEA', 'CUN'], start, end);
  assert.deepEqual(ordered.slice(0, 2), ['DEN', 'SLC']);
  assert.deepEqual(ordered.slice(2), ['SEA', 'CUN']);
  _resetCacheForTests();
});

test('snapshot of an empty cache is instant and empty', () => {
  const snap = cacheSnapshot('LAX', '2026-12-18', '2026-12-21');
  assert.equal(snap.cached, 0);
  assert.deepEqual(snap.results, {});
});

test('the compact whentofly row shape still yields a bookable fare', () => {
  const fare = pickInWindow([{
    destination: 'DEN',
    depart_date: start,
    return_date: end,
    price: 267,
    book_url: 'https://whentofly.io/book/den',
  }], 'DEN', start, end);
  assert.equal(fare.price, 267);
  assert.equal(fare.depart_date, start);
});

test('a fare with no booking link is not shown', () => {
  assert.equal(pickInWindow([{
    destination_airport: 'SLC',
    departure_date: '2026-12-18',
    return_date: '2026-12-21',
    price: { amount: 400 },
  }], 'SLC', start, end), null);
});

test('Friday–Monday window pairs prefer the exact endpoints', () => {
  const pairs = windowPairs('2027-01-01', '2027-01-04');
  assert.deepEqual(pairs[0], ['2027-01-01', '2027-01-04']);
  assert.ok(pairs.some(p => p[0] === '2027-01-01' && p[1] === '2027-01-03'));
  assert.ok(pairs.some(p => p[0] === '2027-01-02' && p[1] === '2027-01-04'));
});

function sellerRow(dest, price, dep, ret) {
  return {
    results: [{
      destination_airport: dest,
      departure_date: dep,
      return_date: ret,
      outside_requested_window: false,
      price: { amount: price },
      book_url: 'https://whentofly.io/book/' + dest.toLowerCase(),
      price_provenance: { provider: 'tp_v3' },
    }],
  };
}

function isoPlus(days) {
  return new Date(Date.UTC(2099, 0, 2 + days)).toISOString().slice(0, 10);
}

test('a warm pass keeps looking after the cache already has a fare', async () => {
  const stamp = Date.now() % 200;
  const start = isoPlus(stamp);
  const end = isoPlus(stamp + 3);
  const fullStart = isoPlus(stamp + 10);
  const fullEnd = isoPlus(stamp + 13);
  rememberFare('LAX', 'DEN', start, end, {
    price: 239,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/den',
    source: 'kiwi_mcp',
  });
  const dests = ['DEN', 'SLC', 'SEA', 'BOS', 'CUN', 'HNL', 'MIA', 'SAN', 'AUS', 'PDX'];
  const rowsFor = (url, price, dep, ret) => {
    const tos = String(new URL(url).searchParams.get('to') || '').split(',').filter(Boolean);
    return { results: tos.map(dest => sellerRow(dest, price, dep, ret).results[0]) };
  };
  const fetchJson = async (url) => {
    await new Promise(r => setTimeout(r, 900));
    return rowsFor(url, 300, start, end);
  };
  const capped = await lookupWindowFares({
    origin: 'LAX', destinations: dests, start, end,
    concurrency: 1, deadlineMs: 2000, timeoutMs: 1500, fetchJson,
  });
  const full = await lookupWindowFares({
    origin: 'LAX', destinations: dests, start: fullStart, end: fullEnd,
    concurrency: 2, deadlineMs: 2000, timeoutMs: 1000, waitFull: true,
    fetchJson: async (url) => {
      await new Promise(r => setTimeout(r, 220));
      return rowsFor(url, 310, fullStart, fullEnd);
    },
  });
  assert.ok(Object.keys(capped).length < dests.length, 'phone path should return cached prices before every miss finishes');
  assert.equal(Object.keys(full).length, dests.length);
  assert.equal(full.SLC.price, 310);
});

test('a live lookup asks for at most 8 destinations in one call', async () => {
  budget.resetForTests({ used: 0 });
  const stamp = 80 + (Date.now() % 40);
  const start = isoPlus(stamp);
  const end = isoPlus(stamp + 3);
  const dests = ['CUN', 'HNL', 'MIA', 'SAN', 'AUS', 'PDX', 'SEA', 'BOS', 'SFO'];
  const seen = [];
  await lookupWindowFares({
    origin: 'LAX', destinations: dests, start, end,
    concurrency: 2, deadlineMs: 2000, timeoutMs: 1000, waitFull: true,
    fetchJson: async (url) => {
      const tos = String(new URL(url).searchParams.get('to') || '').split(',');
      seen.push(tos);
      assert.ok(tos.length <= 8);
      assert.equal(new URL(url).searchParams.get('ch'), 'out-peakly');
      assert.equal(new URL(url).searchParams.get('outbound_arrive_by'), '23:00');
      return { results: tos.map(dest => sellerRow(dest, 280, start, end).results[0]) };
    },
  });
  assert.equal(seen.length, 2);
  assert.equal(seen.flat().sort().join(','), dests.slice().sort().join(','));
});

test('a confirmed warm miss does not start another seller search', async () => {
  const start = '2099-02-06';
  const end = '2099-02-09';
  markMisses('SFO', ['ASE'], start, end);
  let calls = 0;
  const results = await lookupWindowFares({
    origin: 'SFO', destinations: ['ASE'], start, end,
    concurrency: 1, deadlineMs: 500, timeoutMs: 400,
    fetchJson: async () => { calls += 1; return { results: [] }; },
  });
  assert.equal(calls, 0);
  assert.equal(results.ASE, undefined);
});

test('snapshot fares carry fetched_at and drop after the max age', () => {
  const start = '2099-03-06';
  const end = '2099-03-09';
  rememberFare('JFK', 'DEN', start, end, {
    price: 473,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/den',
    source: 'seller',
  });
  const fresh = cacheSnapshot('JFK', start, end);
  assert.equal(fresh.results.DEN.price, 473);
  assert.match(fresh.results.DEN.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(getCachedExactFare('JFK', 'DEN', start, end).price, 473);
  _setFetchedAtForTest('JFK', 'DEN', start, end, Date.now() - CACHE_MAX_AGE_MS - 1000);
  const expired = cacheSnapshot('JFK', start, end);
  assert.equal(expired.results.DEN, undefined);
  assert.equal(getCachedExactFare('JFK', 'DEN', start, end), null);
});

test('DEN and SLC hub fares carry fetched_at and obey the 6 hour max age', () => {
  const start = '2099-05-01';
  const end = '2099-05-04';
  rememberFare('LAX', 'DEN', start, end, {
    price: 267,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/den-hub',
    source: 'tp_v3',
  });
  rememberFare('LAX', 'SLC', start, end, {
    price: 241,
    depart_date: start,
    return_date: end,
    book_url: 'https://whentofly.io/book/slc-hub',
    source: 'tp_v3',
  });
  const fresh = cacheSnapshot('LAX', start, end);
  assert.equal(fresh.results.DEN.price, 267);
  assert.equal(fresh.results.SLC.price, 241);
  assert.match(fresh.results.DEN.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(fresh.results.SLC.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
  _setFetchedAtForTest('LAX', 'DEN', start, end, Date.now() - CACHE_MAX_AGE_MS - 1000);
  _setFetchedAtForTest('LAX', 'SLC', start, end, Date.now() - CACHE_MAX_AGE_MS - 1000);
  const expired = cacheSnapshot('LAX', start, end);
  assert.equal(expired.results.DEN, undefined);
  assert.equal(expired.results.SLC, undefined);
});

test('a warm pass retries a confirmed miss', async () => {
  budget.resetForTests({ used: 0 });
  const stamp = 120 + (Date.now() % 40);
  const start = isoPlus(stamp);
  const end = isoPlus(stamp + 3);
  markMisses('LAX', ['ASE'], start, end);
  let calls = 0;
  const results = await lookupWindowFares({
    origin: 'LAX', destinations: ['ASE'], start, end,
    concurrency: 1, deadlineMs: 500, timeoutMs: 400, ignoreMisses: true, waitFull: true,
    fetchJson: async () => {
      calls += 1;
      return sellerRow('ASE', 388, start, end);
    },
  });
  assert.equal(calls, 1);
  assert.equal(results.ASE.price, 388);
  assert.match(results.ASE.fetched_at, /^\d{4}-\d{2}-\d{2}T/);
});

test('calendar fares fill a seller miss without inventing a booking host', () => {
  const start = isoPlus(40 + (Date.now() % 50));
  const end = isoPlus(40 + (Date.now() % 50) + 3);
  const ok = rememberFare('BOS', 'SEA', start, end, {
    price: 412,
    depart_date: start,
    return_date: end,
    book_url: null,
    source: 'calendar',
  });
  assert.equal(ok, true);
  const snap = cacheSnapshot('BOS', start, end);
  assert.equal(snap.results.SEA.price, 412);
  assert.equal(snap.results.SEA.depart_date, start);
  assert.equal(snap.results.SEA.return_date, end);
});
