import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parseJsonBuffer } = require('./upstream-json.js');

test('plain-text Travelpayouts 404 is not parsed as JSON', () => {
  const body = Buffer.from('404 page not found\n');
  assert.throws(() => JSON.parse(body.toString('utf8')), /position 4/);
  const parsed = parseJsonBuffer(body, null);
  assert.equal(parsed.json, null);
  assert.match(parsed.parseError, /JSON/);
  assert.equal(parsed.text, '404 page not found\n');
});

test('gzip JSON bodies decode before parse', () => {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ success: true, data: [] })));
  const parsed = parseJsonBuffer(gz, 'gzip');
  assert.equal(parsed.parseError, null);
  assert.equal(parsed.json.success, true);
});
