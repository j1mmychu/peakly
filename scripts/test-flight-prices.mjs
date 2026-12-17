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

const sandbox = {
  console,
  Date,
  Math,
  encodeURIComponent,
};
vm.createContext(sandbox);
vm.runInContext([
  'const TP_MARKER = "710303";',
  extractFunction('localISODate'),
  extractFunction('addDaysISO'),
  extractFunction('fareNights'),
  extractFunction('isoDay'),
  extractFunction('fareMatchesWindow'),
  extractFunction('confirmedFare'),
  extractFunction('getFlightDate'),
  extractFunction('buildFlightUrl'),
  extractFunction('flightCtaLabel'),
  extractFunction('priceWithinCap'),
].join('\n'), sandbox);

const {
  fareMatchesWindow, confirmedFare, buildFlightUrl, flightCtaLabel, priceWithinCap, addDaysISO,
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
});
