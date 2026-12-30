import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { pickExact, sellerSearchUrl } = require('./seller-fare.js');

test('seller search URLs carry the Peakly channel and same-day arrival limit', () => {
  const url = sellerSearchUrl('JFK', 'JAC', '2027-01-15', '2027-01-18');
  const q = new URL(url).searchParams;
  assert.equal(q.get('ch'), 'out-peakly');
  assert.equal(q.get('outbound_arrive_by'), '23:00');
  assert.equal(q.get('from'), 'JFK');
  assert.equal(q.get('to'), 'JAC');
});

test('an overnight outbound is not an exact seller fare', () => {
  const fare = pickExact([{
    destination_airport: 'JAC',
    departure_date: '2027-01-16',
    return_date: '2027-01-18',
    outbound_departure_local: '2027-01-16T18:33:00-05:00',
    outbound_arrival_local: '2027-01-17T01:58:00-07:00',
    price: { amount: 640 },
    book_url: 'https://whentofly.io/book/jac',
  }], 'JAC', '2027-01-16', '2027-01-18');
  assert.equal(fare, null);
});
