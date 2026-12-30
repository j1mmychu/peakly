import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createFareService } = require('./fare-lookup.js');
const { selectExactFare } = require('./fare-policy.js');

const DEPART = '2026-12-18';
const RET = '2026-12-21';

function exactEntry(price, source) {
  return {
    price,
    depart_date: DEPART,
    return_date: RET,
    source: source || 'month-matrix',
    found_at: source === 'calendar' ? null : '2026-12-10T08:00:00Z',
  };
}

function service(overrides) {
  const calls = { calendar: 0, matrix: 0 };
  const fetchCalendar = overrides.fetchCalendar || (async () => {
    calls.calendar += 1;
    return overrides.calendarEntries || [];
  });
  const fetchMatrix = overrides.fetchMatrix || (async () => {
    calls.matrix += 1;
    return overrides.matrixEntries || [];
  });
  const svc = createFareService({
    selectExactFare,
    fetchCalendar,
    fetchMatrix,
    fetchFallback: overrides.fetchFallback,
    fallbackMs: overrides.fallbackMs || 200,
    upstreamMs: overrides.upstreamMs || 200,
    batchConcurrency: overrides.batchConcurrency || 6,
    batchDeadlineMs: overrides.batchDeadlineMs || 800,
    hitTtlMs: 30 * 60 * 1000,
    missTtlMs: 15 * 60 * 1000,
    timeoutTtlMs: 1000,
    now: overrides.now || Date.now,
  });
  return { svc, calls };
}

test('an exact round trip is returned and a repeat is a cache hit', async () => {
  const { svc, calls } = service({
    matrixEntries: [exactEntry(442)],
    calendarEntries: [exactEntry(448, 'calendar')],
  });
  const t0 = Date.now();
  const first = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, `exact lookup took ${elapsed}ms`);
  assert.equal(first.body.data.SEA['2026-12'].price, 442);
  assert.equal(first.body.data.SEA['2026-12'].depart_date, DEPART);
  assert.equal(first.body.data.SEA['2026-12'].return_date, RET);
  assert.equal(first.body.data.SEA['2026-12'].exact, true);
  assert.equal(first.body.settled, true);
  const second = await svc.lookupFare('lax', 'sea', DEPART, RET);
  assert.equal(second.cache, 'hit');
  assert.equal(second.body.data.SEA['2026-12'].price, 442);
  assert.equal(calls.calendar, 1);
  assert.equal(calls.matrix, 1);
});

test('empty calendar data settles as data[dest] = {} and is not refetched', async () => {
  const { svc, calls } = service({ calendarEntries: [], matrixEntries: [] });
  const out = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.deepEqual(out.body.data, { SEA: {} });
  assert.equal(out.body.success, true);
  assert.equal(out.body.mode, 'specific');
  assert.equal(out.body.settled, true);
  assert.equal(out.body.requested.depart_date, DEPART);
  assert.equal(out.body.requested.return_date, RET);
  await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.equal(calls.calendar, 1);
  assert.equal(calls.matrix, 1);
});

test('the $207 different-weekend fare is an empty miss, not a price', async () => {
  const { svc } = service({
    calendarEntries: [{
      price: 207,
      depart_date: '2026-12-24',
      return_date: '2026-12-27',
      source: 'calendar',
      exact: false,
    }],
  });
  const out = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.deepEqual(out.body.data.SEA, {});
  assert.equal(out.body.data.SEA.price, undefined);
  assert.equal(out.body.settled, true);
});

test('a hung upstream settles inside the budget with settled:false', async () => {
  const { svc } = service({
    upstreamMs: 120,
    fetchCalendar: () => new Promise(() => {}),
    fetchMatrix: () => new Promise(() => {}),
  });
  const t0 = Date.now();
  const out = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 400, `hung lookup took ${elapsed}ms`);
  assert.deepEqual(out.body.data, { SEA: {} });
  assert.equal(out.body.settled, false);
  assert.equal(out.cache, 'timeout');
});

test('two callers share one upstream pair', async () => {
  let calendarCalls = 0;
  const { svc } = service({
    fetchCalendar: async () => {
      calendarCalls += 1;
      await new Promise(r => setTimeout(r, 30));
      return [exactEntry(442)];
    },
    fetchMatrix: async () => [],
  });
  const [a, b] = await Promise.all([
    svc.lookupFare('LAX', 'SEA', DEPART, RET),
    svc.lookupFare('LAX', 'SEA', DEPART, RET),
  ]);
  assert.equal(calendarCalls, 1);
  assert.equal(a.body.data.SEA['2026-12'].price, 442);
  assert.equal(b.body.data.SEA['2026-12'].price, 442);
});

test('a calendar miss still returns the exact seller fare and its booking link', async () => {
  const { svc } = service({
    fetchFallback: async () => ({
      price: 726,
      depart_date: DEPART,
      return_date: RET,
      book_url: 'https://whentofly.io/book/mia',
      exact: true,
      source: 'seller',
    }),
  });
  const out = await svc.lookupFare('JFK', 'MIA', DEPART, RET);
  const fare = out.body.data.MIA['2026-12'];
  assert.equal(fare.price, 726);
  assert.equal(fare.depart_date, DEPART);
  assert.equal(fare.return_date, RET);
  assert.equal(fare.book_url, 'https://whentofly.io/book/mia');
  assert.equal(fare.exact, true);
});

test('a seller fare for different dates is not returned', async () => {
  const { svc } = service({
    fetchFallback: async () => ({
      price: 217,
      depart_date: '2026-12-26',
      return_date: '2026-12-29',
      book_url: 'https://whentofly.io/book/den',
      exact: true,
    }),
  });
  const out = await svc.lookupFare('LAX', 'DEN', DEPART, RET);
  assert.deepEqual(out.body.data.DEN, {});
});

test('a batch returns hits and empty misses without waiting on a hung route', async () => {
  const { svc } = service({
    upstreamMs: 80,
    batchConcurrency: 2,
    batchDeadlineMs: 300,
    fetchCalendar: (origin, destination) => {
      if (destination === 'DEN') return new Promise(() => {});
      if (destination === 'SLC') return Promise.resolve([exactEntry(188)]);
      return Promise.resolve([]);
    },
    fetchMatrix: async () => [],
  });
  const t0 = Date.now();
  const out = await svc.lookupBatch({
    origin: 'LAX',
    destinations: ['SEA', 'SLC', 'DEN', 'SEA'],
    depart_date: DEPART,
    return_date: RET,
  });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, `batch took ${elapsed}ms`);
  assert.equal(out.body.success, true);
  assert.deepEqual(out.body.results.SEA.data, { SEA: {} });
  assert.equal(out.body.results.SEA.settled, true);
  assert.equal(out.body.results.SLC.data.SLC['2026-12'].price, 188);
  assert.equal(out.body.results.SLC.data.SLC['2026-12'].exact, true);
  assert.deepEqual(out.body.results.DEN.data, { DEN: {} });
  assert.equal(out.body.results.DEN.settled, false);
  assert.equal(out.body.results.SEA.data.SEA.price, undefined);
});

test('undated lookup stays empty on purpose', async () => {
  const { svc, calls } = service({ matrixEntries: [exactEntry(442)] });
  const out = await svc.lookupFare('LAX', 'SEA');
  assert.equal(out.body.mode, 'undated');
  assert.deepEqual(out.body.data, { SEA: {} });
  assert.equal(calls.calendar, 0);
  assert.equal(calls.matrix, 0);
});

test('a timeout refresh keeps the last trustworthy fare', async () => {
  let clock = 2_000_000;
  let hang = false;
  const { svc } = service({
    now: () => clock,
    fetchCalendar: async () => {
      if (hang) return new Promise(() => {});
      return [exactEntry(473)];
    },
    fetchMatrix: async () => [],
    upstreamMs: 40,
  });
  const first = await svc.lookupFare('JFK', 'DEN', DEPART, RET);
  assert.equal(first.body.data.DEN['2026-12'].price, 473);
  clock += 31 * 60 * 1000;
  hang = true;
  const stale = await svc.lookupFare('JFK', 'DEN', DEPART, RET);
  assert.equal(stale.body.data.DEN['2026-12'].price, 473);
  await new Promise(r => setTimeout(r, 80));
  const again = await svc.lookupFare('JFK', 'DEN', DEPART, RET);
  assert.equal(again.body.data.DEN['2026-12'].price, 473);
});

test('a stale hit is returned immediately while the refresh runs', async () => {
  let clock = 1_000_000;
  let calendarCalls = 0;
  const { svc } = service({
    now: () => clock,
    fetchCalendar: async () => {
      calendarCalls += 1;
      return [exactEntry(calendarCalls === 1 ? 442 : 399)];
    },
    fetchMatrix: async () => [],
  });
  const first = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.equal(first.body.data.SEA['2026-12'].price, 442);
  clock += 31 * 60 * 1000;
  const stale = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.equal(stale.cache, 'stale');
  assert.equal(stale.body.data.SEA['2026-12'].price, 442);
  await new Promise(r => setTimeout(r, 30));
  const fresh = await svc.lookupFare('LAX', 'SEA', DEPART, RET);
  assert.equal(fresh.body.data.SEA['2026-12'].price, 399);
});
