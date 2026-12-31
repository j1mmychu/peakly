import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createTravelpayoutsClient, retryWaitMs } = require('./travelpayouts.js');

test('a 429 is logged and retried with backoff until Travelpayouts answers', async () => {
  const logs = [];
  const waits = [];
  let calls = 0;
  const client = createTravelpayoutsClient({
    fetchJson: async () => {
      calls += 1;
      if (calls < 3) {
        return { status: 429, json: {}, headers: { 'x-rate-limit-reset': '1' } };
      }
      return { status: 200, json: { success: true, data: {} }, headers: {} };
    },
    gapMs: 0,
    perMinute: 1000,
    maxConcurrent: 4,
    sleep: async (ms) => { waits.push(ms); },
    log: (line) => logs.push(line),
  });
  const out = await client.request('https://api.travelpayouts.com/v1/prices/calendar?origin=LAX', 200);
  assert.equal(out.status, 200);
  assert.equal(calls, 3);
  assert.equal(waits.length, 2);
  assert.ok(waits.every(ms => ms >= 1000));
  assert.equal(logs.length, 2);
  assert.match(logs[0], /429/);
  assert.match(logs[0], /calendar/);
});

test('exhausted 429 retries throw instead of looking like an empty fare', async () => {
  const client = createTravelpayoutsClient({
    fetchJson: async () => ({ status: 429, json: {}, headers: {} }),
    gapMs: 0,
    perMinute: 1000,
    maxRetries: 1,
    sleep: async () => {},
    log: () => {},
  });
  await assert.rejects(
    () => client.request('https://api.travelpayouts.com/v2/prices/month-matrix?origin=LAX', 200),
    /429/,
  );
});

test('Retry-After and X-Rate-Limit-Reset set the backoff wait', () => {
  assert.equal(retryWaitMs({ 'retry-after': '2' }, 0), 2000);
  assert.equal(retryWaitMs({ 'X-Rate-Limit-Reset': '3' }, 0), 3000);
  assert.ok(retryWaitMs({}, 0) >= 1000);
});

test('calendar requests are paced under the per-minute cap', async () => {
  let inflight = 0;
  let maxInflight = 0;
  const stamps = [];
  const client = createTravelpayoutsClient({
    fetchJson: async () => {
      inflight += 1;
      maxInflight = Math.max(maxInflight, inflight);
      stamps.push(Date.now());
      await new Promise(r => setTimeout(r, 20));
      inflight -= 1;
      return { status: 200, json: { success: true }, headers: {} };
    },
    gapMs: 30,
    perMinute: 1000,
    maxConcurrent: 2,
    log: () => {},
  });
  await Promise.all(Array.from({ length: 4 }, () => (
    client.request('https://api.travelpayouts.com/v1/prices/calendar?origin=LAX', 200)
  )));
  assert.ok(maxInflight <= 2, `concurrency ${maxInflight}`);
  for (let i = 1; i < stamps.length; i++) {
    assert.ok(stamps[i] - stamps[i - 1] >= 25, `gap ${stamps[i] - stamps[i - 1]}`);
  }
});
