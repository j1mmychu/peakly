# Peakly PM Report v242 — 2026-12-15 (LAUNCH DAY +58, App Review T+2, VPS Day 126)

**Status: 🔴 RED — VPS redeploy is now crash-prevention, not enhancement. proxy.js requires snow.js + forecast.js at startup. If pm2 ever restarts on the new codebase without those files, the proxy dies and takes weather, flights, and alerts with it. App Review is T+2 past the stated ski-season window. Christmas window is slipping.**

> **Stale prompt notice — Day 70:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v241 → v242)

| Commit | What | Right call? |
|--------|------|-------------|
| `b7f7448` | PR #33 — Full Open-Meteo forecast coverage. Every ski venue gets labeled model depth + 7-day forecast. Every beach gets weather/waves/swell/water temp + NOAA tide where available. server/forecast.js (475 lines) + server/beach-venues.json (1622 lines). proxy.js now caches the bundle — scores from one request instead of hundreds. app.jsx +162 lines. | ✅ **Yes, right work. Wrong timing.** The forecast coverage is a genuine capability upgrade — bundled caching is better architecture than the per-venue fetch scatter. But it shipped to main before the VPS could receive it. The proxy now `require('./forecast')` at line 10 and the VPS doesn't have that file. This is the same pattern as PR #30 (snow.js). The repo is 4 PRs ahead of production. |
| `8f01dea` | PR #32 — Fallback for phones still on the old proxy. | ✅ **Yes.** Defensive. Keeps the app working while the VPS catches up. |

**24-hour assessment:** Jack is building fast. The decisions are right — forecast bundling, real snow reports, iOS sign-in fix, batch fares. The execution pattern is the problem: features land on main before the VPS catches up. The VPS is now a dependency bomb. The gap between repo and production is 4 PRs (PRs #29–#33) covering snow reports, forecast coverage, iOS sign-in, and batch fares. None of it is live for users.

---

## Overnight Activity

PR #33 merged Dec 14 at 21:38 PST. It's good work — NOAA tide data for US beach venues is a differentiator nobody else has. The bundled cache architecture (one request → all data) is the right call for performance.

The pattern to flag: proxy.js now has THREE external `require()` calls at startup:
```js
const snow = require('./snow');      // PR #30
const forecast = require('./forecast');  // PR #33
```

Each PR that adds a server-side module without simultaneously deploying it widens the restart risk window. The VPS is operating normally right now because it's running the pre-PR-#29 codebase. But any event that triggers a pm2 restart (OOM kill, server reboot, Caddy chain restart) will start the NEW proxy.js — which will immediately crash looking for snow.js and forecast.js.

---

## Bug Triage

### 🔴 P0 — VPS deploy is now crash-prevention (5-file deploy required)

proxy.js (line 9-10) hard-requires snow.js and forecast.js at startup. The VPS does not have these files. The deploy command is now:

```bash
# From local machine (before SSH):
scp server/proxy.js server/snow.js server/forecast.js \
    server/beach-venues.json server/ski-venues.json \
    root@198.199.80.21:/opt/peakly-proxy/

# On VPS:
ssh root@198.199.80.21
cd /opt/peakly-proxy && pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Verify: `wx_cache_size` populates, snow/forecast endpoint returns data, no "Cannot find module" errors in pm2 logs. **~10 minutes.**

### 🔴 P0 — App Review T+2, ski window status unknown

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1. Stated deadline was Dec 13. Two states:

- **If Jack replied Dec 13:** Still in review. Christmas approval (~25% odds given holiday queue) is possible. No action needed except checking ASC status.
- **If Jack has NOT replied:** Submission may be auto-closing or already closed. Opening ASC takes 60 seconds. `docs/APP_REVIEW_NOTES_SHORT.txt` is paste-ready. If it's still alive, reply NOW.

The Christmas ski traffic window (Dec 20–Jan 4) has a ~1-week review buffer. We are at Dec 15. It's tight but not impossible if the submission is still live.

### 🟡 P1 — 32 stale remote branches

Growing by 2/day. No urgency but the signal is noise accumulation. Post-launch cleanup:
```bash
git branch -r | grep -E 'origin/(claude|cursor)/' | sed 's|origin/||' | xargs git push origin --delete
```
Scan the cursor/* branches before deleting — several had real code.

### ✅ Green (no action needed)

- 404 venues, 0 dups, braces 5926/5926 ✅
- BASE_PRICES 100%, AP_CONTINENT 100%, AIRPORT_COORDS 100% ✅
- lateSeason 15 venues ✅
- Sentry live ✅
- GEAR_ITEMS 0 ✅
- Build stamp `20261215a` current ✅

---

## Priority List — Top 3 Only

### 1. SHIP — VPS 5-file deploy (Jack-only, 10 minutes, P0 crash-prevention)

This is not a "nice to have." The proxy will crash on its next restart without it. Everything built in PRs #29–#33 is dead to users until this lands. Run the scp + pm2 restart. Verify health endpoint.

**What goes live when you do this:**
- Real resort snow reports (SNOTEL + MtnPowder)
- Full 7-day forecast bundled per venue
- NOAA tide data for US beach venues
- Batch fare fetching (faster Explore load)
- iOS sign-in via proxy (unblocks App Store usability)

### 2. SHIP — App Review: check ASC status NOW (Jack-only, 2 minutes)

Open App Store Connect. If submission `468d466e` is still awaiting reply: paste `docs/APP_REVIEW_NOTES_SHORT.txt`. If it's closed: resubmit with the existing build (bump is not required for a resubmit on the same binary). The Christmas window is at risk but not gone.

### 3. DEFER — Everything else until P0s are cleared

Photos, venue adds, structured data, SRI hashes — all correct priorities. All wrong this week. The sequence is: VPS deploy → App Review reply → photos → Reddit. Don't skip.

---

## Explicit Product Decisions

| Decision | Verdict | Reasoning |
|----------|---------|-----------|
| Add NOAA tide data for non-US beach venues | **DEFER** | Current US tide coverage is a differentiator. International tide APIs (CMEMS, etc.) require new server infrastructure. Wait until US feature is verified live post-VPS deploy. |
| Stale branch cleanup (32 branches) | **DEFER until App Review clears** | Low-noise chore. Not worth the context switch during a live submission window. Schedule for the first week of January. |
| JSON-LD structured data | **CUT until 500 users** | SEO is 94/100. App Store + Reddit drives the first 5K users, not search. Revisit in spring. |
| Reopen Peakly Pro | **CUT** | <1K MAU. No revenue pressure. Table this until post-1K. |
| Tags thin-coverage cleanup (225 venues at 2 tags) | **DEFER to January sprint** | Affects search/filter quality but users aren't hitting the filter wall at current scale. |

---

## Success Criteria

**90-day projection (Feb 2026):** 5K–8K users. What gets us to 8K, not 5K:

1. **App Store live by Dec 20** — Christmas ski traffic is the highest-intent ski-search week of the year. Miss it and the next comparable window is MLK weekend in January (smaller). This window is slipping.
2. **VPS deploy before the Reddit post** — the product's headline feature (real snow reports, full forecast) showing "no data" on launch day kills the upvote signal. Post nothing until VPS is current.
3. **Photos on marquee venues** — the top 20 ski + 20 beach venues need real photos. Generic stock loses the scroll. This is the Reddit post's visual quality gate.
4. **SEO at 95+** — structured data + h1 fix gets us there. 3–5% organic lift at scale. Worth doing in January, not now.

**The single metric that changes the trajectory:** App Store live before Dec 25. Everything else is multiplier, not inflection.

---

## One Product Risk Nobody Is Talking About

**The 4-PR deployment gap is becoming a shipping pattern, not an exception.**

PR #29, #30, #31, #32, #33 — five consecutive PRs shipped to main without a corresponding VPS deploy. The assumption baked into the development workflow is "the app has fallbacks everywhere, so shipping to main before VPS is fine." That's true until it isn't — and PR #33 just made it not fine. The fallback chain doesn't protect against a pm2 crash from a missing module at startup.

The deeper risk: as the server-side grows (snow.js, forecast.js, beach-venues.json, ski-venues.json — 2,500+ lines of new server code shipped in 2 weeks), the VPS deploy becomes increasingly non-trivial. Right now it's a 5-file scp. After the next two server PRs it might be 7 files plus an npm install step. 

The fix is structural: either (a) a deploy script that's always run after any server/* merge, or (b) the VPS becomes a git clone and `git pull && pm2 restart` is the full deploy. Option (b) is a 30-minute one-time setup. Worth doing before the server grows further.
