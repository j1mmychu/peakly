import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pickInWindow, venueAirports, cacheSnapshot } from './weekend-fares.js';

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
  assert.ok(got.beach.includes('CUN'));
  assert.ok(got.skiing.length >= 40);
  assert.ok(got.beach.length >= 80);
});

test('snapshot of an empty cache is instant and empty', () => {
  const snap = cacheSnapshot('LAX', '2026-12-18', '2026-12-21');
  assert.equal(snap.cached, 0);
  assert.deepEqual(snap.results, {});
});

test('a fare with no booking link is not shown', () => {
  assert.equal(pickInWindow([{
    destination_airport: 'SLC',
    departure_date: '2026-12-18',
    return_date: '2026-12-21',
    price: { amount: 400 },
  }], 'SLC', start, end), null);
});
