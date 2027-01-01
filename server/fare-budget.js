'use strict';

// whentofly live checks for the whole proxy. The maintainer asked for at most
// 400 live price checks per UTC day. One HTTP search is one check, including a
// batched `to=SLC,DEN,...` call. The counter survives a pm2 restart.
//
// Caps are enforced on every consumed check:
//   current  — this weekend's warm/refresh, first claim on the day
//   phone    — live app requests, protected by PHONE_RESERVE
//   next     — next weekend, only from leftover after current + reserve
//
// Warmer categories are also paced: each UTC day is four 6-hour windows, and
// spend cannot exceed the cumulative window allowance (share + carryover).

const fs = require('fs');
const path = require('path');
const pace = require('./fare-pace');

const DAILY_LIMIT = 400;
const PHONE_RESERVE = 80;
const CURRENT_CAP = 240;
const NEXT_CAP = 80;

let day = utcDay();
let used = 0;
let usedBy = emptyUsedBy();
let usedByOrigin = emptyUsedByOrigin();
let usedByWindow = emptyUsedByWindow();
load();

function budgetFile() {
  return process.env.WHENTOFLY_BUDGET_FILE || path.join(__dirname, 'whentofly-budget.json');
}

function utcDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function emptyUsedBy() {
  return { current: 0, phone: 0, next: 0 };
}

function emptyUsedByOrigin() {
  return {
    current: pace.emptyOriginCounts(),
    phone: pace.emptyOriginCounts(),
    next: pace.emptyOriginCounts(),
  };
}

function emptyUsedByWindow() {
  return {
    current: pace.emptyWindowCounts(),
    phone: pace.emptyWindowCounts(),
    next: pace.emptyWindowCounts(),
  };
}

function copyOriginCounts(src) {
  const out = pace.emptyOriginCounts();
  if (!src || typeof src !== 'object') return out;
  for (const key of Object.keys(out)) {
    if (Number.isFinite(src[key])) out[key] = Math.max(0, Math.floor(src[key]));
  }
  return out;
}

function copyWindowCounts(src) {
  const out = pace.emptyWindowCounts();
  if (!Array.isArray(src)) return out;
  for (let i = 0; i < out.length; i++) {
    if (Number.isFinite(src[i])) out[i] = Math.max(0, Math.floor(src[i]));
  }
  return out;
}

function load() {
  try {
    const obj = JSON.parse(fs.readFileSync(budgetFile(), 'utf8'));
    if (obj && obj.day === utcDay() && Number.isFinite(obj.used)) {
      day = obj.day;
      used = Math.max(0, Math.floor(obj.used));
      usedBy = emptyUsedBy();
      if (obj.usedBy && typeof obj.usedBy === 'object') {
        for (const key of Object.keys(usedBy)) {
          if (Number.isFinite(obj.usedBy[key])) usedBy[key] = Math.max(0, Math.floor(obj.usedBy[key]));
        }
      }
      usedByOrigin = emptyUsedByOrigin();
      if (obj.usedByOrigin && typeof obj.usedByOrigin === 'object') {
        for (const key of Object.keys(usedByOrigin)) {
          usedByOrigin[key] = copyOriginCounts(obj.usedByOrigin[key]);
        }
      }
      usedByWindow = emptyUsedByWindow();
      if (obj.usedByWindow && typeof obj.usedByWindow === 'object') {
        for (const key of Object.keys(usedByWindow)) {
          usedByWindow[key] = copyWindowCounts(obj.usedByWindow[key]);
        }
      }
    }
  } catch { /* first run */ }
}

function persist() {
  try {
    fs.writeFileSync(budgetFile(), JSON.stringify({
      day, used, limit: DAILY_LIMIT, usedBy,
      usedByOrigin, usedByWindow,
      phone_reserve: PHONE_RESERVE, current_cap: CURRENT_CAP, next_cap: NEXT_CAP,
    }));
  } catch { /* budget still enforced in memory */ }
}

function rollover(now = Date.now()) {
  const today = utcDay(now);
  if (today !== day) {
    day = today;
    used = 0;
    usedBy = emptyUsedBy();
    usedByOrigin = emptyUsedByOrigin();
    usedByWindow = emptyUsedByWindow();
    persist();
  }
}

function remaining(now = Date.now()) {
  rollover(now);
  return Math.max(0, DAILY_LIMIT - used);
}

function parseArgs(a, b) {
  let now = Date.now();
  let meta = {};
  if (typeof a === 'number') now = a;
  else if (a && typeof a === 'object') meta = a;
  if (b && typeof b === 'object') meta = b;
  const category = meta.category === 'current' || meta.category === 'next' || meta.category === 'phone'
    ? meta.category
    : 'phone';
  return {
    now,
    category,
    endpoint: meta.endpoint ? String(meta.endpoint) : 'unknown',
    origin: meta.origin ? String(meta.origin).toUpperCase() : '-',
  };
}

function capFor(category) {
  if (category === 'current') return CURRENT_CAP;
  if (category === 'next') return NEXT_CAP;
  return DAILY_LIMIT;
}

function windowRemaining(category, now) {
  if (category !== 'current' && category !== 'next') return DAILY_LIMIT;
  const allowance = pace.cumulativeAllowance(capFor(category), pace.utcWindowIndex(now));
  return Math.max(0, allowance - usedBy[category]);
}

function allowed(need, category, now) {
  rollover(now);
  if (used + need > DAILY_LIMIT) return false;
  if (usedBy[category] + need > capFor(category)) return false;
  // Warm and next-weekend fills must leave the phone reserve intact.
  if (category !== 'phone' && (DAILY_LIMIT - used - need) < PHONE_RESERVE) return false;
  // Warmer spend is paced across the UTC day. Phone checks stay unpaced.
  if (category !== 'phone' && usedBy[category] + need > pace.cumulativeAllowance(capFor(category), pace.utcWindowIndex(now))) {
    return false;
  }
  return true;
}

function remainingFor(category, now = Date.now()) {
  rollover(now);
  const cat = category === 'current' || category === 'next' || category === 'phone' ? category : 'phone';
  const byCap = Math.max(0, capFor(cat) - usedBy[cat]);
  const byDay = remaining(now);
  if (cat === 'phone') return Math.min(byCap, byDay);
  const afterReserve = Math.max(0, byDay - PHONE_RESERVE);
  return Math.min(byCap, afterReserve, windowRemaining(cat, now));
}

function tryConsume(n = 1, a, b) {
  const need = Math.max(1, Math.floor(n) || 1);
  const { now, category, endpoint, origin } = parseArgs(a, b);
  if (!allowed(need, category, now)) {
    console.log(
      `[budget] exhausted category=${category} endpoint=${endpoint} origin=${origin}`
      + ` used=${used}/${DAILY_LIMIT} remaining=${Math.max(0, DAILY_LIMIT - used)}`
      + ` current=${usedBy.current}/${CURRENT_CAP} phone=${usedBy.phone} next=${usedBy.next}/${NEXT_CAP}`
      + ` window=${pace.utcWindowIndex(now)}`
    );
    return false;
  }
  used += need;
  usedBy[category] += need;
  if (usedByOrigin[category] && usedByOrigin[category][origin] != null) {
    usedByOrigin[category][origin] += need;
  }
  const win = pace.utcWindowIndex(now);
  if (usedByWindow[category]) usedByWindow[category][win] += need;
  persist();
  console.log(
    `[budget] consume n=${need} category=${category} endpoint=${endpoint} origin=${origin}`
    + ` used=${used}/${DAILY_LIMIT} remaining=${DAILY_LIMIT - used}`
    + ` window=${win}`
  );
  return true;
}

function snapshot(now = Date.now()) {
  rollover(now);
  const win = pace.utcWindowIndex(now);
  return {
    day,
    used,
    remaining: Math.max(0, DAILY_LIMIT - used),
    limit: DAILY_LIMIT,
    phone_reserve: PHONE_RESERVE,
    current_cap: CURRENT_CAP,
    next_cap: NEXT_CAP,
    used_by: { ...usedBy },
    remaining_for: {
      current: remainingFor('current', now),
      phone: remainingFor('phone', now),
      next: remainingFor('next', now),
    },
    window: {
      index: win,
      ...pace.windowBounds(win),
      current: pace.windowSnapshot(now, CURRENT_CAP, usedBy.current),
      next: pace.windowSnapshot(now, NEXT_CAP, usedBy.next),
    },
    used_by_origin: {
      current: { ...usedByOrigin.current },
      phone: { ...usedByOrigin.phone },
      next: { ...usedByOrigin.next },
    },
    used_by_window: {
      current: [...usedByWindow.current],
      phone: [...usedByWindow.phone],
      next: [...usedByWindow.next],
    },
    origin_share: {
      current: pace.originShares(CURRENT_CAP),
      next: pace.originShares(NEXT_CAP),
    },
  };
}

function resetForTests(state) {
  day = (state && state.day) || utcDay();
  used = state && Number.isFinite(state.used) ? state.used : 0;
  usedBy = emptyUsedBy();
  usedByOrigin = emptyUsedByOrigin();
  usedByWindow = emptyUsedByWindow();
  if (state && state.usedBy && typeof state.usedBy === 'object') {
    for (const key of Object.keys(usedBy)) {
      if (Number.isFinite(state.usedBy[key])) usedBy[key] = Math.max(0, Math.floor(state.usedBy[key]));
    }
  } else if (used > 0) {
    usedBy.phone = used;
  }
  if (state && state.usedByOrigin && typeof state.usedByOrigin === 'object') {
    for (const key of Object.keys(usedByOrigin)) {
      usedByOrigin[key] = copyOriginCounts(state.usedByOrigin[key]);
    }
  }
  if (state && state.usedByWindow && typeof state.usedByWindow === 'object') {
    for (const key of Object.keys(usedByWindow)) {
      usedByWindow[key] = copyWindowCounts(state.usedByWindow[key]);
    }
  }
}

module.exports = {
  DAILY_LIMIT,
  PHONE_RESERVE,
  CURRENT_CAP,
  NEXT_CAP,
  utcDay,
  remaining,
  remainingFor,
  tryConsume,
  snapshot,
  resetForTests,
};
