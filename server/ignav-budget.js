'use strict';

// Ignav is a paid-capable API with a small free remainder. Every live
// round-trip search counts against a daily cap and a lifetime cap that
// survives pm2 restarts. HTTP 402 disables the client for 24 hours so
// Peakly never crosses into billed usage.

const fs = require('fs');
const path = require('path');

const DEFAULT_DAILY_CAP = 30;
const DEFAULT_LIFETIME_CAP = 920;
const DISABLE_MS = 24 * 60 * 60 * 1000;

let day = utcDay();
let usedToday = 0;
let lifetimeUsed = 0;
let disabledUntil = 0;
let usedByOrigin = emptyUsedByOrigin();
load();

function budgetFile() {
  return process.env.IGNAV_BUDGET_FILE || path.join(__dirname, 'ignav-budget.json');
}

function utcDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function emptyUsedByOrigin() {
  return { LAX: 0, SFO: 0, JFK: 0, BOS: 0 };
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

function load() {
  try {
    const obj = JSON.parse(fs.readFileSync(budgetFile(), 'utf8'));
    if (!obj || typeof obj !== 'object') return;
    if (Number.isFinite(obj.lifetimeUsed)) lifetimeUsed = Math.max(0, Math.floor(obj.lifetimeUsed));
    if (Number.isFinite(obj.disabledUntil)) disabledUntil = Math.max(0, obj.disabledUntil);
    if (obj.day === utcDay() && Number.isFinite(obj.usedToday)) {
      day = obj.day;
      usedToday = Math.max(0, Math.floor(obj.usedToday));
      usedByOrigin = emptyUsedByOrigin();
      if (obj.usedByOrigin && typeof obj.usedByOrigin === 'object') {
        for (const key of Object.keys(usedByOrigin)) {
          if (Number.isFinite(obj.usedByOrigin[key])) {
            usedByOrigin[key] = Math.max(0, Math.floor(obj.usedByOrigin[key]));
          }
        }
      }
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
    usedByOrigin = emptyUsedByOrigin();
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

function laxShare() {
  return Math.ceil(dailyCap() / 2);
}

function remainingForOrigin(origin, now = Date.now()) {
  rollover(now);
  const left = remainingToday(now);
  if (left <= 0) return 0;
  const from = String(origin || '').toUpperCase();
  const laxCap = laxShare();
  const laxUsed = usedByOrigin.LAX || 0;
  if (from === 'LAX') {
    return Math.min(left, Math.max(0, laxCap - laxUsed));
  }
  const otherCap = Math.max(0, dailyCap() - laxCap);
  const otherUsed = (usedByOrigin.SFO || 0) + (usedByOrigin.JFK || 0) + (usedByOrigin.BOS || 0);
  return Math.min(left, Math.max(0, otherCap - otherUsed));
}

function remainingAfterLax(now = Date.now()) {
  return remainingToday(now);
}

function tryConsume(origin, now = Date.now()) {
  rollover(now);
  if (!enabled()) return false;
  if (disabledUntil && now < disabledUntil) return false;
  if (usedToday >= dailyCap()) return false;
  if (lifetimeUsed >= lifetimeCap()) return false;
  const from = String(origin || '').toUpperCase();
  usedToday += 1;
  lifetimeUsed += 1;
  if (usedByOrigin[from] != null) usedByOrigin[from] += 1;
  persist();
  console.log(
    `[ignav] consume origin=${from || '-'} today=${usedToday}/${dailyCap()}`
    + ` lifetime=${lifetimeUsed}/${lifetimeCap()}`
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
  return {
    enabled: on,
    requests_today: usedToday,
    daily_cap: dailyCap(),
    remaining_today: on && !blocked ? remainingToday(now) : 0,
    lifetime_used: lifetimeUsed,
    lifetime_cap: lifetimeCap(),
    remaining_lifetime: remainingLifetime(now),
    disabled_until: blocked ? new Date(disabledUntil).toISOString() : null,
    used_by_origin: { ...usedByOrigin },
    lax_share: laxShare(),
  };
}

function resetForTests(state) {
  day = (state && state.day) || utcDay();
  usedToday = state && Number.isFinite(state.usedToday) ? state.usedToday : 0;
  lifetimeUsed = state && Number.isFinite(state.lifetimeUsed) ? state.lifetimeUsed : 0;
  disabledUntil = state && Number.isFinite(state.disabledUntil) ? state.disabledUntil : 0;
  usedByOrigin = emptyUsedByOrigin();
  if (state && state.usedByOrigin && typeof state.usedByOrigin === 'object') {
    for (const key of Object.keys(usedByOrigin)) {
      if (Number.isFinite(state.usedByOrigin[key])) {
        usedByOrigin[key] = Math.max(0, Math.floor(state.usedByOrigin[key]));
      }
    }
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
  remainingForOrigin,
  remainingAfterLax,
  tryConsume,
  disableForBilling,
  snapshot,
  resetForTests,
  laxShare,
};
