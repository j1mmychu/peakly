'use strict';

// whentofly live checks for the whole proxy. The maintainer asked for at most
// 400 live price checks per UTC day. One HTTP search is one check, including a
// batched `to=SLC,DEN,...` call. The counter survives a pm2 restart.

const fs = require('fs');
const path = require('path');

const DAILY_LIMIT = 400;

let day = utcDay();
let used = 0;
load();

function budgetFile() {
  return process.env.WHENTOFLY_BUDGET_FILE || path.join(__dirname, 'whentofly-budget.json');
}

function utcDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function load() {
  try {
    const obj = JSON.parse(fs.readFileSync(budgetFile(), 'utf8'));
    if (obj && obj.day === utcDay() && Number.isFinite(obj.used)) {
      day = obj.day;
      used = Math.max(0, Math.floor(obj.used));
    }
  } catch { /* first run */ }
}

function persist() {
  try {
    fs.writeFileSync(budgetFile(), JSON.stringify({ day, used, limit: DAILY_LIMIT }));
  } catch { /* budget still enforced in memory */ }
}

function rollover(now = Date.now()) {
  const today = utcDay(now);
  if (today !== day) {
    day = today;
    used = 0;
    persist();
  }
}

function remaining(now = Date.now()) {
  rollover(now);
  return Math.max(0, DAILY_LIMIT - used);
}

function tryConsume(n = 1, now = Date.now()) {
  rollover(now);
  const need = Math.max(1, Math.floor(n) || 1);
  if (used + need > DAILY_LIMIT) return false;
  used += need;
  persist();
  return true;
}

function snapshot(now = Date.now()) {
  rollover(now);
  return { day, used, remaining: Math.max(0, DAILY_LIMIT - used), limit: DAILY_LIMIT };
}

function resetForTests(state) {
  day = (state && state.day) || utcDay();
  used = state && Number.isFinite(state.used) ? state.used : 0;
}

module.exports = {
  DAILY_LIMIT,
  utcDay,
  remaining,
  tryConsume,
  snapshot,
  resetForTests,
};
