'use strict';

const express = require('express');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http2 = require('http2');   // APNs is HTTP/2-only; global fetch is HTTP/1.1
const snow = require('./snow');
const forecast = require('./forecast');

const app = express();
app.use(express.json({ limit: '16kb' }));

const TOKEN = process.env.TRAVELPAYOUTS_TOKEN;
if (!TOKEN) {
  console.error('[proxy] TRAVELPAYOUTS_TOKEN env var is required');
  process.exit(1);
}

const PORT = process.env.PORT || 3001;

// ─── CORS (must register BEFORE rate limiter so 429 responses include the
// header — without it, the browser treats rate-limit responses as CORS errors
// instead of as retryable rate limits) ───────────────────────────────────────
const ALLOWED_ORIGINS = [
  'https://j1mmychu.github.io',
  'https://peakly.app',
  'https://www.peakly.app',
  'http://localhost:8000',
  'http://localhost:3000',
  'http://127.0.0.1:8000',
  'capacitor://localhost',   // iOS native (Capacitor WKWebView origin)
  'ionic://localhost',       // legacy Capacitor scheme, harmless to allow
  'https://localhost',       // Capacitor when iosScheme is https
  'http://localhost',        // Android Capacitor origin (future)
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ─── Rate limiting (in-memory, no deps) ───────────────────────────────────────
// 600 requests per minute per IP. A single user loading Peakly cold fires
// ~150 weather + ~60 marine + ~25 flight calls within ~5s; the old 60/min cap
// was rate-limiting normal usage, not abuse.
const RATE_LIMIT = 600;
const RATE_WINDOW_MS = 60 * 1000;
const _rateMap = new Map();
function rateLimiter(req, res, next) {
  // Caddy APPENDS the real client IP to any inbound XFF, so the LAST entry is
  // the only one the client can't forge. Taking [0] let anyone bypass the
  // limiter (and balloon _rateMap) with a random XFF per request.
  const xff = req.headers['x-forwarded-for'];
  const ip = (xff ? xff.split(',').pop().trim() : '') || req.socket.remoteAddress;
  const now = Date.now();
  const entry = _rateMap.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    _rateMap.set(ip, { start: now, count: 1 });
    return next();
  }
  if (entry.count >= RATE_LIMIT) {
    res.setHeader('Retry-After', Math.ceil((entry.start + RATE_WINDOW_MS - now) / 1000));
    return res.status(429).json({ success: false, error: 'Rate limit exceeded. Try again in 60s.' });
  }
  entry.count++;
  return next();
}
app.use(rateLimiter);
// Clean up stale entries every 5 minutes
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [ip, entry] of _rateMap) if (entry.start < cutoff) _rateMap.delete(ip);
}, 5 * 60 * 1000);

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Fetch JSON from a URL over HTTPS, returns parsed object or throws. */
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      res.setTimeout(8000, () => { req.destroy(); reject(new Error('Response body timeout')); });
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, json: JSON.parse(body) });
        } catch (e) {
          reject(new Error(`JSON parse error: ${e.message}`));
        }
      });
    });
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('Request timeout')); });
    req.on('error', reject);
  });
}

/** Return YYYY-MM-01 for the current month (or next month if within 5 days of end). */
function currentMonthParam() {
  const now = new Date();
  // If we're near end of month, prefer next month for better price availability
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  if (daysLeft < 5) {
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
  }
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

// ─── IATA validation ──────────────────────────────────────────────────────────
const IATA_RE = /^[A-Z]{3}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ─── GET /api/flights ─────────────────────────────────────────────────────────
// Query params: origin (IATA), destination (IATA),
//   optional depart_date (YYYY-MM-DD), optional return_date (YYYY-MM-DD)
//
// Without dates: cheapest fare per month (legacy).
// With depart_date: queries two TP cached endpoints in parallel:
//   1. /v1/prices/calendar — per-day cheapest. Dense for popular routes.
//   2. /v2/prices/month-matrix — sparse but sometimes covers dates calendar
//      misses. flight_search (real-time) requires partner-tier access; this
//      affiliate token only has cached endpoints.
//   Returned fare is flagged `exact: true` when its depart_date matches the
//   requested one, otherwise the nearest fare within ±7 days is returned with
//   `exact: false` so the client can label "for Sat Jun 13" vs the requested
//   date. Caller falls back to a typical-price estimate when both are empty.
//
// Response (specific-date): { success, data: { [destination]: { [YYYY-MM]: {
//   price, depart_date, return_date, found_at, requested_depart_date, exact
// } } }, mode: 'specific', source: 'calendar'|'month-matrix'|'nearest' }

async function _fetchCalendarEntries(origin, destination, month) {
  // /v1/prices/calendar returns { [YYYY-MM-DD]: {price, departure_at, return_at, ...} }
  // Passing both depart_date and return_date forces RT-only entries. Without
  // the return_date constraint TP returns the cheapest fare per depart day,
  // which is usually one-way and half the real round-trip price.
  const url = `https://api.travelpayouts.com/v1/prices/calendar`
    + `?origin=${encodeURIComponent(origin)}`
    + `&destination=${encodeURIComponent(destination)}`
    + `&depart_date=${month}`
    + `&return_date=${month}`
    + `&calendar_type=departure_date`
    + `&currency=usd`
    + `&token=${TOKEN}`;
  try {
    const { status, json } = await fetchJson(url);
    if (status >= 400 || !json || !json.success || !json.data) return [];
    return Object.entries(json.data)
      .filter(([, e]) => e && typeof e.price === 'number' && e.price > 0)
      .map(([d, e]) => ({
        depart_date: d,
        return_date: (e.return_at || '').slice(0, 10) || null,
        price: e.price,
        found_at: new Date().toISOString(),
        source: 'calendar',
      }));
  } catch { return []; }
}

async function _fetchMonthMatrixEntries(origin, destination, month) {
  const url = `https://api.travelpayouts.com/v2/prices/month-matrix`
    + `?origin=${encodeURIComponent(origin)}`
    + `&destination=${encodeURIComponent(destination)}`
    + `&month=${month}`
    + `&show_to_affiliates=true`
    + `&currency=usd`
    + `&token=${TOKEN}`;
  try {
    const { status, json } = await fetchJson(url);
    if (status >= 400 || !json || !json.success) return [];
    // Upstream returns fare as `value`; normalize to `price`.
    return (Array.isArray(json.data) ? json.data : [])
      .map(e => ({ ...e, price: e.price ?? e.value }))
      .filter(e => typeof e.price === 'number' && e.price > 0 && e.depart_date)
      .map(e => ({
        depart_date: e.depart_date,
        return_date: e.return_date || null,
        price: e.price,
        found_at: e.found_at || null,
        source: 'month-matrix',
      }));
  } catch { return []; }
}

// Travelpayouts is ~1s even for an empty route, and every phone asks the
// same Friday. Keep a successful answer for 30 minutes so the next request
// is a memory read. Not deployed until the VPS copy of this file is restarted.
const _fareCache = new Map();
const FARE_TTL_MS = 30 * 60 * 1000;

async function lookupFare(origin, destination, depart_date, return_date) {
  if (!IATA_RE.test(origin || '') || !IATA_RE.test(destination || '')) {
    return { status: 400, body: { success: false, error: 'origin and destination must be 3-letter IATA codes' } };
  }
  if (depart_date && !DATE_RE.test(depart_date)) {
    return { status: 400, body: { success: false, error: 'depart_date must be YYYY-MM-DD' } };
  }
  if (return_date && !DATE_RE.test(return_date)) {
    return { status: 400, body: { success: false, error: 'return_date must be YYYY-MM-DD' } };
  }

  const month = depart_date ? depart_date.slice(0, 7) : currentMonthParam().slice(0, 7);
  const fareKey = `${origin}|${destination}|${depart_date || ""}|${return_date || ""}`;
  const fareHit = _fareCache.get(fareKey);
  if (fareHit && Date.now() - fareHit.ts < FARE_TTL_MS) {
    return { status: 200, body: fareHit.body, cache: "hit" };
  }

  try {
    // Always pull both caches in parallel — they index different fares and the
    // union maximizes coverage.
    const [calEntries, mmEntries] = await Promise.all([
      _fetchCalendarEntries(origin, destination, month),
      _fetchMonthMatrixEntries(origin, destination, `${month}-01`),
    ]);
    const all = [...calEntries, ...mmEntries];
    const sendFare = (body) => {
      if (body && body.success) {
        if (_fareCache.size > 4000) {
          const oldest = _fareCache.keys().next().value;
          if (oldest) _fareCache.delete(oldest);
        }
        _fareCache.set(fareKey, { ts: Date.now(), body });
      }
      return { status: 200, body, cache: "miss" };
    };

    // Specific-date branch — round-trip only. Travelpayouts month-matrix often
    // returns one-way fares (empty return_date), which would show ~half the
    // real round-trip fare and confuse users when they click through to
    // Aviasales. Filter to entries with a real round-trip return_date so the
    // price on a Peakly card matches the cheapest round-trip on the booking
    // page. If no round-trip cache exists, the venue is hidden.
    //
    // Trip-length preference: this is a spontaneous-weekend product so we
    // prefer 2–4 day RTs (Fri→Sun/Mon) over 5–7 day RTs (Fri→Fri). If only a
    // 7-day fare is cached for the route, fall back to it rather than hide
    // the venue — better to show a longer trip than no price at all.
    if (depart_date) {
      const isRoundTrip = e => e.return_date && /^\d{4}-\d{2}-\d{2}$/.test(e.return_date);
      const matchReturn = e => !return_date || e.return_date === return_date;
      const tripDays = e => {
        if (!e.return_date || !e.depart_date) return null;
        const d1 = Date.parse(e.depart_date + 'T00:00:00Z');
        const d2 = Date.parse(e.return_date + 'T00:00:00Z');
        if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
        return Math.round((d2 - d1) / 86400000);
      };
      const isWeekendLength = e => {
        const d = tripDays(e);
        return d != null && d >= 2 && d <= 4;
      };
      // 0- and 1-night "round trips" are one-ways with a same-week return
      // date (about half the real fare). Trips longer than 16 nights are a
      // different product. Everything in between is showable — the client
      // prints the fare's own dates.
      const isUsableTrip = e => {
        const d = tripDays(e);
        return d != null && d >= 2 && d <= 16;
      };

      // 1. Try exact-date hit (calendar first, then month-matrix). Prefer
      // weekend-length entries; fall back to any usable RT if no weekend match.
      const findHit = (entries, weekendOnly) => entries.find(e =>
        e.depart_date === depart_date && isRoundTrip(e) && matchReturn(e)
        && isUsableTrip(e)
        && (weekendOnly ? isWeekendLength(e) : true)
      );
      const exactCalWk = findHit(calEntries, true);
      const exactMmWk  = !exactCalWk ? findHit(mmEntries, true) : null;
      const exactCalAny = !exactCalWk && !exactMmWk ? findHit(calEntries, false) : null;
      const exactMmAny  = !exactCalWk && !exactMmWk && !exactCalAny ? findHit(mmEntries, false) : null;
      const exact = exactCalWk || exactMmWk || exactCalAny || exactMmAny;

      if (exact) {
        const dateKey = depart_date.slice(0, 7);
        return sendFare({
          success: true,
          data: { [destination]: { [dateKey]: {
            price: exact.price,
            depart_date: exact.depart_date,
            return_date: exact.return_date || return_date || null,
            found_at: exact.found_at,
          }}},
          found_at: new Date().toISOString(),
          mode: 'specific',
          source: exact.source,
        });
      }

      // No exact-date match. Travelpayouts' cache is sparse — on 2026-09-09
      // only 5 of 65 LAX routes had an RT fare departing on the exact Friday,
      // so exact-only starved almost every card down to the ~$X estimate and
      // the app read as "flights never load." Fall back to the nearest
      // weekend-length round trip departing within ±1 day (Thu–Sat), nearest
      // day first, cheapest within a day. Flagged exact:false and carrying its
      // real depart/return dates, which the card renders — so "Sat Sep 12 →
      // Mon Sep 14" is shown honestly rather than passed off as Friday.
      // Uses the calendar/month-matrix results already fetched: no extra calls.
      {
        const reqT = Date.parse(depart_date + 'T00:00:00Z');
        const dayDiff = e => {
          const t = Date.parse((e.depart_date || '') + 'T00:00:00Z');
          return Number.isNaN(t) ? null : Math.abs(Math.round((t - reqT) / 86400000));
        };
        // Tiered: any usable round trip (2–16 nights) departing within 21
        // days. Rank weekend-length (2–4) first, then nearest day, then price.
        // ±3 days left ski airports empty in December 2026 (the cached round
        // trip was 1–2 weeks later) and the TestFlight build showed no fare.
        // The card renders the fare's real dates.
        const near = all
          .filter(e => isRoundTrip(e) && isUsableTrip(e) && typeof e.price === 'number' && e.price > 0)
          .map(e => ({ e, d: dayDiff(e), wk: isWeekendLength(e) ? 0 : 1 }))
          .filter(x => x.d != null && x.d >= 1 && x.d <= 21)
          .sort((a, b) => a.wk - b.wk || a.d - b.d || a.e.price - b.e.price)[0];
        if (near) {
          const dateKey = depart_date.slice(0, 7);
          return sendFare({
            success: true,
            data: { [destination]: { [dateKey]: {
              price: near.e.price,
              depart_date: near.e.depart_date,
              return_date: near.e.return_date,
              found_at: near.e.found_at,
              requested_depart_date: depart_date,
              exact: false,
            }}},
            found_at: new Date().toISOString(),
            mode: 'specific',
            source: 'nearest',
          });
        }
      }

      // Nothing usable in the next 21 days: return empty. Client treats this as
      // "no live fare" and shows the ~$X typical-price estimate.
      return sendFare({
        success: true,
        data: { [destination]: {} },
        found_at: new Date().toISOString(),
        mode: 'specific',
        requested: { depart_date, return_date: return_date || null },
      });
    }

    // Legacy month-cheapest branch (no depart_date provided)
    const byMonth = {};
    for (const entry of all) {
      const dateKey = (entry.depart_date || '').slice(0, 7);
      if (!dateKey) continue;
      if (!byMonth[dateKey] || entry.price < byMonth[dateKey].price) {
        byMonth[dateKey] = { price: entry.price, depart_date: entry.depart_date };
      }
    }

    return sendFare({
      success: true,
      data: { [destination]: byMonth },
      found_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[/api/flights] error:', err.message);
    return { status: 500, body: { success: false, error: err.message }, cache: "error" };
  }
}

app.get('/api/flights', async (req, res) => {
  const { origin, destination, depart_date, return_date } = req.query;
  const out = await lookupFare(origin, destination, depart_date, return_date);
  res.setHeader("x-peakly-cache", out.cache || "miss");
  return res.status(out.status || 200).json(out.body);
});

// One round trip for the airports on screen. Cellular pays the handshake
// once instead of once per card. Upstream calls stay capped at 6.
app.post('/api/flights/batch', async (req, res) => {
  const origin = req.body?.origin;
  const depart_date = req.body?.depart_date || "";
  const return_date = req.body?.return_date || "";
  const destinations = Array.isArray(req.body?.destinations) ? req.body.destinations.slice(0, 12) : [];
  if (!IATA_RE.test(origin || '') || destinations.length === 0) {
    return res.status(400).json({ success: false, error: 'origin and destinations required' });
  }
  const results = {};
  let cursor = 0;
  async function worker() {
    while (cursor < destinations.length) {
      const destination = destinations[cursor++];
      if (!IATA_RE.test(destination || '')) continue;
      const out = await lookupFare(origin, destination, depart_date, return_date);
      results[destination] = out.body;
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, destinations.length) }, () => worker()));
  return res.json({ success: true, results });
});

// Magic-link sign-up. The iOS WebView's fetch to Supabase dies with WebKit's
// "Load failed" (Cloudflare sets a Partitioned cookie on the auth response).
// Node does the same POST and the phone only talks to this proxy.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://wsoqcfwkvvemtlddcgfc.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indzb3FjZndrdnZlbXRsZGRjZ2ZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5Mjk3ODQsImV4cCI6MjA5MzUwNTc4NH0.cgmOuuuYOTSmvHThPH3V6veSUn3u64kEFphgSrbYlVA';
// Mail has to open this. capacitor://localhost and http://localhost:3000 do not.
// The iOS app registers peakly:// (Info.plist). The live site is the fallback
// and the only redirect a browser sign-in is allowed to use.
const AUTH_WEB_REDIRECT = 'https://j1mmychu.github.io/peakly/';
const AUTH_APP_REDIRECT = 'peakly://auth';
const AUTH_REDIRECTS = new Set([
  AUTH_APP_REDIRECT,
  AUTH_WEB_REDIRECT,
  'https://peakly.app/',
  'https://www.peakly.app/',
]);
function normalizeAuthRedirect(raw) {
  const value = String(raw || '').trim();
  if (AUTH_REDIRECTS.has(value)) return value;
  return AUTH_WEB_REDIRECT;
}
app.post('/api/auth/otp', async (req, res) => {
  const email = String(req.body?.email || '').trim();
  const requested = String(req.body?.redirectTo || '');
  const redirectTo = normalizeAuthRedirect(requested);
  if (!email.includes('@') || email.length < 5 || email.length > 200) {
    return res.status(400).json({ success: false, error: 'Enter a valid email' });
  }
  if (redirectTo !== requested) {
    console.log('[auth] replaced redirect with', redirectTo);
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, create_user: true, email_redirect_to: redirectTo }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      console.error('[auth] otp upstream', r.status);
      return res.status(502).json({ success: false, error: "Couldn't send the sign-in email. Try again in a moment." });
    }
    return res.json({ success: true });
  } catch (err) {
    console.error('[auth] otp', err.message);
    return res.status(502).json({ success: false, error: "Couldn't reach sign-in. Check your connection and try again." });
  }
});

// ─── GET /api/flights/latest ──────────────────────────────────────────────────
// Calls Travelpayouts v1/prices/latest
// Query params: origin (IATA), destination (IATA), period_type (month|year), one_way (bool)
// Response: { success, data: { [destination]: { [YYYY-MM]: { price } } }, found_at }
app.get('/api/flights/latest', async (req, res) => {
  const {
    origin,
    destination,
    period_type = 'month',
    one_way = 'true',
  } = req.query;

  if (!IATA_RE.test(origin || '') || !IATA_RE.test(destination || '')) {
    return res.status(400).json({ success: false, error: 'origin and destination must be 3-letter IATA codes' });
  }
  if (!['month', 'year'].includes(period_type)) {
    return res.status(400).json({ success: false, error: 'period_type must be month or year' });
  }

  const url = `https://api.travelpayouts.com/v1/prices/latest`
    + `?origin=${encodeURIComponent(origin)}`
    + `&destination=${encodeURIComponent(destination)}`
    + `&period_type=${encodeURIComponent(period_type)}`
    + `&one_way=${encodeURIComponent(one_way)}`
    + `&currency=usd`
    + `&token=${TOKEN}`;

  try {
    const { status, json } = await fetchJson(url);

    if (status === 429) {
      return res.status(429).json({ success: false, error: 'Rate limited by upstream' });
    }
    if (status >= 500) {
      return res.status(502).json({ success: false, error: 'Upstream server error' });
    }
    if (!json.success) {
      return res.status(502).json({ success: false, error: 'Upstream returned failure', upstream: json });
    }

    // Reshape: array → { [destination]: { [YYYY-MM]: { price } } }
    // v1/prices/latest returns: { success, data: [ { origin, destination, price, depart_date, ... } ] }
    const prices = Array.isArray(json.data) ? json.data : [];
    const byMonth = {};
    for (const entry of prices) {
      if (typeof entry.price !== 'number' || entry.price <= 0) continue;
      const dateKey = (entry.depart_date || '').slice(0, 7); // YYYY-MM
      if (!dateKey) continue;
      if (!byMonth[dateKey] || entry.price < byMonth[dateKey].price) {
        byMonth[dateKey] = {
          price: entry.price,
          depart_date: entry.depart_date,
          number_of_changes: entry.number_of_changes,
          found_at: entry.found_at,
        };
      }
    }

    return res.json({
      success: true,
      data: { [destination]: byMonth },
      found_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[/api/flights/latest] error:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ─── Open-Meteo proxy with shared cache ──────────────────────────────────────
// Without this, every cold-start user fetches ~150 venues × 2 calls (weather +
// marine for beach) directly against Open-Meteo. A Reddit spike means N×300
// fetches with no cross-user reuse. Shared in-memory cache here means the
// hot fetch happens once per (lat,lon) per 2hr window — N users → 1 upstream.
//
// Coords are rounded to 2 decimals (~1.1km grid) to share cache across nearby
// venues without losing meaningful resolution. TTL 2 hours matches client.
// Cache evicts oldest entry on overflow; cap is generous for 150-venue catalog.
const WX_TTL_MS = 2 * 60 * 60 * 1000;
const WX_CACHE_MAX = 4000;
const _wxCache = new Map(); // key → { data, ts }
const WX_CACHE_FILE = process.env.WX_CACHE_PATH || path.join(__dirname, 'wx-cache.json');

function _saveCacheToDisk() {
  try {
    const obj = {};
    for (const [k, v] of _wxCache.entries()) obj[k] = v;
    fs.writeFileSync(WX_CACHE_FILE, JSON.stringify(obj), 'utf8');
  } catch (e) { console.error('[wx-cache] save failed:', e.message); }
}

function _loadCacheFromDisk() {
  try {
    const raw = fs.readFileSync(WX_CACHE_FILE, 'utf8');
    const data = JSON.parse(raw);
    const now = Date.now();
    let loaded = 0;
    for (const [k, v] of Object.entries(data)) {
      if (v && v.ts && (now - v.ts) < WX_TTL_MS) { _wxCache.set(k, v); loaded++; }
    }
    console.log(`[wx-cache] loaded ${loaded} warm entries from disk`);
  } catch (e) { if (e.code !== 'ENOENT') console.error('[wx-cache] load failed:', e.message); }
}
_loadCacheFromDisk();

const COORD_RE = /^-?\d{1,3}(\.\d+)?$/;

function _wxCacheGet(key) {
  const entry = _wxCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > WX_TTL_MS) { _wxCache.delete(key); return null; }
  return entry.data;
}
function _wxCacheSet(key, data) {
  if (_wxCache.size >= WX_CACHE_MAX) {
    // Evict oldest entry (Map preserves insertion order)
    const firstKey = _wxCache.keys().next().value;
    if (firstKey) _wxCache.delete(firstKey);
  }
  _wxCache.set(key, { data, ts: Date.now() });
}

// In-flight request dedupe: 1000 simultaneous users hitting the same uncached
// (lat,lon) shouldn't trigger 1000 upstream calls. Coalesce to one.
const _wxInflight = new Map(); // key → Promise
// Open-Meteo 429s when too many requests are in flight. Four at a time.
let _omSlots = 0;
const _omMax = 4;
const _omWait = [];
function _omAcquire() {
  return new Promise(resolve => {
    if (_omSlots < _omMax) { _omSlots++; resolve(); }
    else _omWait.push(resolve);
  });
}
function _omRelease() {
  if (_omWait.length) _omWait.shift()();
  else _omSlots = Math.max(0, _omSlots - 1);
}

function _round2(s) {
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(2);
}

async function _proxyWeather(req, res, kind) {
  const { lat, lon } = req.query;
  if (!COORD_RE.test(lat || '') || !COORD_RE.test(lon || '')) {
    return res.status(400).json({ success: false, error: 'lat and lon required, decimal degrees' });
  }
  const latR = _round2(lat), lonR = _round2(lon);
  if (latR == null || lonR == null) {
    return res.status(400).json({ success: false, error: 'lat/lon must parse as numbers' });
  }
  const cacheKey = `${kind}_${latR}_${lonR}`;
  const cached = _wxCacheGet(cacheKey);
  if (cached) {
    res.setHeader('X-Peakly-Cache', 'hit');
    return res.json({ success: true, data: cached, cached: true });
  }

  // Coalesce in-flight fetches for the same (lat,lon)
  let inflight = _wxInflight.get(cacheKey);
  if (!inflight) {
    inflight = (async () => {
      const url = kind === 'weather'
        ? `https://api.open-meteo.com/v1/forecast?latitude=${latR}&longitude=${lonR}`
          + `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,`
          + `snow_depth_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,`
          + `uv_index_max,weather_code,precipitation_probability_max,sunshine_duration,`
          + `rain_sum,showers_sum,relative_humidity_2m_max,cloud_cover_max`
          + `&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=14&timezone=auto`
        : `https://marine-api.open-meteo.com/v1/marine?latitude=${latR}&longitude=${lonR}`
          + `&daily=wave_height_max,swell_wave_height_max,swell_wave_period_max,`
          + `swell_wave_direction_dominant,sea_surface_temperature_max`
          + `&forecast_days=7&timezone=auto`;
      await _omAcquire();
      let status, json;
      try {
        ({ status, json } = await fetchJson(url));
        if (status === 429) {
          await new Promise(r => setTimeout(r, 1200));
          ({ status, json } = await fetchJson(url));
        }
      } finally {
        _omRelease();
      }
      if (status === 429 || status >= 500 || (json && json.error)) {
        throw new Error(`upstream ${status} ${json?.reason || ''}`);
      }
      _wxCacheSet(cacheKey, json);
      return json;
    })().finally(() => _wxInflight.delete(cacheKey));
    _wxInflight.set(cacheKey, inflight);
  }

  try {
    const data = await inflight;
    res.setHeader('X-Peakly-Cache', 'miss');
    return res.json({ success: true, data, cached: false });
  } catch (err) {
    console.error(`[/api/${kind}] error:`, err.message);
    return res.status(502).json({ success: false, error: err.message });
  }
}

app.get('/api/weather', (req, res) => _proxyWeather(req, res, 'weather'));
app.get('/api/marine',  (req, res) => _proxyWeather(req, res, 'marine'));
app.get('/api/snow', (req, res) => {
  const snap = snow.snapshot();
  res.json({ success: true, fetchedAt: snap.fetchedAt, coverage: snap.coverage, reports: snap.reports });
});
app.get('/api/forecast', (req, res) => {
  const snap = forecast.snapshot();
  if (!snap.fetchedAt) {
    return res.status(503).json({ success: false, error: 'forecast not ready' });
  }
  const mountains = forecast.mountainCoverage(snow.snapshot().reports);
  res.json({
    success: true,
    fetchedAt: snap.fetchedAt,
    coverage: { ...snap.coverage, skiNeither: mountains.neither },
    ski: snap.ski,
    beach: snap.beach,
  });
});

// ─── Strike-alert polling worker + APNS push delivery ───────────────────────
// 30-min poll cycle (configurable via ALERT_POLL_MINUTES). For each alert,
// fetch weather (reusing _wxCache) + flight price (reusing /api/flights
// internals). When conditions hit user's targetScore AND price is within
// maxPrice, fire APNS push. Anti-spam: same alert won't refire within 6h.
//
// Scoring on server is a *heuristic* match — the canonical engine lives in
// app.jsx (scoreVenue / scoreWeekend). We don't extract here to stay lean
// pre-launch; instead the heuristic errs conservative (only fires when
// conditions clearly hit). False negatives over false positives.

const ALERT_POLL_MINUTES = Number(process.env.ALERT_POLL_MINUTES) || 30;
const ALERT_REFIRE_COOLDOWN_HOURS = 6;

// Heuristic match: returns true when conditions look firing-enough to warrant
// the push. Conservative thresholds — only the obvious cases fire.
function alertMatches(alert, weather, flightPrice) {
  if (!weather?.daily) return false;
  const d = weather.daily;
  // Look at days 0..3 (Fri/Sat/Sun/Mon equivalent) for any day that hits target
  const days = Math.min(4, d.temperature_2m_max?.length || 0);

  let bestScore = 0;
  for (let i = 0; i < days; i++) {
    let s = 50;
    const tempMax  = d.temperature_2m_max?.[i] ?? 60;
    const precip   = d.precipitation_sum?.[i] ?? 0;
    const wCode    = d.weather_code?.[i] ?? 0;
    const wind     = d.wind_speed_10m_max?.[i] ?? 0;
    const sunHrs   = (d.sunshine_duration?.[i] || 0) / 3600;
    const uv       = d.uv_index_max?.[i] ?? 0;
    const snowDep  = d.snow_depth_max?.[i] ?? 0;
    const snowFall = d.snowfall_sum?.[i] ?? 0;

    if (alert.venueCategory === 'skiing') {
      if (snowFall >= 8 && tempMax < 32) s = 92;          // fresh powder, cold
      else if (snowDep >= 1.0 && tempMax < 36) s = 88;    // good base, cold
      else if (snowDep >= 0.5 && tempMax < 36) s = 80;    // packed
      else if (snowDep >= 0.3) s = 65;                    // thin
      else s = 30;                                        // poor
      if (wCode >= 95) s -= 22;                           // thunderstorms
      if (wCode === 66 || wCode === 67) s -= 28;          // freezing rain
      if (wind > 35) s -= 15;
    } else if (alert.venueCategory === 'beach') {
      const sunny = wCode <= 1;
      if (sunny && uv >= 8 && sunHrs >= 10 && tempMax >= 75 && tempMax <= 92) s = 94;
      else if (sunny && uv >= 6 && tempMax >= 75) s = 85;
      else if (uv >= 5 && tempMax >= 72) s = 70;
      else if (tempMax >= 68) s = 55;
      else s = 35;
      if (precip > 2) s -= 22;
      if (wind > 22) s -= 12;
      if (wCode >= 95) s -= 25;
    }
    if (s > bestScore) bestScore = s;
  }

  const conditionOK = alert.targetScore == null || bestScore >= alert.targetScore;
  const priceOK     = alert.maxPrice    == null || flightPrice == null || flightPrice <= alert.maxPrice;
  return conditionOK && priceOK;
}

// ─── APNS HTTP/2 sender (no deps — native fetch + JWT via crypto) ────────────
// Uses Apple's token-based authentication (.p8 key + JWT). Token cached for
// 50 min (Apple recommends ≤1h). Requires env: APNS_KEY_ID, APNS_TEAM_ID,
// APNS_BUNDLE_ID, APNS_KEY_PATH (path to .p8 file). APNS_PROD=true switches
// to production endpoint (default sandbox during dev).
let _apnsTokenCache = { token: null, generatedAt: 0 };

function _apnsConfigured() {
  return !!(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_BUNDLE_ID && process.env.APNS_KEY_PATH);
}

function _signApnsJwt() {
  const now = Math.floor(Date.now() / 1000);
  if (_apnsTokenCache.token && (now - _apnsTokenCache.generatedAt) < 50 * 60) {
    return _apnsTokenCache.token;
  }
  const keyPem = fs.readFileSync(process.env.APNS_KEY_PATH, 'utf8');
  const header = { alg: 'ES256', kid: process.env.APNS_KEY_ID, typ: 'JWT' };
  const payload = { iss: process.env.APNS_TEAM_ID, iat: now };
  const b64url = (s) => Buffer.from(s).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const headerB64 = b64url(JSON.stringify(header));
  const payloadB64 = b64url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  // ES256 for JWT requires the raw R‖S concatenation (IEEE P1363, 64 bytes).
  // Node's default for EC keys is DER/ASN.1, which Apple rejects with
  // 403 InvalidProviderToken — silently, and only once you're live.
  const signature = crypto.createSign('SHA256')
    .update(signingInput)
    .sign({ key: keyPem, dsaEncoding: 'ieee-p1363' });
  const sigB64 = signature.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const jwt = `${signingInput}.${sigB64}`;
  _apnsTokenCache = { token: jwt, generatedAt: now };
  return jwt;
}

async function firePush(alert, payload = {}) {
  if (!alert.pushToken) return { ok: false, reason: 'no_token' };
  if (alert.pushPlatform !== 'ios' && alert.pushPlatform !== 'capacitor') return { ok: false, reason: 'unsupported_platform' };
  if (!_apnsConfigured()) return { ok: false, reason: 'apns_not_configured' };

  const jwt = _signApnsJwt();
  const isProd = process.env.APNS_PROD === 'true';
  const host = isProd ? 'api.push.apple.com' : 'api.sandbox.push.apple.com';
  const url = `https://${host}/3/device/${alert.pushToken}`;

  const body = {
    aps: {
      alert: {
        title: payload.test ? 'Peakly · Test alert' : 'Peakly · Conditions firing',
        body: payload.test
          ? 'Push delivery is wired. Real alerts fire when conditions hit your target.'
          : `Score ${payload.score || ''}${payload.price ? ` · Flight $${payload.price}` : ''}`,
      },
      badge: 1,
      sound: 'default',
    },
    peakly: {
      venueId: alert.venueId,
      score: payload.score || null,
      price: payload.price || null,
    },
  };

  // APNs is HTTP/2-ONLY. Node's global fetch (undici) speaks HTTP/1.1, so the
  // previous implementation could never connect — it failed at the protocol
  // layer before any token was even evaluated. Use the built-in http2 module.
  return _apnsPost(host, `/3/device/${alert.pushToken}`, jwt, body);
}

/** One-shot HTTP/2 POST to APNs. No deps; connection closed after each send. */
function _apnsPost(host, path, jwt, body) {
  return new Promise((resolve) => {
    let client;
    let settled = false;
    const done = (r) => {
      if (settled) return;
      settled = true;
      try { client && client.close(); } catch {}
      resolve(r);
    };

    try {
      client = http2.connect(`https://${host}`);
    } catch (err) {
      return resolve({ ok: false, reason: `http2_connect_error: ${err.message}` });
    }
    client.on('error', (err) => done({ ok: false, reason: `http2_error: ${err.message}` }));

    const payload = Buffer.from(JSON.stringify(body));
    const req = client.request({
      ':method': 'POST',
      ':path': path,
      'authorization': `bearer ${jwt}`,
      'apns-topic': process.env.APNS_BUNDLE_ID,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'content-type': 'application/json',
      'content-length': payload.length,
    });
    req.setTimeout(10000, () => { try { req.close(); } catch {} done({ ok: false, reason: 'apns_timeout' }); });

    let status = 0, chunks = '';
    req.on('response', (headers) => { status = headers[':status']; });
    req.on('data', (d) => { chunks += d; });
    req.on('error', (err) => done({ ok: false, reason: `apns_stream_error: ${err.message}` }));
    req.on('end', () => {
      if (status === 200) return done({ ok: true, status: 200 });
      // APNs returns {"reason":"BadDeviceToken"} etc — surface it verbatim.
      done({ ok: false, status, reason: chunks || `status_${status}` });
    });

    req.end(payload);
  });
}

// ─── Polling worker ──────────────────────────────────────────────────────────
let _pollStats = { lastRunAt: null, alertsChecked: 0, pushesFired: 0, errors: 0 };

async function checkAlerts() {
  _pollStats.lastRunAt = new Date().toISOString();
  const now = Date.now();
  const cooldownMs = ALERT_REFIRE_COOLDOWN_HOURS * 3600 * 1000;

  // Group alerts by venue so we fetch weather once per unique (lat,lon)
  const byVenue = new Map();
  for (const [alertId, alert] of _alerts) {
    if (!alert.enabled) continue;
    if (alert.venueLat == null || alert.venueLon == null) continue;
    const key = `${alert.venueLat.toFixed(2)}_${alert.venueLon.toFixed(2)}`;
    if (!byVenue.has(key)) byVenue.set(key, { lat: alert.venueLat, lon: alert.venueLon, ap: alert.venueAp, alerts: [] });
    byVenue.get(key).alerts.push(alert);
  }

  for (const { lat, lon, ap, alerts } of byVenue.values()) {
    try {
      // Reuse the proxy's own /api/weather cache via direct call to the cache
      const cacheKey = `weather_${lat.toFixed(2)}_${lon.toFixed(2)}`;
      let weather = _wxCacheGet(cacheKey);
      if (!weather) {
        // Cache miss — fetch fresh
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`
          + `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,`
          + `snow_depth_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,`
          + `uv_index_max,weather_code,precipitation_probability_max,sunshine_duration,`
          + `rain_sum,showers_sum,relative_humidity_2m_max,cloud_cover_max`
          + `&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=14&timezone=auto`;
        const { status, json } = await fetchJson(url);
        if (status === 200 && json) { _wxCacheSet(cacheKey, json); weather = json; }
      }

      for (const alert of alerts) {
        _pollStats.alertsChecked++;
        alert.lastChecked = new Date().toISOString();

        // Cooldown — don't refire too quickly
        if (alert.lastFiredAt && (now - new Date(alert.lastFiredAt).getTime()) < cooldownMs) continue;

        // We don't fetch flight price per-alert in this iteration to keep upstream
        // load light; treat maxPrice as advisory only when no flight data available
        const flightPrice = null;
        if (alertMatches(alert, weather, flightPrice)) {
          const result = await firePush(alert, { score: alert.targetScore || 85, price: alert.maxPrice });
          if (result.ok) {
            alert.lastFiredAt = new Date().toISOString();
            _pollStats.pushesFired++;
            console.log(`[poll] fired alert ${alert.alertId} venue=${alert.venueId}`);
          } else {
            _pollStats.errors++;
            console.warn(`[poll] push failed ${alert.alertId}: ${result.reason}`);
          }
        }
      }
    } catch (err) {
      _pollStats.errors++;
      console.error('[poll] venue error:', err.message);
    }
  }
}

// Start the poller — interval clamped to 5 min minimum to avoid runaway upstream traffic
const _pollIntervalMs = Math.max(5, ALERT_POLL_MINUTES) * 60 * 1000;
setInterval(() => { checkAlerts().catch(e => console.error('[poll] uncaught:', e.message)); }, _pollIntervalMs);
console.log(`[poll] strike-alert worker starting; interval=${ALERT_POLL_MINUTES}min, apns=${_apnsConfigured() ? 'configured' : 'NOT configured'}, test_endpoint=${process.env.ALERTS_TEST_ENABLED === 'true' ? 'enabled' : 'disabled'}`);

// ─── POST /api/alerts ─────────────────────────────────────────────────────────
// Register a push notification alert. Server polls every 30 min and fires APNS
// push when conditions match. Client must send lat/lon/category/ap so server
// can fetch upstream weather + flights without a duplicate venue lookup table.
// Body: { alertId, userId, venueId, venueLat, venueLon, venueAp, venueCategory,
//         sport, targetScore, maxPrice, pushToken, pushPlatform }
const _alerts = new Map();
const ALERTS_MAX = 10000;

app.post('/api/alerts', (req, res) => {
  const body = req.body || {};
  const {
    alertId, venueId, venueLat, venueLon, venueAp, venueCategory,
    sport, targetScore, maxPrice, pushToken, pushPlatform,
    homeAirport,
  } = body;
  const lat = venueLat;
  const lon = venueLon;

  if (typeof alertId !== 'string' || alertId.length === 0 || alertId.length > 128) {
    return res.status(400).json({ success: false, error: 'alertId must be a string of 1-128 chars' });
  }
  if (venueId !== undefined && (typeof venueId !== 'string' || venueId.length > 128)) {
    return res.status(400).json({ success: false, error: 'venueId must be a string of ≤128 chars' });
  }
  if (targetScore !== undefined && (typeof targetScore !== 'number' || targetScore < 0 || targetScore > 100)) {
    return res.status(400).json({ success: false, error: 'targetScore must be a number 0-100' });
  }
  if (maxPrice !== undefined && (typeof maxPrice !== 'number' || maxPrice < 0 || maxPrice > 100000)) {
    return res.status(400).json({ success: false, error: 'maxPrice must be a number 0-100000' });
  }
  if (lat !== undefined && (typeof lat !== 'number' || lat < -90 || lat > 90)) {
    return res.status(400).json({ success: false, error: 'lat must be a number between -90 and 90' });
  }
  if (lon !== undefined && (typeof lon !== 'number' || lon < -180 || lon > 180)) {
    return res.status(400).json({ success: false, error: 'lon must be a number between -180 and 180' });
  }
  if (_alerts.size >= ALERTS_MAX && !_alerts.has(alertId)) {
    return res.status(503).json({ success: false, error: 'Alert capacity reached' });
  }

  const record = {
    alertId,
    venueId:       venueId || null,
    venueLat:      typeof venueLat === 'number' ? venueLat : null,
    venueLon:      typeof venueLon === 'number' ? venueLon : null,
    venueAp:       typeof venueAp === 'string' && IATA_RE.test(venueAp) ? venueAp : null,
    venueCategory: typeof venueCategory === 'string' ? venueCategory.slice(0, 16) : null,
    homeAirport:   typeof homeAirport === 'string' && IATA_RE.test(homeAirport) ? homeAirport : null,
    sport:         typeof sport === 'string' ? sport.slice(0, 32) : null,
    targetScore:   targetScore ?? null,
    maxPrice:      maxPrice ?? null,
    pushToken:     typeof pushToken === 'string' ? pushToken.slice(0, 512) : null,
    pushPlatform:  typeof pushPlatform === 'string' ? pushPlatform.slice(0, 16) : null,
    registeredAt:  new Date().toISOString(),
    lastChecked:   null,
    lastFiredAt:   null,
    enabled:       true,
  };
  // Ownership check. The API is unauthenticated by design (no user accounts on
  // the alerts path), so the random alertId acts as a capability token: holding
  // it proves ownership. What we must still prevent is someone who learns an id
  // re-POSTing it with THEIR push token to hijack the delivery target.
  const existing = _alerts.get(alertId);
  if (existing && existing.pushToken && record.pushToken && existing.pushToken !== record.pushToken) {
    return res.status(409).json({ success: false, error: 'alertId already registered to a different device' });
  }

  _alerts.set(alertId, record);

  console.log(`[/api/alerts] registered alert ${alertId} for platform=${pushPlatform || 'web'} venue=${venueId || 'any'}`);

  return res.status(201).json({
    success: true,
    id: alertId,
    message: `Alert registered. Conditions checked every ${ALERT_POLL_MINUTES} minutes.`,
  });
});

// ─── POST /api/alerts/:alertId/test ───────────────────────────────────────────
// Test-fire an alert push immediately, bypassing the match check. For App Store
// reviewers + dev. Guarded by ALERTS_TEST_ENABLED=true env var (off in prod).
app.post('/api/alerts/:alertId/test', async (req, res) => {
  if (process.env.ALERTS_TEST_ENABLED !== 'true') {
    return res.status(404).json({ success: false, error: 'Test endpoint disabled' });
  }
  const record = _alerts.get(req.params.alertId);
  if (!record) return res.status(404).json({ success: false, error: 'Alert not found' });
  try {
    const result = await firePush(record, { score: 95, price: 0, test: true });
    return res.json({ success: true, delivered: result.ok, status: result.status, reason: result.reason || null });
  } catch (err) {
    console.error('[/api/alerts/:id/test] error:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/alerts/:alertId ─────────────────────────────────────────────────
// Check registration status of an alert
app.get('/api/alerts/:alertId', (req, res) => {
  const { alertId } = req.params;
  const record = _alerts.get(alertId);

  if (!record) {
    return res.status(404).json({ success: false, error: 'Alert not found' });
  }

  return res.json({
    success: true,
    alert: {
      id: alertId,
      registeredAt: record.registeredAt,
      lastChecked: record.lastChecked,
      fired: record.fired,
      enabled: record.enabled !== false,
    },
  });
});

// ─── DELETE /api/alerts/:alertId ──────────────────────────────────────────────
app.delete('/api/alerts/:alertId', (req, res) => {
  const { alertId } = req.params;
  if (!_alerts.has(alertId)) {
    return res.status(404).json({ success: false, error: 'Alert not found' });
  }
  _alerts.delete(alertId);
  return res.json({ success: true, message: 'Alert removed' });
});

// ─── POST /api/waitlist ───────────────────────────────────────────────────────
// Append an email signup to data/waitlist.jsonl on disk. Zero-cost email capture.
// Body: { email, source? }
const WAITLIST_PATH = process.env.WAITLIST_PATH || path.join(__dirname, 'data', 'waitlist.jsonl');
try { fs.mkdirSync(path.dirname(WAITLIST_PATH), { recursive: true }); } catch {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.post('/api/waitlist', (req, res) => {
  const { email, source } = req.body || {};
  if (typeof email !== 'string' || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ success: false, error: 'valid email required' });
  }
  const record = {
    email: email.trim().toLowerCase(),
    source: typeof source === 'string' ? source.slice(0, 64) : null,
    ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress,
    at: new Date().toISOString(),
  };
  try {
    fs.appendFileSync(WAITLIST_PATH, JSON.stringify(record) + '\n');
    return res.status(201).json({ success: true, message: "You're on the list." });
  } catch (err) {
    console.error('[/api/waitlist] write failed:', err.message);
    return res.status(500).json({ success: false, error: 'failed to save signup' });
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  const snowSnap = snow.snapshot();
  const fx = forecast.snapshot();
  const mountains = forecast.mountainCoverage(snowSnap.reports);
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    alerts: _alerts.size,
    wx_cache_size: _wxCache.size,
    // neither counts a mountain only when resort base, SNOTEL, and the
    // Open-Meteo model are all missing. model is the Open-Meteo row count.
    snow: { ...snowSnap.coverage, model: mountains.model, neither: mountains.neither },
    snow_fetched_at: snowSnap.fetchedAt,
    beaches: {
      beaches: fx.coverage.beaches,
      weather: fx.coverage.beachWeather,
      marine: fx.coverage.beachMarine,
      tides: fx.coverage.beachTides,
    },
    forecast_fetched_at: fx.fetchedAt,
    wx_inflight: _wxInflight.size,
    poll: _pollStats,
    apns: _apnsConfigured() ? 'configured' : 'unconfigured',
  });
});

// ─── Alert polling worker ─────────────────────────────────────────────────────
// Walks _alerts every 30 minutes, fetches Open-Meteo for each registered
// venue's coordinates, scores the next Fri–Mon weekend, and dispatches a push
// when score >= targetScore. Cooldown prevents re-firing within 24h.
//
// Scoring here is intentionally simpler than the in-app scoreWeekend: the goal
// is a triggering signal, not the full UX surface. Once a push lands, the user
// opens the app and sees the canonical score + confidence flag.

const POLL_INTERVAL_MS = 30 * 60 * 1000;
const FIRE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
let _lastPollAt = null;

/** Score a single forecast day (0-100). Category-aware: skiing or beach. */
function scoreDay(daily, idx, category) {
  const tMax = daily.temperature_2m_max?.[idx];
  const precip = daily.precipitation_sum?.[idx] ?? 0;
  const wind = daily.wind_speed_10m_max?.[idx] ?? 0;
  const snow = daily.snowfall_sum?.[idx] ?? 0;
  if (typeof tMax !== 'number') return null;

  if (category === 'skiing') {
    let s = 60;
    if (snow >= 5) s += 30;
    else if (snow >= 1) s += 12;
    if (precip > 5 && snow < 1) s -= 15; // rain on snow
    if (wind > 25) s -= 10;
    if (tMax > 5) s -= 8; // celsius — warm days melt snow
    return Math.max(0, Math.min(100, s));
  }
  // beach (default)
  let s = 40;
  if (tMax >= 28) s += 30;
  else if (tMax >= 24) s += 22;
  else if (tMax >= 20) s += 10;
  if (precip > 5) s -= 25;
  else if (precip > 1) s -= 10;
  if (wind > 25) s -= 15;
  else if (wind > 18) s -= 8;
  return Math.max(0, Math.min(100, s));
}

/** Score the next Fri–Mon window: best 2 consecutive days, capped at the smaller of the pair. */
function scoreWeekendDays(daily, category) {
  if (!daily?.time?.length) return null;
  const today = new Date();
  const dow = today.getUTCDay(); // 0=Sun..6=Sat
  const daysToFri = (5 - dow + 7) % 7;
  if (daysToFri + 3 >= daily.time.length) return null;
  const window = [];
  for (let i = 0; i < 4; i++) {
    const day = scoreDay(daily, daysToFri + i, category);
    if (day === null) return null;
    window.push(day);
  }
  let best = 0;
  for (let i = 0; i < 3; i++) best = Math.max(best, Math.min(window[i], window[i + 1]));
  return best;
}

/**
 * Pluggable push dispatch. Real APNs (iOS via Capacitor token), FCM (Android),
 * and web-push (VAPID) wiring lives here per platform. Until credentials are
 * provisioned, this logs the firing decision so deploys can verify the loop.
 */
async function dispatchPush(record, score) {
  console.log(
    `[push] FIRE alert=${record.alertId} venue=${record.venueId || '(any)'} ` +
    `sport=${record.sport} score=${score} target=${record.targetScore} ` +
    `platform=${record.pushPlatform || 'web'}`
  );
  // Future: switch on record.pushPlatform → call APNs / FCM / web-push libs.
  // The push token in record.pushToken is the per-device address.
}

async function pollAlertsOnce() {
  _lastPollAt = new Date().toISOString();
  if (_alerts.size === 0) return;
  const now = Date.now();
  let polled = 0;
  let fired = 0;
  for (const record of _alerts.values()) {
    if (record.enabled === false) continue;
    if (typeof record.lat !== 'number' || typeof record.lon !== 'number') continue;
    polled++;
    try {
      const url = `https://api.open-meteo.com/v1/forecast`
        + `?latitude=${record.lat}&longitude=${record.lon}`
        + `&daily=temperature_2m_max,precipitation_sum,wind_speed_10m_max,snowfall_sum`
        + `&timezone=auto&forecast_days=10`
        + `&temperature_unit=celsius&wind_speed_unit=mph`;
      const { status, json } = await fetchJson(url);
      if (status !== 200 || !json?.daily) continue;

      const score = scoreWeekendDays(json.daily, record.sport);
      record.lastChecked = new Date().toISOString();
      record.lastScore = score;
      if (score === null) continue;

      const target = typeof record.targetScore === 'number' ? record.targetScore : 85;
      const sinceFired = record.lastFiredAt
        ? now - new Date(record.lastFiredAt).getTime()
        : Infinity;

      if (score >= target && sinceFired > FIRE_COOLDOWN_MS) {
        record.fired = true;
        record.lastFiredAt = new Date().toISOString();
        fired++;
        await dispatchPush(record, score);
      }
    } catch (err) {
      console.warn(`[poll] alert ${record.alertId} fetch failed:`, err.message);
    }
  }
  if (polled) console.log(`[poll] checked ${polled} alerts, fired ${fired}`);
}

setInterval(() => {
  pollAlertsOnce().catch(err => console.error('[poll] uncaught:', err.message));
}, POLL_INTERVAL_MS);
// First poll 60s after startup so a fresh deploy doesn't wait a full window.
setTimeout(() => {
  pollAlertsOnce().catch(err => console.error('[poll] startup uncaught:', err.message));
}, 60 * 1000);

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '127.0.0.1', () => {
  console.log(`[proxy] Peakly proxy listening on 127.0.0.1:${PORT}`);
  snow.start();
  forecast.start();
});

// Persist wx cache every 5 minutes — survives pm2 restart (Open #23)
setInterval(_saveCacheToDisk, 5 * 60 * 1000);
