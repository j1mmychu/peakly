'use strict';

require('./log').install();

// Resort snow reports for the proxy.
//
// Two keyless sources, both checked live on 2026-12-14:
//
// 1. https://mtnpowder.com/feed/ — Alterra's own JSON (about 2.3 MB). For
//    resorts that publish numbers it has the base-depth range, the lift
//    count, and a LastUpdate. Empty shells (Alta, Jackson Hole, Mt Bachelor
//    on that date) are ignored, not treated as zero.
// 2. USDA NRCS SNOTEL via the AWDB REST API, no key. Snow depth at the
//    nearest station within 8 miles. This is a station measurement, never a
//    resort base, and it does not feed the thin-snow score cap.
//
// Liftie (liftie.info) answered 403 from a Cloudflare challenge, so it is
// not used. Commercial ski APIs were not signed up for.

const fs = require('fs');
const path = require('path');

const UA = 'Peakly/1.0 (+https://j1mmychu.github.io/peakly/; contact: jjciluzzi@gmail.com)';
const POWDER_URL = 'https://mtnpowder.com/feed/';
const STATIONS_URL = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/stations?stationTriplets=*:*:SNTL&activeOnly=true';
const DATA_URL = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data';
const REFRESH_MS = 2 * 60 * 60 * 1000;
const STATIONS_MS = 7 * 24 * 60 * 60 * 1000;
const SNOTEL_MAX_MILES = 8;
const SNOTEL_MAX_AGE_DAYS = 4;

const CACHE_FILE = process.env.SNOW_CACHE_PATH || path.join(__dirname, 'snow-cache.json');
const STATIONS_FILE = process.env.SNOTEL_STATIONS_PATH || path.join(__dirname, 'snotel-stations.json');
const VENUES = require('./ski-venues.json');

// Peakly id → MtnPowder resort name. "See" is an Ischgl satellite, not Zell am See.
const POWDER_NAME = {
  chamonix: 'Chamonix',
  aspen: 'Snowmass',
  alta: 'Alta',
  jacksonhole: 'Jackson Hole',
  mammoth: 'Mammoth Mountain',
  steamboat: 'Steamboat',
  sunvalley: 'Sun Valley',
  snowbasin: 'Snowbasin Resort',
  taos: 'Taos',
  abasin: 'Arapahoe Basin',
  sugarbush: 'Sugarbush',
  stratton: 'Stratton',
  alyeska: 'Alyeska',
  remarkables: 'The Remarkables',
  ischgl: 'Ischgl',
  kitzbuehel: 'Kitzbühel',
  'schweitzer-mtn': 'Schweitzer',
  'appi-kogen-s2': 'Appi Kogen Resort',
  'sun-peaks-resort-s17': 'Sun Peaks',
  'madarao-mountain-s22': 'Madarao',
  'thredbo-village-s23': 'Thredbo',
  'winter-park': 'Winter Park',
  'copper-mountain': 'Copper Mountain',
  'palisades-tahoe': 'Palisades Tahoe',
  snowbird: 'Snowbird',
  brighton: 'Brighton',
  solitude: 'Solitude',
  'deer-valley': 'Deer Valley',
  'crystal-mountain-wa': 'Crystal Mountain',
  'mt-bachelor': 'Mt Bachelor',
  killington: 'Killington',
  'loon-mountain': 'Loon Mountain',
  'sunday-river': 'Sunday River',
  sugarloaf: 'Sugarloaf',
  revelstoke: 'Revelstoke',
  'lake-louise': 'Lake Louise',
  'cypress-mountain': 'Cypress Mountain',
  zermatt: 'Zermatt Matterhorn',
  furano: 'Furano Ski Resort',
  'coronet-peak': 'Coronet Peak',
  'valle-nevado': 'Valle Nevado',
  'mt-hutt-nz': 'Mt Hutt',
  'big-sky-montana': 'Big Sky',
  'st-moritz-ch': 'St Moritz',
};

let _reports = {};
let _fetchedAt = null;
let _error = null;
let _refreshing = null;

function milesBetween(aLat, aLon, bLat, bLon) {
  const R = 3958.8;
  const rad = d => d * Math.PI / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function num(v) {
  if (v == null || v === '' || v === '--') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseBaseRange(text) {
  if (text == null) return null;
  const raw = String(text).trim();
  if (!raw || raw === '--') return null;
  const nums = raw.match(/\d+(?:\.\d+)?/g);
  if (!nums || !nums.length) return null;
  const vals = nums.map(Number);
  const low = Math.min(...vals);
  const high = Math.max(...vals);
  return { low, text: low === high ? String(low) : `${low}–${high}` };
}

function liftReport(resort) {
  const snow = resort.SnowReport || {};
  const summaryOpen = num(snow.TotalOpenLifts);
  const summaryTotal = num(snow.TotalLifts);
  let open = 0;
  let listed = 0;
  for (const area of resort.MountainAreas || []) {
    for (const lift of area.Lifts || []) {
      listed += 1;
      const status = String(lift.Status || '');
      if (/^(open|expected|scheduled)\b/i.test(status)) open += 1;
    }
  }
  // The daily summary is the number the resort publishes. Mammoth's summary
  // was 0/25 on the evening of Dec 13 while 22 chairs were "Expected" and 3
  // were "Closed" — the same 22 of 25 the resort page stated. Trust a
  // positive summary; otherwise trust the chair list.
  const at = (typeof snow.LastUpdate === 'string' && snow.LastUpdate) || (typeof resort.LastUpdate === 'string' && resort.LastUpdate) || null;
  if (summaryOpen > 0 && summaryTotal > 0) {
    return { open: summaryOpen, total: summaryTotal, at };
  }
  if (open > 0 && listed > 0) {
    return { open, total: listed, at };
  }
  if (summaryOpen === 0 && summaryTotal > 0 && open === 0) {
    return { open: 0, total: summaryTotal, at };
  }
  return null;
}

function powderReport(resort) {
  const snow = resort.SnowReport || {};
  const base = parseBaseRange(snow.SnowBaseRangeIn);
  const lifts = liftReport(resort);
  if (!base && !lifts) return null;
  const at = (base && snow.LastUpdate) || (lifts && lifts.at) || resort.LastUpdate || null;
  if (!at) return null;
  return {
    baseIn: base ? base.low : null,
    baseText: base ? base.text : null,
    baseSource: 'MtnPowder',
    baseReportedAt: base ? (snow.LastUpdate || at) : null,
    liftsOpen: lifts ? lifts.open : null,
    liftsTotal: lifts ? lifts.total : null,
    liftsSource: lifts ? 'MtnPowder' : null,
    liftsReportedAt: lifts ? lifts.at : null,
    powderName: resort.Name,
  };
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function getJson(url) {
  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (r.status === 429 || r.status === 403 || r.status === 504 || r.status >= 500) {
        throw new Error(`${r.status} ${url}`);
      }
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json();
    } catch (e) {
      lastErr = e;
      const limited = /429|403|504|timeout|AbortError/i.test(e.message || e.name || '');
      if (attempt < 3) await sleep(limited ? 4000 * (attempt + 1) : 1000 * (attempt + 1));
    }
  }
  throw lastErr;
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return null; }
}

async function loadStations() {
  const cached = readJson(STATIONS_FILE);
  if (cached && cached.ts && Date.now() - cached.ts < STATIONS_MS && Array.isArray(cached.stations)) {
    return cached.stations;
  }
  const stations = await getJson(STATIONS_URL);
  if (!Array.isArray(stations) || !stations.length) throw new Error('SNOTEL station list was empty');
  try { fs.writeFileSync(STATIONS_FILE, JSON.stringify({ ts: Date.now(), stations })); }
  catch (e) { console.error('[snow] station cache write failed:', e.message); }
  return stations;
}

function nearestStation(venue, stations) {
  if (!(venue.lon < -66 && venue.lat > 24 && venue.lat < 72)) return null;
  let best = null;
  let bestMi = SNOTEL_MAX_MILES;
  for (const s of stations) {
    if (typeof s.latitude !== 'number' || typeof s.longitude !== 'number') continue;
    const mi = milesBetween(venue.lat, venue.lon, s.latitude, s.longitude);
    if (mi < bestMi) { bestMi = mi; best = s; }
  }
  if (!best) return null;
  return { station: best, miles: Math.round(bestMi * 10) / 10 };
}

async function snotelDepths(triplets) {
  const out = new Map();
  const begin = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const end = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < triplets.length; i += 40) {
    const chunk = triplets.slice(i, i + 40);
    const url = `${DATA_URL}?stationTriplets=${encodeURIComponent(chunk.join(','))}&elements=SNWD&duration=DAILY&beginDate=${begin}&endDate=${end}`;
    const rows = await getJson(url);
    for (const row of rows || []) {
      const values = (row.data || []).flatMap(b => b.values || []);
      const latest = [...values].reverse().find(v => typeof v.value === 'number');
      if (!latest) continue;
      const age = (Date.now() - new Date(latest.date + 'T12:00:00Z').getTime()) / 86400000;
      if (age > SNOTEL_MAX_AGE_DAYS) continue;
      out.set(row.stationTriplet, { inches: latest.value, date: latest.date });
    }
  }
  return out;
}

function coverage(reports) {
  let resortBase = 0, resortLifts = 0, snotel = 0, both = 0, neither = 0;
  for (const v of VENUES) {
    const r = reports[v.id];
    const hasBase = r && typeof r.baseIn === 'number';
    const hasLifts = r && typeof r.liftsOpen === 'number';
    const hasSnotel = r && typeof r.snotelIn === 'number';
    if (hasBase) resortBase += 1;
    if (hasLifts) resortLifts += 1;
    if (hasSnotel) snotel += 1;
    if ((hasBase || hasLifts) && hasSnotel) both += 1;
    if (!hasBase && !hasLifts && !hasSnotel) neither += 1;
  }
  return { ski: VENUES.length, resortBase, resortLifts, snotel, neither };
}

async function refresh() {
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    const feed = await getJson(POWDER_URL);
    const byName = new Map((feed.Resorts || []).map(r => [r.Name, r]));
    const reports = {};
    for (const v of VENUES) {
      const name = POWDER_NAME[v.id];
      const resort = name ? byName.get(name) : null;
      const parsed = resort ? powderReport(resort) : null;
      if (parsed) reports[v.id] = { id: v.id, title: v.title, ...parsed };
    }
    const stations = await loadStations();
    const need = [];
    for (const v of VENUES) {
      if (reports[v.id] && typeof reports[v.id].baseIn === 'number') continue;
      const near = nearestStation(v, stations);
      if (!near) continue;
      need.push({ venue: v, near });
    }
    const depths = await snotelDepths([...new Set(need.map(n => n.near.station.stationTriplet))]);
    for (const { venue, near } of need) {
      const depth = depths.get(near.station.stationTriplet);
      if (!depth) continue;
      const row = reports[venue.id] || { id: venue.id, title: venue.title };
      row.snotelIn = depth.inches;
      row.snotelName = near.station.name;
      row.snotelMiles = near.miles;
      row.snotelAt = depth.date;
      row.snotelTriplet = near.station.stationTriplet;
      reports[venue.id] = row;
    }
    _reports = reports;
    _fetchedAt = new Date().toISOString();
    _error = null;
    try {
      fs.writeFileSync(CACHE_FILE, JSON.stringify({ fetchedAt: _fetchedAt, reports }));
    } catch (e) { console.error('[snow] cache write failed:', e.message); }
    const c = coverage(reports);
    console.log(`[snow] ${c.resortBase} resort bases, ${c.resortLifts} lift counts, ${c.snotel} SNOTEL depths, ${c.neither} with neither`);
    return snapshot();
  })().catch(e => {
    _error = e.message;
    // Keep the last good reports. A timeout or 403 must not blank the
    // mountain cards that already had a base depth.
    console.error('[snow] refresh failed, keeping last good:', e.message);
    throw e;
  }).finally(() => { _refreshing = null; });
  return _refreshing;
}

function loadDisk() {
  const cached = readJson(CACHE_FILE);
  if (cached && cached.reports && cached.fetchedAt) {
    _reports = cached.reports;
    _fetchedAt = cached.fetchedAt;
    console.log(`[snow] loaded ${Object.keys(_reports).length} cached reports from ${cached.fetchedAt}`);
  }
}

function snapshot() {
  return {
    fetchedAt: _fetchedAt,
    error: _error,
    coverage: coverage(_reports),
    reports: _reports,
  };
}

function start() {
  loadDisk();
  const age = _fetchedAt ? Date.now() - new Date(_fetchedAt).getTime() : Infinity;
  // Disk cache paints immediately. The first network refresh waits so it
  // does not collide with the forecast job on boot.
  const delay = _fetchedAt ? 3 * 60 * 1000 : 90 * 1000;
  if (age > REFRESH_MS) setTimeout(() => { refresh().catch(() => {}); }, delay);
  setInterval(() => { refresh().catch(() => {}); }, REFRESH_MS);
}

module.exports = { refresh, snapshot, start, POWDER_NAME, VENUES };

if (require.main === module) {
  refresh().then(s => {
    const ids = ['mammoth', 'alta', 'jacksonhole', 'deer-valley', 'mthood', 'mt-bachelor', 'palisades-tahoe'];
    for (const id of ids) console.log(id, JSON.stringify(s.reports[id] || null));
    console.log('coverage', s.coverage);
  }).catch(e => { console.error(e); process.exit(1); });
}
