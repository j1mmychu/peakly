'use strict';

require('./log').install();

// Open-Meteo forecasts for every ski and beach venue. No API key.
// Resort reports and SNOTEL stay in snow.js. This layer is the model:
// 7-day snowfall, modeled depth, and recent snow for mountains; weather,
// waves, swell, water temperature, and (US) NOAA tides for beaches.
// The cache is written to disk and refreshed every 2 hours. It never
// blocks the proxy from listening.

const https = require('https');
const fs = require('fs');
const path = require('path');

const SKI = require('./ski-venues.json');
const BEACH = require('./beach-venues.json');
const UA = 'Peakly/1.0 (+https://j1mmychu.github.io/peakly/; contact: jjciluzzi@gmail.com)';
const REFRESH_MS = 2 * 60 * 60 * 1000;
const CACHE_FILE = process.env.FORECAST_CACHE_PATH || path.join(__dirname, 'forecast-cache.json');
const TIDE_FILE = process.env.TIDE_STATIONS_PATH || path.join(__dirname, 'tide-stations.json');

const WX_DAILY = [
  'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'snowfall_sum',
  'snow_depth_max', 'wind_speed_10m_max', 'wind_gusts_10m_max', 'wind_direction_10m_dominant',
  'uv_index_max', 'weather_code', 'precipitation_probability_max', 'sunshine_duration',
  'rain_sum', 'showers_sum', 'relative_humidity_2m_max', 'cloud_cover_max',
].join(',');
const MARINE_DAILY = [
  'wave_height_max', 'swell_wave_height_max', 'swell_wave_period_max',
  'swell_wave_direction_dominant', 'sea_surface_temperature_max',
].join(',');

let _bundle = { ski: {}, beach: {} };
let _fetchedAt = null;
let _error = null;
let _refreshing = null;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      timeout: 45000,
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} ${text.slice(0, 180)}`));
        }
        try { resolve(JSON.parse(text)); }
        catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function localYmd(offsetSec) {
  const d = new Date(Date.now() + (offsetSec || 0) * 1000);
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

function localHourStamp(offsetSec) {
  const d = new Date(Date.now() + (offsetSec || 0) * 1000);
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}`;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function inchesFromCm(cm) {
  if (typeof cm !== 'number' || !Number.isFinite(cm)) return null;
  return round1(cm * 0.393701);
}

function inchesFromM(m) {
  if (typeof m !== 'number' || !Number.isFinite(m)) return null;
  return Math.round(m * 39.3701);
}

function sliceFromToday(daily, today) {
  const times = daily && daily.time;
  if (!Array.isArray(times) || !times.length) return null;
  let start = times.indexOf(today);
  if (start < 0) start = 0;
  const out = {};
  for (const key of Object.keys(daily)) {
    const arr = daily[key];
    out[key] = Array.isArray(arr) ? arr.slice(start, start + 10) : arr;
  }
  return { daily: out, start };
}

function hourValue(row, key, today) {
  const h = row.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h[key])) return null;
  const stamp = localHourStamp(row.utc_offset_seconds || 0);
  const idx = h.time.findIndex(t => typeof t === 'string' && t.startsWith(stamp));
  if (idx >= 0 && typeof h[key][idx] === 'number') return h[key][idx];
  let last = null;
  const end = today + 'T23';
  for (let i = 0; i < h.time.length; i++) {
    if (h.time[i] <= end && typeof h[key][i] === 'number') last = h[key][i];
  }
  return last;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function omMulti(base, venues, query) {
  const out = new Map();
  async function one(slice) {
    const url = `${base}?latitude=${slice.map(v => v.lat).join(',')}&longitude=${slice.map(v => v.lon).join(',')}&${query}`;
    let lastErr = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const json = await getJson(url);
        const rows = Array.isArray(json) ? json : [json];
        if (rows.length !== slice.length) throw new Error(`row count ${rows.length} != ${slice.length}`);
        rows.forEach((row, idx) => {
          if (row && !row.error) out.set(slice[idx].id, row);
        });
        return;
      } catch (e) {
        lastErr = e;
        const limited = /429|limit|504|timeout/i.test(e.message);
        const wait = limited ? 20000 * (attempt + 1) : 800 * (attempt + 1);
        if (attempt < 3) await sleep(wait);
      }
    }
    // A bad coordinate should not drop the rest of the chunk.
    if (slice.length > 1 && lastErr && !/429|limit/i.test(lastErr.message)) {
      const mid = Math.ceil(slice.length / 2);
      await one(slice.slice(0, mid));
      await one(slice.slice(mid));
      return;
    }
    console.error(`[forecast] chunk of ${slice.length} failed: ${lastErr && lastErr.message}`);
  }
  const CHUNK = 40;
  for (let i = 0; i < venues.length; i += CHUNK) {
    if (i > 0) await sleep(900);
    await one(venues.slice(i, i + CHUNK));
  }
  return out;
}

function haversineMi(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function inNoaaRegion(v) {
  // CONUS, Alaska, Hawaii, Puerto Rico, USVI. NOAA has no stations elsewhere.
  if (v.lat >= 24 && v.lat <= 50 && v.lon <= -66 && v.lon >= -125) return true;
  if (v.lat >= 51 && v.lat <= 72 && v.lon <= -130 && v.lon >= -170) return true;
  if (v.lat >= 18 && v.lat <= 23 && v.lon <= -154 && v.lon >= -161) return true;
  if (v.lat >= 17 && v.lat <= 19 && v.lon <= -64 && v.lon >= -68) return true;
  return false;
}

async function loadTideStations() {
  const cached = readJson(TIDE_FILE);
  if (cached && Array.isArray(cached.stations) && cached.fetchedAt
      && Date.now() - new Date(cached.fetchedAt).getTime() < 14 * 86400000) {
    return cached.stations;
  }
  const raw = await getJson('https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions');
  const stations = (raw.stations || []).map(s => ({
    id: String(s.id), name: s.name, lat: Number(s.lat), lng: Number(s.lng),
  })).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  try {
    fs.writeFileSync(TIDE_FILE, JSON.stringify({ fetchedAt: new Date().toISOString(), stations }));
  } catch (e) { console.error('[forecast] tide station cache failed:', e.message); }
  return stations;
}

function ymdCompact(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

async function tidePredictions(stationId) {
  const url = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter'
    + `?product=predictions&application=peakly&begin_date=${ymdCompact(0)}&end_date=${ymdCompact(1)}`
    + `&datum=MLLW&station=${encodeURIComponent(stationId)}&time_zone=lst_ldt&units=english&interval=hilo&format=json`;
  const json = await getJson(url);
  return (json.predictions || []).slice(0, 6).map(p => ({
    t: p.t,
    ft: Number(p.v),
    type: p.type,
  })).filter(p => Number.isFinite(p.ft));
}

async function mapLimit(items, n, fn) {
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  }
  const workers = Math.min(n, items.length);
  await Promise.all(Array.from({ length: workers }, worker));
}

function sum(arr) {
  return (arr || []).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
}

async function refresh() {
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    const skiRows = await omMulti(
      'https://api.open-meteo.com/v1/forecast',
      SKI,
      `daily=${WX_DAILY}&hourly=snow_depth,freezing_level_height&past_days=3&forecast_days=10`
        + '&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph'
    );
    const beachWx = await omMulti(
      'https://api.open-meteo.com/v1/forecast',
      BEACH,
      `daily=${WX_DAILY}&forecast_days=10&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph`
    );
    const beachMar = await omMulti(
      'https://marine-api.open-meteo.com/v1/marine',
      BEACH,
      `daily=${MARINE_DAILY}&forecast_days=7&timezone=auto`
    );

    const ski = {};
    for (const v of SKI) {
      const row = skiRows.get(v.id);
      if (!row || !row.daily) continue;
      const today = localYmd(row.utc_offset_seconds || 0);
      const sliced = sliceFromToday(row.daily, today);
      if (!sliced) continue;
      const pastSnow = (row.daily.snowfall_sum || []).slice(0, sliced.start);
      const snow24 = pastSnow.length ? pastSnow[pastSnow.length - 1] : 0;
      const snow72 = sum(pastSnow);
      const snow7 = sum((sliced.daily.snowfall_sum || []).slice(0, 7));
      const depthM = hourValue(row, 'snow_depth', today);
      const depthDaily = sliced.daily.snow_depth_max && sliced.daily.snow_depth_max[0];
      const depth = typeof depthM === 'number' ? depthM : (typeof depthDaily === 'number' ? depthDaily : null);
      const freeze = hourValue(row, 'freezing_level_height', today);
      ski[v.id] = {
        id: v.id,
        elevationM: typeof row.elevation === 'number' ? Math.round(row.elevation) : null,
        modelDepthIn: inchesFromM(depth),
        modelSnow24In: inchesFromCm(typeof snow24 === 'number' ? snow24 : 0),
        modelSnow72In: inchesFromCm(snow72),
        modelSnow7dIn: inchesFromCm(snow7),
        freezingLevelM: typeof freeze === 'number' ? Math.round(freeze) : null,
        modelAt: today,
        modelSource: 'Open-Meteo',
        daily: sliced.daily,
      };
    }

    const beach = {};
    for (const v of BEACH) {
      const wx = beachWx.get(v.id);
      const mar = beachMar.get(v.id);
      if (!wx && !mar) continue;
      let daily = null;
      if (wx && wx.daily) {
        daily = sliceFromToday(wx.daily, localYmd(wx.utc_offset_seconds || 0));
        daily = daily && daily.daily;
      }
      let marine = null;
      if (mar && mar.daily) {
        marine = sliceFromToday(mar.daily, localYmd(mar.utc_offset_seconds || 0));
        marine = marine && marine.daily;
      }
      beach[v.id] = {
        id: v.id,
        elevationM: wx && typeof wx.elevation === 'number' ? Math.round(wx.elevation) : null,
        daily,
        marine,
      };
    }

    // A pin on the sand can sit in a marine cell with water temperature and
    // no wave grid. Step a few kilometers and keep the first cell that has waves.
    const waveOffsets = [[0.06, 0], [-0.06, 0], [0, 0.06], [0, -0.06], [0.08, 0.08], [-0.08, 0.08], [0.08, -0.08], [-0.08, -0.08]];
    for (const [dLat, dLon] of waveOffsets) {
      const still = BEACH.filter(v => beach[v.id] && !hasMarine(beach[v.id]));
      if (!still.length) break;
      const shifted = still.map(v => ({
        id: v.id,
        lat: Math.round((v.lat + dLat) * 10000) / 10000,
        lon: Math.round((v.lon + dLon) * 10000) / 10000,
      }));
      const rows = await omMulti(
        'https://marine-api.open-meteo.com/v1/marine',
        shifted,
        `daily=${MARINE_DAILY}&forecast_days=7&timezone=auto`
      );
      for (const v of still) {
        const row = rows.get(v.id);
        if (!row || !row.daily) continue;
        const sliced = sliceFromToday(row.daily, localYmd(row.utc_offset_seconds || 0));
        const marine = sliced && sliced.daily;
        if (marine && Array.isArray(marine.wave_height_max) && marine.wave_height_max.some(n => typeof n === 'number')) {
          beach[v.id].marine = marine;
        }
      }
    }

    let tideHits = 0;
    try {
      const stations = await loadTideStations();
      const pairs = [];
      for (const v of BEACH) {
        if (!beach[v.id] || !inNoaaRegion(v)) continue;
        let best = null;
        for (const s of stations) {
          const mi = haversineMi(v.lat, v.lon, s.lat, s.lng);
          if (mi > 30) continue;
          if (!best || mi < best.mi) best = { s, mi };
        }
        if (best) pairs.push({ id: v.id, station: best.s, miles: round1(best.mi) });
      }
      const unique = [...new Map(pairs.map(p => [p.station.id, p.station])).values()];
      const byStation = new Map();
      await mapLimit(unique, 4, async (s) => {
        try { byStation.set(s.id, await tidePredictions(s.id)); }
        catch (e) { /* a missing station must not drop the marine forecast */ }
      });
      for (const p of pairs) {
        const predictions = byStation.get(p.station.id);
        if (!predictions || !predictions.length) continue;
        beach[p.id].tide = {
          station: p.station.name,
          stationId: p.station.id,
          miles: p.miles,
          source: 'NOAA CO-OPS',
          datum: 'MLLW',
          predictions,
        };
        tideHits += 1;
      }
    } catch (e) {
      console.error('[forecast] tides skipped:', e.message);
    }

    // A rate-limit on this pass must not erase a venue that already had a forecast.
    for (const v of SKI) {
      if (!ski[v.id] && _bundle.ski[v.id]) ski[v.id] = _bundle.ski[v.id];
    }
    for (const v of BEACH) {
      const prev = _bundle.beach[v.id];
      if (!beach[v.id] && prev) { beach[v.id] = prev; continue; }
      if (beach[v.id] && prev) {
        if (!beach[v.id].daily && prev.daily) beach[v.id].daily = prev.daily;
        if (!hasMarine(beach[v.id]) && hasMarine(prev)) beach[v.id].marine = prev.marine;
        if (!beach[v.id].tide && prev.tide) beach[v.id].tide = prev.tide;
      }
    }

    _bundle = { ski, beach };
    _fetchedAt = new Date().toISOString();
    _error = null;
    try {
      fs.writeFileSync(CACHE_FILE, JSON.stringify({ fetchedAt: _fetchedAt, ski, beach }));
    } catch (e) { console.error('[forecast] cache write failed:', e.message); }
    const c = coverage();
    console.log(`[forecast] ski model ${c.skiModel}/${c.ski}, beach weather ${c.beachWeather}/${c.beaches}, marine ${c.beachMarine}, tides ${tideHits}`);
    const low = SKI.filter(v => ski[v.id] && typeof ski[v.id].elevationM === 'number' && ski[v.id].elevationM < 150);
    if (low.length) {
      console.log('[forecast] ski pins under 150 m:', low.map(v => `${v.id}@${ski[v.id].elevationM}m`).join(', '));
    }
    return snapshot();
  })().catch(e => {
    _error = e.message;
    console.error('[forecast] refresh failed, keeping last good:', e.message);
    throw e;
  }).finally(() => { _refreshing = null; });
  return _refreshing;
}

function hasMarine(row) {
  const arr = row && row.marine && row.marine.wave_height_max;
  return Array.isArray(arr) && arr.some(n => typeof n === 'number');
}

function coverage() {
  let beachWeather = 0, beachMarine = 0, beachTides = 0;
  for (const v of BEACH) {
    const row = _bundle.beach[v.id];
    if (!row) continue;
    if (row.daily && Array.isArray(row.daily.temperature_2m_max)) beachWeather += 1;
    if (hasMarine(row)) beachMarine += 1;
    if (row.tide) beachTides += 1;
  }
  return {
    ski: SKI.length,
    skiModel: Object.keys(_bundle.ski).length,
    beaches: BEACH.length,
    beachWeather,
    beachMarine,
    beachTides,
  };
}

// neither = a mountain with no resort base, no SNOTEL depth, and no model row.
function mountainCoverage(reports) {
  let model = 0, neither = 0;
  const src = reports || {};
  for (const v of SKI) {
    const row = _bundle.ski[v.id];
    const hasModel = !!(row && (typeof row.modelDepthIn === 'number' || typeof row.modelSnow7dIn === 'number'));
    if (hasModel) model += 1;
    const r = src[v.id];
    const hasReport = !!(r && (typeof r.baseIn === 'number' || typeof r.snotelIn === 'number'));
    if (!hasModel && !hasReport) neither += 1;
  }
  return { ski: SKI.length, model, neither };
}

function loadDisk() {
  const cached = readJson(CACHE_FILE);
  if (cached && cached.ski && cached.beach && cached.fetchedAt) {
    _bundle = { ski: cached.ski, beach: cached.beach };
    _fetchedAt = cached.fetchedAt;
    console.log(`[forecast] loaded cache from ${cached.fetchedAt}`);
  }
}

function snapshot() {
  return {
    fetchedAt: _fetchedAt,
    error: _error,
    coverage: coverage(),
    ski: _bundle.ski,
    beach: _bundle.beach,
  };
}

function start() {
  loadDisk();
  const age = _fetchedAt ? Date.now() - new Date(_fetchedAt).getTime() : Infinity;
  // Serve the disk bundle immediately. Delay the first refresh a few seconds
  // so listen() is not competing with a 400-venue Open-Meteo pull.
  if (age > REFRESH_MS) setTimeout(() => { refresh().catch(() => {}); }, 4000);
  setInterval(() => { refresh().catch(() => {}); }, REFRESH_MS);
}

module.exports = { refresh, snapshot, start, coverage, mountainCoverage, SKI, BEACH };

if (require.main === module) {
  refresh().then(s => {
    const want = process.argv.slice(2);
    const skiIds = want.length ? want : ['mammoth', 'alta', 'jacksonhole', 'deer-valley', 'whistler', 'chamonix', 'niseko', 'zermatt'];
    for (const id of skiIds) {
      const r = s.ski[id];
      if (!r) { console.log('MISSING', id); continue; }
      console.log(id, JSON.stringify({
        elev: r.elevationM, depth: r.modelDepthIn, h24: r.modelSnow24In,
        h72: r.modelSnow72In, d7: r.modelSnow7dIn, freeze: r.freezingLevelM,
      }));
    }
    console.log('coverage', JSON.stringify(s.coverage));
  }).catch(e => { console.error(e); process.exit(1); });
}
