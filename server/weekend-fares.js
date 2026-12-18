'use strict';

// Dated round trips from whentofly (no key). It reads the Travelpayouts
// v3 cache plus Kiwi.com seller quotes and returns a booking link bound to
// that price. The Aviasales calendar our /api/flights route uses keeps only
// the cheapest trip per departure day, so Friday–Monday is often missing
// even when this source has it. Callers must drop rows outside the window.

const https = require('https');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;

function getJson(url, timeoutMs) {
  const ms = timeoutMs || 4000;
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'Peakly/1.0', Accept: 'application/json' },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        try { resolve(JSON.parse(text)); }
        catch (e) { reject(e); }
      });
    });
    req.setTimeout(ms, () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
  });
}

function nights(dep, ret) {
  const a = Date.parse(dep + 'T00:00:00Z');
  const b = Date.parse(ret + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

// Cheapest real trip inside [start, end], preferring the exact endpoints.
function pickInWindow(rows, dest, start, end) {
  let best = null;
  for (const row of rows || []) {
    if (!row || row.outside_requested_window === true) continue;
    const ap = String(row.destination_airport || row.destination || '').toUpperCase();
    if (ap !== dest) continue;
    const dep = String(row.departure_date || '').slice(0, 10);
    const ret = String(row.return_date || '').slice(0, 10);
    if (!DATE_RE.test(dep) || !DATE_RE.test(ret)) continue;
    if (dep < start || ret > end || ret <= dep) continue;
    const n = nights(dep, ret);
    if (n == null || n < 2 || n > 4) continue;
    const price = row.price && typeof row.price.amount === 'number' ? row.price.amount : null;
    if (!(price > 0)) continue;
    const book = typeof row.book_url === 'string' && row.book_url.startsWith('https://') ? row.book_url : null;
    if (!book) continue;
    const exact = dep === start && ret === end;
    const candidate = {
      price: Math.round(price),
      depart_date: dep,
      return_date: ret,
      book_url: book,
      source: (row.price_provenance && row.price_provenance.provider) || 'whentofly',
      exact,
    };
    if (!best) { best = candidate; continue; }
    if (candidate.exact !== best.exact) {
      if (candidate.exact) best = candidate;
      continue;
    }
    if (candidate.price < best.price) best = candidate;
  }
  if (!best) return null;
  return {
    price: best.price,
    depart_date: best.depart_date,
    return_date: best.return_date,
    book_url: best.book_url,
    source: best.source,
  };
}

function searchUrl(origin, dest, start, end) {
  const q = new URLSearchParams({
    from: origin,
    to: dest,
    earliest: start,
    latest: end,
    min_days: '2',
    max_days: '3',
    one_way: 'false',
    currency: 'USD',
    top_n: '5',
    sellers: 'false',
  });
  return 'https://whentofly.io/search?' + q.toString();
}

async function lookupWindowFares({ origin, destinations, start, end, concurrency, deadlineMs, timeoutMs }) {
  const from = String(origin || '').toUpperCase();
  const winS = String(start || '').slice(0, 10);
  const winE = String(end || '').slice(0, 10);
  const dests = [];
  const seen = new Set();
  for (const raw of destinations || []) {
    const ap = String(raw || '').toUpperCase();
    if (!IATA_RE.test(ap) || seen.has(ap) || ap === from) continue;
    seen.add(ap);
    dests.push(ap);
    if (dests.length >= 120) break;
  }
  const results = {};
  if (!IATA_RE.test(from) || !DATE_RE.test(winS) || !DATE_RE.test(winE) || winE <= winS || !dests.length) {
    return results;
  }
  const conc = Math.max(1, Math.min(concurrency || 12, dests.length));
  const deadline = deadlineMs || 3400;
  const perReq = timeoutMs || 3200;
  let cursor = 0;
  let stop = false;
  const timer = setTimeout(() => { stop = true; }, deadline);
  async function worker() {
    while (!stop && cursor < dests.length) {
      const dest = dests[cursor++];
      try {
        const json = await getJson(searchUrl(from, dest, winS, winE), perReq);
        const fare = pickInWindow(json && json.results, dest, winS, winE);
        if (fare) results[dest] = fare;
      } catch { /* one airport missing is not a failed weekend */ }
    }
  }
  await Promise.race([
    Promise.all(Array.from({ length: conc }, worker)),
    new Promise(resolve => setTimeout(resolve, deadline + 50)),
  ]);
  clearTimeout(timer);
  stop = true;
  return results;
}

module.exports = { pickInWindow, lookupWindowFares };
