'use strict';

// Ignav is a paid-capable API with a small free remainder. Every live
// round-trip search counts against a daily cap and a lifetime cap that
// survives pm2 restarts. HTTP 402 disables the client for 24 hours so
// Peakly never crosses into billed usage.
//
// The daily cap is split evenly across LAX, SFO, JFK, and BOS, and paced
// across four 6-hour UTC windows so a reset cannot burn the whole day.

const fs = require('fs');
const path = require('path');
const pace = require('./fare-pace');

const DEFAULT_DAILY_CAP = 30;
const DEFAULT_LIFETIME_CAP = 920;
const DISABLE_MS = 24 * 60 * 60 * 1000;

let day = utcDay();
let usedToday = 0;
let lifetimeUsed = 0;
let disabledUntil = 0;
let usedByOrigin = pace.emptyOriginCounts();
let usedByWindow = pace.emptyWindowCounts();
load();

function budgetFile() {
  return process.env.IGNAV_BUDGET_FILE || path.join(__dirname, 'ignav-budget.json');
}

function utcDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function envInt(name, fallback) {
  const raw = process.env[name];
  if (raw == null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function dailyCap() {
  return envInt('IGNAV_DAILY_CAP', DEFAULT_DAILY_CAP);
}

function lifetimeCap() {
  return envInt('IGNAV_LIFETIME_CAP', DEFAULT_LIFETIME_CAP);
}

function apiKey() {
  const key = process.env.IGNAV_API_KEY;
  return typeof key === 'string' && key.trim() ? key.trim() : '';
}

function enabled() {
  return !!apiKey();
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
    if (!obj || typeof obj !== 'object') return;
    if (Number.isFinite(obj.lifetimeUsed)) lifetimeUsed = Math.max(0, Math.floor(obj.lifetimeUsed));
    if (Number.isFinite(obj.disabledUntil)) disabledUntil = Math.max(0, obj.disabledUntil);
    if (obj.day === utcDay() && Number.isFinite(obj.usedToday)) {
      day = obj.day;
      usedToday = Math.max(0, Math.floor(obj.usedToday));
      usedByOrigin = pace.emptyOriginCounts();
      if (obj.usedByOrigin && typeof obj.usedByOrigin === 'object') {
        for (const key of Object.keys(usedByOrigin)) {
          if (Number.isFinite(obj.usedByOrigin[key])) {
            usedByOrigin[key] = Math.max(0, Math.floor(obj.usedByOrigin[key]));
          }
        }
      }
      usedByWindow = copyWindowCounts(obj.usedByWindow);
    }
  } catch { /* first run */ }
}

function persist() {
  try {
    fs.writeFileSync(budgetFile(), JSON.stringify({
      day,
      usedToday,
      lifetimeUsed,
      disabledUntil,
      usedByOrigin,
      usedByWindow,
      daily_cap: dailyCap(),
      lifetime_cap: lifetimeCap(),
    }));
  } catch { /* budget still enforced in memory */ }
}

function rollover(now = Date.now()) {
  const today = utcDay(now);
  if (today !== day) {
    day = today;
    usedToday = 0;
    usedByOrigin = pace.emptyOriginCounts();
    usedByWindow = pace.emptyWindowCounts();
    persist();
  }
  if (disabledUntil && now >= disabledUntil) {
    disabledUntil = 0;
    persist();
  }
}

function remainingToday(now = Date.now()) {
  rollover(now);
  if (!enabled()) return 0;
  if (disabledUntil && now < disabledUntil) return 0;
  return Math.max(0, Math.min(dailyCap() - usedToday, lifetimeCap() - lifetimeUsed));
}

function remainingLifetime(now = Date.now()) {
  rollover(now);
  return Math.max(0, lifetimeCap() - lifetimeUsed);
}

function remainingThisWindow(now = Date.now()) {
  const left = remainingToday(now);
  if (left <= 0) return 0;
  const allowance = pace.cumulativeAllowance(dailyCap(), pace.utcWindowIndex(now));
  return Math.max(0, Math.min(left, allowance - usedToday));
}

function originDailyShare(origin) {
  return pace.originShare(dailyCap(), origin);
}

function remainingForOrigin(origin, now = Date.now()) {
  const left = remainingThisWindow(now);
  if (left <= 0) return 0;
  const from = String(origin || '').toUpperCase();
  const share = originDailyShare(from);
  const used = usedByOrigin[from] || 0;
  return Math.min(left, Math.max(0, share - used));
}

function remainingAfterShares(now = Date.now()) {
  return remainingThisWindow(now);
}

function tryConsume(origin, now = Date.now()) {
  rollover(now);
  if (!enabled()) return false;
  if (disabledUntil && now < disabledUntil) return false;
  if (usedToday >= dailyCap()) return false;
  if (lifetimeUsed >= lifetimeCap()) return false;
  const allowance = pace.cumulativeAllowance(dailyCap(), pace.utcWindowIndex(now));
  if (usedToday >= allowance) return false;
  const from = String(origin || '').toUpperCase();
  usedToday += 1;
  lifetimeUsed += 1;
  if (usedByOrigin[from] != null) usedByOrigin[from] += 1;
  usedByWindow[pace.utcWindowIndex(now)] += 1;
  persist();
  console.log(
    `[ignav] consume origin=${from || '-'} today=${usedToday}/${dailyCap()}`
    + ` lifetime=${lifetimeUsed}/${lifetimeCap()}`
    + ` window=${pace.utcWindowIndex(now)}`
  );
  return true;
}

function disableForBilling(now = Date.now()) {
  disabledUntil = now + DISABLE_MS;
  persist();
  console.log(`[ignav] HTTP 402 billing_required — disabled until ${new Date(disabledUntil).toISOString()}`);
}

function snapshot(now = Date.now()) {
  rollover(now);
  const on = enabled();
  const blocked = !!(disabledUntil && now < disabledUntil);
  const win = pace.utcWindowIndex(now);
  return {
    enabled: on,
    requests_today: usedToday,
    daily_cap: dailyCap(),
    remaining_today: on && !blocked ? remainingToday(now) : 0,
    remaining_window: on && !blocked ? remainingThisWindow(now) : 0,
    lifetime_used: lifetimeUsed,
    lifetime_cap: lifetimeCap(),
    remaining_lifetime: remainingLifetime(now),
    disabled_until: blocked ? new Date(disabledUntil).toISOString() : null,
    used_by_origin: { ...usedByOrigin },
    used_by_window: [...usedByWindow],
    origin_share: pace.originShares(dailyCap()),
    window: pace.windowSnapshot(now, dailyCap(), usedToday),
    window_index: win,
  };
}

function resetForTests(state) {
  day = (state && state.day) || utcDay();
  usedToday = state && Number.isFinite(state.usedToday) ? state.usedToday : 0;
  lifetimeUsed = state && Number.isFinite(state.lifetimeUsed) ? state.lifetimeUsed : 0;
  disabledUntil = state && Number.isFinite(state.disabledUntil) ? state.disabledUntil : 0;
  usedByOrigin = pace.emptyOriginCounts();
  usedByWindow = pace.emptyWindowCounts();
  if (state && state.usedByOrigin && typeof state.usedByOrigin === 'object') {
    for (const key of Object.keys(usedByOrigin)) {
      if (Number.isFinite(state.usedByOrigin[key])) {
        usedByOrigin[key] = Math.max(0, Math.floor(state.usedByOrigin[key]));
      }
    }
  }
  if (state && Array.isArray(state.usedByWindow)) {
    usedByWindow = copyWindowCounts(state.usedByWindow);
  }
}

module.exports = {
  DEFAULT_DAILY_CAP,
  DEFAULT_LIFETIME_CAP,
  DISABLE_MS,
  utcDay,
  dailyCap,
  lifetimeCap,
  apiKey,
  enabled,
  remainingToday,
  remainingLifetime,
  remainingThisWindow,
  remainingForOrigin,
  remainingAfterShares,
  tryConsume,
  disableForBilling,
  snapshot,
  resetForTests,
  originDailyShare,
};
