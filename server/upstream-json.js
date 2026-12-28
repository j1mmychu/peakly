'use strict';

const zlib = require('zlib');

// Travelpayouts returns gzip when asked, and a retired path answers with the
// plain text "404 page not found". JSON.parse reads the leading 404, then
// throws "Unexpected non-whitespace character after JSON at position 4".
function decodeBody(buf, encoding) {
  const enc = String(encoding || '').toLowerCase();
  if (enc.includes('gzip')) return zlib.gunzipSync(buf);
  if (enc.includes('deflate')) return zlib.inflateSync(buf);
  return buf;
}

function parseJsonBuffer(buf, encoding) {
  const raw = decodeBody(Buffer.isBuffer(buf) ? buf : Buffer.from(buf || ''), encoding);
  const text = raw.toString('utf8');
  try {
    return { json: JSON.parse(text), text, parseError: null };
  } catch (err) {
    return { json: null, text, parseError: err.message };
  }
}

module.exports = { decodeBody, parseJsonBuffer };
