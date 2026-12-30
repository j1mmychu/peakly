'use strict';

// Exact-date round trips the Travelpayouts calendar drops.
// The calendar keeps one cheapest return per departure day, and the month
// matrix is often empty for the same trip. whentofly reads the Travelpayouts
// v3 cache, needs no key, and returns a booking link bound to that price.
// Callers must keep only the requested depart and return dates.

const https = require('https');
const { parseJsonBuffer } = require('./upstream-json');
const budget = require('./fare-budget');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;

function getJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Peakly/1.0',
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
      },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
        const parsed = parseJsonBuffer(Buffer.concat(chunks), res.headers['content-encoding']);
        if (parsed.parseError) return reject(new Error('JSON parse error: ' + parsed.parseError));
        resolve(parsed.json);
      });
    });
    req.setTimeout(timeoutMs, () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
  });
}

function nights(depart, ret) {
  const a = Date.parse(depart + 'T00:00:00Z');
  const b = Date.parse(ret + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function pickExact(rows, destination, depart, ret) {
  let best = null;
  for (const row of rows || []) {
    if (!row || row.outside_requested_window === true) continue;
    const ap = String(row.destination_airport || row.destination || '').toUpperCase();
    if (ap !== destination) continue;
    const dep = String(row.departure_date || row.depart_date || '').slice(0, 10);
    const back = String(row.return_date || '').slice(0, 10);
    if (dep !== depart || back !== ret) continue;
    const arriveDep = typeof row.outbound_departure_local === 'string' ? row.outbound_departure_local : '';
    const arriveAt = typeof row.outbound_arrival_local === 'string' ? row.outbound_arrival_local : '';
    if (arriveDep.length >= 16 && arriveAt.length >= 16) {
      const depDay = arriveDep.slice(0, 10);
      const arrDay = arriveAt.slice(0, 10);
      if (arrDay > depDay || (arrDay === depDay && arriveAt.slice(11, 16) > '23:00')) continue;
    }
    const price = row.price && typeof row.price.amount === 'number'
      ? row.price.amount
      : (typeof row.price === 'number' ? row.price : null);
    if (!(price > 0)) continue;
    const book = typeof row.book_url === 'string' && row.book_url.startsWith('https://') ? row.book_url : null;
    if (!book) continue;
    if (!best || price < best.price) {
      best = {
        price: Math.round(price),
        depart_date: dep,
        return_date: back,
        book_url: book,
        found_at: null,
        exact: true,
        source: 'seller',
      };
    }
  }
  return best;
}

async function fetchExactSellerFare(origin, destination, depart, ret, timeoutMs) {
  const from = String(origin || '').toUpperCase();
  const to = String(destination || '').toUpperCase();
  if (!IATA_RE.test(from) || !IATA_RE.test(to) || from === to) return null;
  if (!DATE_RE.test(depart) || !DATE_RE.test(ret) || ret <= depart) return null;
  const n = nights(depart, ret);
  if (n == null || n < 1 || n > 14) return null;
  if (!budget.tryConsume(1)) return null;
  const q = new URLSearchParams({
    from, to,
    earliest: depart,
    latest: ret,
    min_days: String(n),
    max_days: String(n),
    one_way: 'false',
    currency: 'USD',
    top_n: '5',
    sellers: 'false',
    ch: 'out-peakly',
    outbound_arrive_by: '23:00',
  });
  const json = await getJson('https://whentofly.io/search?' + q.toString(), timeoutMs || 2800);
  return pickExact(json && json.results, to, depart, ret);
}

function sellerSearchUrl(origin, destination, depart, ret) {
  const n = nights(depart, ret);
  const q = new URLSearchParams({
    from: origin, to: destination,
    earliest: depart,
    latest: ret,
    min_days: String(n),
    max_days: String(n),
    one_way: 'false',
    currency: 'USD',
    top_n: '5',
    sellers: 'false',
    ch: 'out-peakly',
    outbound_arrive_by: '23:00',
  });
  return 'https://whentofly.io/search?' + q.toString();
}

module.exports = { fetchExactSellerFare, pickExact, sellerSearchUrl };
