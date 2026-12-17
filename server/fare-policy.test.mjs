import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { selectExactFare, tripNights } = require('./fare-policy.js');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Live proxy response on 2026-12-17 for LAX→SEA, depart Fri Dec 18, return Mon Dec 21.
// The $207 fare is a different trip (Thu Dec 24–Sun Dec 27). Aviasales for the
// dates the button opened was $442.
const LAX_SEA_NEAREST = [
  {
    price: 207,
    depart_date: '2026-12-24',
    return_date: '2026-12-27',
    found_at: '2026-12-17T04:16:42.913Z',
    source: 'calendar',
    exact: false,
  },
];

test('nearest-date fare is not the requested weekend', () => {
  assert.equal(selectExactFare(LAX_SEA_NEAREST, '2026-12-18', '2026-12-21'), null);
});

test('exact round trip keeps the cheaper matching fare and drops one-ways', () => {
  const picked = selectExactFare([
    { price: 200, depart_date: '2026-12-18', return_date: null, source: 'month-matrix' },
    { price: 459, depart_date: '2026-12-18', return_date: '2026-12-21', source: 'month-matrix', found_at: '2026-12-01T12:00:00Z' },
    { price: 442, depart_date: '2026-12-17', return_date: '2026-12-20', source: 'calendar', found_at: '2026-12-17T04:27:10Z' },
    { price: 448, depart_date: '2026-12-18', return_date: '2026-12-21', source: 'calendar', found_at: '2026-12-17T04:27:10Z' },
    { price: 156, depart_date: '2026-12-24', return_date: '2026-12-31', source: 'month-matrix', found_at: '2026-11-01T00:00:00Z' },
  ], '2026-12-18', '2026-12-21');
  assert.equal(picked.price, 448);
  assert.equal(picked.depart_date, '2026-12-18');
  assert.equal(picked.return_date, '2026-12-21');
  assert.equal(picked.exact, true);
  // The winning row is a calendar fare, which has no real observation time.
  assert.equal(picked.found_at, null);
});

test('month-matrix observation time is kept only for the exact trip', () => {
  const picked = selectExactFare([
    { price: 442, depart_date: '2026-12-18', return_date: '2026-12-21', source: 'month-matrix', found_at: '2026-12-10T08:00:00Z' },
  ], '2026-12-18', '2026-12-21');
  assert.equal(picked.price, 442);
  assert.equal(picked.found_at, '2026-12-10T08:00:00Z');
});

test('a Friday departure with a different return is not this weekend', () => {
  assert.equal(selectExactFare([
    { price: 180, depart_date: '2026-12-18', return_date: '2026-12-25', source: 'month-matrix', found_at: '2026-12-10T00:00:00Z' },
  ], '2026-12-18', '2026-12-21'), null);
});

test('missing dates never produce a fare', () => {
  assert.equal(selectExactFare([
    { price: 156, depart_date: '2026-12-24', return_date: '2026-12-27', source: 'calendar' },
  ], null, null), null);
  assert.equal(tripNights('2026-12-18', '2026-12-21'), 3);
  assert.equal(tripNights('2026-12-17', '2026-12-20'), 3);
});

test('proxy no longer serves nearest or month-cheapest fares as a price', () => {
  const src = fs.readFileSync(path.join(root, 'server/proxy.js'), 'utf8');
  const lookup = fs.readFileSync(path.join(root, 'server/fare-lookup.js'), 'utf8');
  assert.match(src, /selectExactFare/);
  assert.match(src, /createFareService/);
  assert.equal(src.includes("source: 'nearest'"), false);
  assert.equal(src.includes('requested_depart_date'), false);
  assert.equal(lookup.includes("source: 'nearest'"), false);
  assert.equal(lookup.includes('requested_depart_date'), false);
  const cal = src.slice(src.indexOf('function _fetchCalendarEntries'), src.indexOf('function _fetchMonthMatrixEntries'));
  assert.equal(cal.includes('new Date()'), false);
  const computeStart = lookup.indexOf('async function computeFare');
  const compute = lookup.slice(computeStart, lookup.indexOf('async function lookupBatch', computeStart));
  assert.equal(compute.includes('new Date()'), false);
  assert.equal(compute.includes('byMonth'), false);
  assert.match(lookup, /batchDeadlineMs/);
  assert.match(lookup, /settled/);
});
