import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
process.env.WHENTOFLY_BUDGET_FILE = path.join(os.tmpdir(), `peakly-budget-${process.pid}.json`);
const budget = require('./fare-budget.js');

test('the daily budget stops at 400 live checks and resets on the next UTC day', () => {
  budget.resetForTests({ day: '2026-12-30', used: 398 });
  assert.equal(budget.tryConsume(1, Date.parse('2026-12-30T23:00:00Z')), true);
  assert.equal(budget.tryConsume(1, Date.parse('2026-12-30T23:10:00Z')), true);
  assert.equal(budget.remaining(Date.parse('2026-12-30T23:20:00Z')), 0);
  assert.equal(budget.tryConsume(1, Date.parse('2026-12-30T23:30:00Z')), false);
  assert.equal(budget.tryConsume(1, Date.parse('2026-12-31T00:00:00Z')), true);
  assert.equal(budget.snapshot(Date.parse('2026-12-31T00:00:00Z')).used, 1);
  try { fs.unlinkSync(process.env.WHENTOFLY_BUDGET_FILE); } catch { /* tmp */ }
});

test('warm checks cannot spend the phone reserve, and next weekend uses leftovers', () => {
  budget.resetForTests({ day: '2026-12-30', used: 0 });
  const now = Date.parse('2026-12-30T23:00:00Z');
  for (let i = 0; i < budget.CURRENT_CAP; i++) {
    assert.equal(budget.tryConsume(1, now, { category: 'current', endpoint: 'warm', origin: 'LAX' }), true);
  }
  assert.equal(budget.tryConsume(1, now, { category: 'current', endpoint: 'warm', origin: 'LAX' }), false);
  assert.equal(budget.tryConsume(1, now, { category: 'next', endpoint: 'warm', origin: 'SFO' }), true);
  assert.equal(budget.remainingFor('phone', now) > 0, true);
  const snap = budget.snapshot(now);
  assert.equal(snap.used_by.current, budget.CURRENT_CAP);
  assert.equal(snap.phone_reserve, budget.PHONE_RESERVE);
  // Leave the reserve intact: fill until remaining == reserve, then warm fails
  // and a phone check still succeeds.
  while (budget.remaining(now) > budget.PHONE_RESERVE) {
    const ok = budget.tryConsume(1, now, { category: 'next', endpoint: 'warm', origin: 'JFK' })
      || budget.tryConsume(1, now, { category: 'phone', endpoint: '/api/flights', origin: 'JFK' });
    if (!ok) break;
  }
  assert.equal(budget.remaining(now), budget.PHONE_RESERVE);
  assert.equal(budget.tryConsume(1, now, { category: 'current', endpoint: 'warm', origin: 'BOS' }), false);
  assert.equal(budget.tryConsume(1, now, { category: 'next', endpoint: 'warm', origin: 'BOS' }), false);
  assert.equal(budget.tryConsume(1, now, { category: 'phone', endpoint: '/api/weekend-fares', origin: 'BOS' }), true);
});

test('warmer spend is paced across four UTC windows and unused share carries over', () => {
  budget.resetForTests({ day: '2026-12-30', used: 0 });
  const first = Date.parse('2026-12-30T01:00:00Z');
  const second = Date.parse('2026-12-30T07:00:00Z');
  const windowShare = Math.ceil(budget.CURRENT_CAP / 4);
  for (let i = 0; i < windowShare; i++) {
    assert.equal(budget.tryConsume(1, first, { category: 'current', endpoint: 'warm', origin: 'LAX' }), true);
  }
  assert.equal(budget.tryConsume(1, first, { category: 'current', endpoint: 'warm', origin: 'SFO' }), false);
  assert.equal(budget.remainingFor('current', first), 0);
  assert.equal(budget.tryConsume(1, first, { category: 'phone', endpoint: '/api/weekend-fares', origin: 'BOS' }), true);

  const carried = budget.remainingFor('current', second);
  assert.equal(carried, windowShare);
  for (let i = 0; i < windowShare; i++) {
    assert.equal(budget.tryConsume(1, second, { category: 'current', endpoint: 'warm', origin: 'BOS' }), true);
  }
  const snap = budget.snapshot(second);
  assert.equal(snap.window.index, 1);
  assert.equal(snap.used_by_window.current[0], windowShare);
  assert.equal(snap.used_by_window.current[1], windowShare);
  assert.equal(snap.used_by_origin.current.LAX, windowShare);
  assert.equal(snap.used_by_origin.current.BOS, windowShare);
  assert.equal(snap.origin_share.current.LAX, windowShare);
  assert.equal(snap.origin_share.next.BOS, Math.ceil(budget.NEXT_CAP / 4));

  budget.resetForTests({ day: '2026-12-30', used: 0 });
  for (let i = 0; i < 40; i++) {
    assert.equal(budget.tryConsume(1, first, { category: 'current', endpoint: 'warm', origin: 'JFK' }), true);
  }
  assert.equal(budget.remainingFor('current', second), 80);
});
