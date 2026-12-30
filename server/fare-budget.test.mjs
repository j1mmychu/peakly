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
