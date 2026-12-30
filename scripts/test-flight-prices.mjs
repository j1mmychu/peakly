import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app.jsx', import.meta.url), 'utf8');

function extractFunction(name) {
  const start = src.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`missing function ${name}`);
  let i = src.indexOf('{', start);
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`unbalanced function ${name}`);
}

const store = new Map();
const sandbox = {
  console,
  Date,
  Math,
  encodeURIComponent,
  Object,
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  },
};
vm.createContext(sandbox);
vm.runInContext([
  'const TP_MARKER = "710303";',
  'const FLIGHT_CACHE_TTL = 15 * 60 * 1000;',
  'const FLIGHT_CACHE_MAX_AGE = 6 * 60 * 60 * 1000;',
  extractFunction('localISODate'),
  extractFunction('addDaysISO'),
  extractFunction('fareNights'),
  extractFunction('isoDay'),
  extractFunction('fareMatchesWindow'),
  extractFunction('fareFetchedAt'),
  extractFunction('confirmedFare'),
  extractFunction('fareInsideWindow'),
  extractFunction('pickWindowFare'),
  extractFunction('preferFare'),
  extractFunction('farePairsForWindow'),
  extractFunction('readDestFare'),
  extractFunction('classifyFlightResponse'),
  extractFunction('classifyBatchResponse'),
  extractFunction('rememberFareResult'),
  extractFunction('_flightCacheKey'),
  extractFunction('_flightCacheRead'),
  extractFunction('_flightCacheSet'),
  'const WEEKEND_FARE_MAX_AGE = 6 * 60 * 60 * 1000;',
  extractFunction('_flightCacheSetMiss'),
  extractFunction('flightDeadline'),
  extractFunction('getFlightDate'),
  extractFunction('buildFlightUrl'),
  extractFunction('hubDriveLabel'),
  extractFunction('flightCtaLabel'),
  extractFunction('flightHref'),
  extractFunction('flightSearchDates'),
  extractFunction('cardFareLine'),
  extractFunction('priceWithinCap'),
  'const US_AIRPORTS = [{ code:"LAX", label:"Los Angeles" }, { code:"SFO", label:"San Francisco" }, { code:"JFK", label:"NYC · JFK" }, { code:"BOS", label:"Boston" }];',
  'const ORIGIN_CODES = new Set(US_AIRPORTS.map(a => a.code));',
  'const DEFAULT_ORIGIN = "LAX";',
  'const NYC_ORIGIN_ALIASES = new Set(["NYC", "JFK", "EWR", "LGA"]);',
  extractFunction('normalizeOrigin'),
  extractFunction('originSearchHits'),
  extractFunction('sanitizeProfileOrigins'),
].join('\n'), sandbox);

const {
  fareMatchesWindow, confirmedFare, fareInsideWindow, pickWindowFare, preferFare, farePairsForWindow,
  buildFlightUrl, flightCtaLabel, flightHref, cardFareLine, priceWithinCap, addDaysISO,
  readDestFare, classifyFlightResponse, classifyBatchResponse, rememberFareResult,
  _flightCacheRead, _flightCacheSetMiss, flightDeadline,
  normalizeOrigin, originSearchHits, sanitizeProfileOrigins,
} = sandbox;

test('the $207 different-weekend fare is not shown for Fri–Mon', () => {
  const nearest = {
    price: 207,
    departDate: '2026-12-24',
    returnDate: '2026-12-27',
    foundAt: '2026-12-17T04:16:42.913Z',
    exact: false,
  };
  assert.equal(fareMatchesWindow(nearest, '2026-12-18', '2026-12-21'), false);
  assert.equal(confirmedFare(nearest, '2026-12-18', '2026-12-21'), null);
  assert.equal(flightCtaLabel({ live: false, price: 364, from: 'LAX' }), 'Check flights');
});

test('exact:false is rejected even when the dates were copied onto the request', () => {
  assert.equal(fareMatchesWindow({
    price: 207, departDate: '2026-12-18', returnDate: '2026-12-21', exact: false,
  }, '2026-12-18', '2026-12-21'), false);
});

test('an exact round trip is the price the link will open', () => {
  const fare = confirmedFare({
    price: 442,
    depart_date: '2026-12-18',
    return_date: '2026-12-21',
    found_at: null,
  }, '2026-12-18', '2026-12-21');
  assert.equal(fare.price, 442);
  assert.equal(fare.departDate, '2026-12-18');
  assert.equal(fare.returnDate, '2026-12-21');
  assert.equal(fare.foundAt, null);
  const url = buildFlightUrl('LAX', 'SEA', { startDate: fare.departDate, endDate: fare.returnDate });
  assert.match(decodeURIComponent(url), /LAX1812SEA21121/);
  assert.equal(flightCtaLabel({ live: true, price: fare.price, from: 'LAX' }), 'Flights · from $442');
});

test('one-way and wrong-length returns are not this trip', () => {
  assert.equal(confirmedFare({
    price: 207, depart_date: '2026-12-18', return_date: null,
  }, '2026-12-18', '2026-12-21'), null);
  assert.equal(confirmedFare({
    price: 180, depart_date: '2026-12-18', return_date: '2026-12-25',
  }, '2026-12-18', '2026-12-21'), null);
});

test('booking link dates do not shift a day in a US timezone', () => {
  const ret = addDaysISO('2026-12-18', 3);
  assert.equal(ret, '2026-12-21');
  const url = buildFlightUrl('LAX', 'SEA', { startDate: '2026-12-18' });
  const path = decodeURIComponent(url);
  assert.match(path, /LAX1812SEA21121/);
  assert.equal(path.includes('LAX1712'), false);
  assert.equal(buildFlightUrl.toString().includes('toISOString'), false);
});

test('a budget cap ignores estimates', () => {
  assert.equal(priceWithinCap({ live: false, price: 200 }, 400), false);
  assert.equal(priceWithinCap({ live: true, price: 442 }, 400), false);
  assert.equal(priceWithinCap({ live: true, price: 442 }, 500), true);
  assert.equal(priceWithinCap({ live: false, price: 2000 }, 5000), true);
});

test('the app no longer invents a trip price', () => {
  assert.equal(src.includes('Math.random() * 800'), false);
  assert.equal(src.includes('found_at || new Date()'), false);
  assert.match(src, /function flightCtaLabel/);
  assert.equal(src.includes('remainingAps'), false);
});

test('a card never shows an estimate as the fare', () => {
  assert.equal(cardFareLine({ live: false, price: 364, from: 'LAX' }), 'Check flights');
  assert.equal(cardFareLine({ live: true, price: 442, from: 'LAX' }), '$442 round trip');
  assert.equal(cardFareLine({ live: true, price: 257, from: 'LAX', depDate: '2026-12-18', retDate: '2026-12-20' }), 'Fri–Sun · $257 round trip');
  assert.equal(
    cardFareLine({ live: true, price: 257, from: 'LAX', depDate: '2026-12-18', retDate: '2026-12-20' }, '2026-12-18', '2026-12-21'),
    'Fri Dec 18–Sun Dec 20 · $257 round trip'
  );
  assert.equal(
    cardFareLine({ live: true, price: 442, from: 'LAX', depDate: '2026-12-18', retDate: '2026-12-21' }, '2026-12-18', '2026-12-21'),
    'Fri–Mon · $442 round trip'
  );
  assert.equal(cardFareLine({ live: false, price: 364, from: 'LAX', pending: true }), 'Loading fares…');
  assert.equal(cardFareLine({ from: '' }), 'Set airport');
  assert.equal(
    cardFareLine({ live: true, price: 391, from: 'JFK', depDate: '2027-01-08', retDate: '2027-01-11', viaHub: 'DEN', hubDriveHours: 4.2 }, '2027-01-08', '2027-01-11'),
    'Fri–Mon · $391 round trip · to DEN · 4h drive'
  );
  assert.equal(flightCtaLabel({ live: true, price: 391, from: 'JFK', viaHub: 'DEN' }), 'Flights · from $391 to DEN');
  const href = flightHref({
    ap: 'ASE',
    flight: { from: 'JFK', live: true, depDate: '2027-01-08', retDate: '2027-01-11', destAp: 'DEN', viaHub: 'DEN' },
  });
  assert.match(decodeURIComponent(href), /JFK0801DEN11011/);
  assert.equal(decodeURIComponent(href).includes('ASE'), false);
});

test('a real Fri–Sun fare counts for a Fri–Mon weekend, a different weekend does not', () => {
  const friSun = { price: 257, departDate: '2026-12-18', returnDate: '2026-12-20', exact: true };
  const other = { price: 207, departDate: '2026-12-24', returnDate: '2026-12-27', exact: false };
  assert.equal(fareInsideWindow(friSun, '2026-12-18', '2026-12-21'), true);
  assert.equal(fareInsideWindow(other, '2026-12-18', '2026-12-21'), false);
  assert.equal(confirmedFare(other, '2026-12-18', '2026-12-21'), null);
  const picked = pickWindowFare(friSun, '2026-12-18', '2026-12-21');
  assert.equal(picked.price, 257);
  assert.equal(picked.returnDate, '2026-12-20');
  const exact = { price: 400, departDate: '2026-12-18', returnDate: '2026-12-21', exact: true };
  const kept = preferFare(picked, exact, '2026-12-18', '2026-12-21');
  assert.equal(kept.price, 400);
  assert.equal(kept.returnDate, '2026-12-21');
  const pairs = farePairsForWindow('2026-12-18', '2026-12-21').map(p => p.join(','));
  assert.equal(pairs[0], '2026-12-18,2026-12-21');
  assert.ok(pairs.includes('2026-12-18,2026-12-20'));
});

test('an empty destination object is a finished miss, not a loading fare', () => {
  const miss = classifyFlightResponse({
    success: true,
    data: { SEA: {} },
    mode: 'specific',
    settled: true,
    requested: { depart_date: '2026-12-18', return_date: '2026-12-21' },
  }, 'SEA', '2026-12-18', '2026-12-21');
  assert.equal(miss.state, 'miss');
  assert.equal(miss.settled, true);
  assert.equal(readDestFare({}, '2026-12-18', '2026-12-21'), null);
  assert.equal(flightCtaLabel({ live: false, price: 364 }), 'Check flights');
});

test('an exact batch hit is the only price kept', () => {
  const json = {
    success: true,
    results: {
      SEA: {
        success: true,
        settled: true,
        data: { SEA: { '2026-12': {
          price: 442, depart_date: '2026-12-18', return_date: '2026-12-21', exact: true, found_at: null,
        } } },
      },
      DEN: {
        success: true,
        settled: true,
        data: { DEN: {} },
      },
      SLC: {
        success: true,
        settled: true,
        data: { SLC: { '2026-12': {
          price: 207, depart_date: '2026-12-24', return_date: '2026-12-27', exact: false,
        } } },
      },
    },
  };
  const batch = classifyBatchResponse(json, '2026-12-18', '2026-12-21');
  assert.equal(batch.state, 'ok');
  assert.equal(batch.byDest.SEA.state, 'fare');
  assert.equal(batch.byDest.SEA.fare.price, 442);
  assert.equal(batch.byDest.DEN.state, 'miss');
  assert.equal(batch.byDest.SLC.state, 'miss');
  const fare = rememberFareResult('LAX', 'SEA', batch.byDest.SEA, '2026-12-18', '2026-12-21');
  assert.equal(fare.price, 442);
  assert.equal(rememberFareResult('LAX', 'DEN', batch.byDest.DEN, '2026-12-18', '2026-12-21'), null);
  const cachedMiss = _flightCacheRead('LAX', 'DEN', '2026-12-18', '2026-12-21');
  assert.equal(cachedMiss.miss, true);
  assert.equal(cachedMiss.fresh, true);
  const cachedHit = _flightCacheRead('LAX', 'SEA', '2026-12-18', '2026-12-21');
  assert.equal(cachedHit.data.price, 442);
  assert.equal(cachedHit.fresh, true);
});

test('a timeout miss is not remembered as "no flight"', () => {
  store.clear();
  const row = { state: 'miss', settled: false };
  assert.equal(rememberFareResult('LAX', 'SEA', row, '2026-12-18', '2026-12-21'), null);
  assert.equal(_flightCacheRead('LAX', 'SEA', '2026-12-18', '2026-12-21'), null);
  _flightCacheSetMiss('LAX', 'BOS', '2026-12-18', '2026-12-21');
  assert.equal(_flightCacheRead('LAX', 'BOS', '2026-12-18', '2026-12-21').miss, true);
});

test('a fare from this morning still paints after the 30-minute refresh window', () => {
  store.clear();
  const fare = {
    price: 442, departDate: '2026-12-18', returnDate: '2026-12-21', exact: true,
  };
  sandbox._flightCacheSet('LAX', 'SEA', fare, '2026-12-18', '2026-12-21');
  const raw = JSON.parse(store.get('peakly_flights_LAX_SEA_2026-12-18_2026-12-21'));
  raw.ts = Date.now() - (2 * 60 * 60 * 1000);
  store.set('peakly_flights_LAX_SEA_2026-12-18_2026-12-21', JSON.stringify(raw));
  const hit = sandbox._flightCacheRead('LAX', 'SEA', '2026-12-18', '2026-12-21');
  assert.equal(hit.data.price, 442);
  assert.equal(hit.fresh, false);
});

test('a fare older than 6 hours is not painted', () => {
  store.clear();
  const fare = {
    price: 473, departDate: '2026-12-18', returnDate: '2026-12-21', exact: true,
  };
  sandbox._flightCacheSet('JFK', 'DEN', fare, '2026-12-18', '2026-12-21');
  const raw = JSON.parse(store.get('peakly_flights_JFK_DEN_2026-12-18_2026-12-21'));
  raw.ts = Date.now() - (7 * 60 * 60 * 1000);
  store.set('peakly_flights_JFK_DEN_2026-12-18_2026-12-21', JSON.stringify(raw));
  assert.equal(sandbox._flightCacheRead('JFK', 'DEN', '2026-12-18', '2026-12-21'), null);
});

test('a hung fetch settles on the client deadline', async () => {
  const t0 = Date.now();
  await assert.rejects(flightDeadline(new Promise(() => {}), 80), /timeout/);
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 400, `deadline took ${elapsed}ms`);
});

test('departure origins stay on LAX, SFO, NYC/JFK, and Boston', () => {
  assert.equal(normalizeOrigin('lax'), 'LAX');
  assert.equal(normalizeOrigin('NYC'), 'JFK');
  assert.equal(normalizeOrigin('EWR'), 'JFK');
  assert.equal(normalizeOrigin('ORD'), 'LAX');
  assert.equal(normalizeOrigin(''), 'LAX');
  assert.equal(originSearchHits('nyc').map(a => a.code).join(','), 'JFK');
  assert.equal(originSearchHits('chicago').length, 0);
  assert.equal(originSearchHits('denver').length, 0);
  assert.equal(normalizeOrigin('DEN'), 'LAX');
  assert.equal(normalizeOrigin('SLC'), 'LAX');
  const cleaned = sanitizeProfileOrigins({ homeAirport: 'SEA', homeAirport2: 'LGA', homeAirports: ['SEA'] });
  assert.equal(cleaned.homeAirport, 'LAX');
  assert.equal(cleaned.homeAirport2, 'JFK');
  assert.equal(cleaned.homeAirports.join(','), 'LAX');
});
