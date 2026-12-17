'use strict';

// A displayed fare is allowed only when it is the round trip the booking
// link will open: same origin is the caller's job; same depart date, same
// return date, at least one night, one adult. Nearest-day, month-cheapest,
// one-way, and different-length fares are a different product.

function isoDay(value) {
  if (!value || typeof value !== 'string') return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

function tripNights(depart, ret) {
  const a = isoDay(depart);
  const b = isoDay(ret);
  if (!a || !b) return null;
  const d1 = Date.parse(a + 'T00:00:00Z');
  const d2 = Date.parse(b + 'T00:00:00Z');
  if (Number.isNaN(d1) || Number.isNaN(d2)) return null;
  return Math.round((d2 - d1) / 86400000);
}

function selectExactFare(entries, departDate, returnDate) {
  const depart = isoDay(departDate);
  const ret = isoDay(returnDate);
  if (!depart || !ret) return null;
  const wantNights = tripNights(depart, ret);
  if (wantNights == null || wantNights < 1) return null;

  let best = null;
  for (const e of entries || []) {
    if (!e || e.exact === false) continue;
    if (typeof e.price !== 'number' || !(e.price > 0)) continue;
    const dep = isoDay(e.depart_date);
    const back = isoDay(e.return_date);
    if (dep !== depart || back !== ret) continue;
    if (tripNights(dep, back) !== wantNights) continue;
    if (!best || e.price < best.price) best = e;
  }
  if (!best) return null;

  // Calendar rows have no upstream observation time. Never invent "now" —
  // that is what turned a cached fare into "2m ago".
  const observed = best.source === 'calendar'
    ? null
    : (typeof best.found_at === 'string' && best.found_at ? best.found_at : null);

  return {
    price: Math.round(best.price),
    depart_date: depart,
    return_date: ret,
    found_at: observed,
    exact: true,
    source: best.source || null,
  };
}

module.exports = { isoDay, tripNights, selectExactFare };
