'use strict';

// Shared UTC-day pacing for the background fare warmer. Each daily warmer
// allocation is split into four 6-hour windows. Unused window share carries
// forward. Origins LAX, SFO, JFK, and BOS each get an even slice; a slice
// with nothing left to fill can roll to the others.

const WARM_ORIGINS = ['LAX', 'SFO', 'JFK', 'BOS'];
const WINDOW_COUNT = 4;
const WINDOW_HOURS = 6;

function utcWindowIndex(now = Date.now()) {
  const hour = new Date(now).getUTCHours();
  return Math.min(WINDOW_COUNT - 1, Math.max(0, Math.floor(hour / WINDOW_HOURS)));
}

function windowBounds(index) {
  const i = Math.max(0, Math.min(WINDOW_COUNT - 1, Math.floor(index) || 0));
  return {
    index: i,
    start_hour: i * WINDOW_HOURS,
    end_hour: (i + 1) * WINDOW_HOURS,
  };
}

function cumulativeAllowance(cap, windowIndex) {
  const n = Math.max(0, Math.floor(cap) || 0);
  const i = Math.max(0, Math.min(WINDOW_COUNT - 1, Math.floor(windowIndex) || 0));
  return Math.ceil(n * (i + 1) / WINDOW_COUNT);
}

function originShare(cap, origin) {
  const n = Math.max(0, Math.floor(cap) || 0);
  const idx = WARM_ORIGINS.indexOf(String(origin || '').toUpperCase());
  if (idx < 0) return 0;
  const base = Math.floor(n / WARM_ORIGINS.length);
  const rem = n % WARM_ORIGINS.length;
  return base + (idx < rem ? 1 : 0);
}

function originShares(cap) {
  const out = {};
  for (const origin of WARM_ORIGINS) out[origin] = originShare(cap, origin);
  return out;
}

function emptyOriginCounts() {
  return { LAX: 0, SFO: 0, JFK: 0, BOS: 0 };
}

function emptyWindowCounts() {
  return [0, 0, 0, 0];
}

function windowSnapshot(now, cap, used) {
  const index = utcWindowIndex(now);
  const allowance = cumulativeAllowance(cap, index);
  const spent = Math.max(0, Math.floor(used) || 0);
  const prev = index === 0 ? 0 : cumulativeAllowance(cap, index - 1);
  return {
    ...windowBounds(index),
    share: allowance - prev,
    allowance,
    used: spent,
    remaining: Math.max(0, allowance - spent),
    carryover: Math.max(0, prev - spent),
  };
}

module.exports = {
  WARM_ORIGINS,
  WINDOW_COUNT,
  WINDOW_HOURS,
  utcWindowIndex,
  windowBounds,
  cumulativeAllowance,
  originShare,
  originShares,
  emptyOriginCounts,
  emptyWindowCounts,
  windowSnapshot,
};
