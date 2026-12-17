# Peakly PM Report v244 — 2026-12-17 (LAUNCH DAY +60, App Review T+4, VPS Day 128)

**Status: 🔴 RED — VPS deploy is now Day 4 overdue. 7-file deploy required. Christmas ski traffic opens in 3 days. App Review T+4 past the ski window.**

> **Stale prompt notice — Day 72:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v243 → v244)

| Commit | What | Right call? |
|--------|------|-------------|
| `04484fd` | **PR #37** — Fare-settling: empty exact-date responses now fall through to a `fare-lookup.js` catalog walk instead of silently dropping. New 8s-timeout logic per airport. Cards previously showed no price or stalled past 10s; now settle in a few seconds with either a real fare or **"Check flights"** (no dollar shown). New `server/fare-lookup.js` (209 lines) + `server/fare-policy.js` (59 lines) added to the server. | ✅ **Right call.** The fare honesty change from PR #35 (show price only when it's the exact trip) left many cards blank or stalling. PR #37 fixes the UX without reverting honesty: fast settle + honest fallback. The two new server files are the problem — they add to the VPS deploy list, which is now 7 files. |
| `df92b3c` | **PR #36** — Stop TestFlight minting a dev cert every run. | ✅ Infrastructure fix. CI pipeline correctness. |
| `0f86f88` | **PR #35** — Show flight price only when it matches the exact dates the booking link opens. | ✅ **Essential honesty fix.** The old nearest-date fallback showed wrong fares. Users opened Aviasales and saw a different price. This was an active trust destroyer. |
| `fecd155` | Daily DevOps report (automated) | ✅ Routine |
| `73b1773` | Daily Content report (automated) — +5 venues: la-plagne, megève (ski), beach_seminyak, beach_ko_lanta, beach_ko_tao (beach) | ✅ Right. 404 venues, peak season relevance. |

**Overnight assessment (Dec 16 → Dec 17):** Three real PRs merged in 24 hours, all correct. The fare-accuracy arc (PR #35 honesty → PR #37 UX recovery) is a good pattern — fix the trust problem first, then fix the experience, don't do it backwards. The server complexity tax keeps growing: PR #37 adds 2 more server files to the deploy list. We're at 7 required files for the next VPS deploy. The VPS is now 4 days behind main on a live-traffic-approaching product.

---

## Overnight Activity (Dec 16 → Dec 17)

Three PRs merged. Zero VPS deploys. App Review status unknown (Jack hasn't confirmed reply or resubmit).

The fare-settling change (PR #37) is live on GitHub Pages. Users on the web app get the faster fare resolution. Users on TestFlight still get old code until VPS is deployed (fare-lookup.js and fare-policy.js require the server side to actually run the catalog walk). The VPS/main divergence gap is now **4 PRs deep** (PRs #34, #35, #36 partial, #37).

---

## Bug Triage

### 🔴 P0-1 — VPS deploy: Day 128, now requires 7 files

**What's broken:** `proxy.js` on main requires 4 modules that have never been deployed to the VPS:

| File | Merged | Required by |
|------|--------|-------------|
| `server/snow.js` | PR #33 (Dec 14) | proxy.js line 9 |
| `server/forecast.js` | PR #33 (Dec 14) | proxy.js line 10 |
| `server/fare-policy.js` | PR #37 (Dec 17) | proxy.js line 11 |
| `server/fare-lookup.js` | PR #37 (Dec 17) | proxy.js line 12 |

Plus two data files required by `forecast.js`:
- `server/ski-venues.json`
- `server/beach-venues.json`

Plus `server/proxy.js` itself.

**7 files total. Exact SCP command:**
```bash
# From local peakly/ directory:
scp server/proxy.js \
    server/snow.js \
    server/forecast.js \
    server/fare-lookup.js \
    server/fare-policy.js \
    server/ski-venues.json \
    server/beach-venues.json \
    root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Verify: `/health` shows `snow`, `forecast`, `fare_lookup` keys. No "Cannot find module" in pm2 logs (`pm2 logs peakly-proxy --lines 20`).

**Time to fix:** 10 minutes. Christmas ski traffic starts in 3 days. Snow depth scoring is currently dead for every ski venue.

### 🔴 P0-2 — App Review T+4: Christmas window is closing

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e`. Guideline 2.1. The App Store holiday review queue slows ~50% from Dec 23. Today (Dec 17) is effectively the last day to get into the queue with a realistic shot at pre-Christmas approval.

**If submission is still alive:** Paste `docs/APP_REVIEW_NOTES_SHORT.txt` into ASC today. Done in 2 minutes.
**If submission is closed:** Resubmit the existing binary immediately. The binary is built and in TestFlight — no Xcode run needed.

Missing the ski window costs 3 months of organic "ski weekend" App Store search traffic. This is not a minor delay.

### 🟡 P1 — Cache buster: `20261217b` is current ✅ (DevOps confirms today's date)

DevOps report shows cache stamp `20261217b` and cache lockstep across app.jsx/sw.js/index.html all green. This cleared itself with the Dec 17 Content agent run. No action needed.

### ✅ Green

- 404 venues, 0 dups, braces 6032/6032 ✅
- BASE_PRICES 100% ✅ (Content confirms; DevOps "6%" is a counting bug in the agent — Content's direct eval is authoritative)
- AP_CONTINENT + AIRPORT_COORDS 100% ✅
- lateSeason 15 venues ✅
- Sentry live ✅
- GEAR_ITEMS 0 ✅
- Cache stamp `20261217b` current ✅

---

## Priority List — Top 3 Only

### 1. SHIP — VPS 7-file deploy (Jack-only, 10 min, today)

The SCP command is above. Blocking: snow depth scoring for Christmas ski planners, fare-settling server logic, iOS magic-link auth (proxy.js URL rewrite from PR #34). Every day of delay is a day where users who open the app for Christmas ski trip planning get broken scoring and stalling fares.

### 2. SHIP — Reply to App Review (Jack-only, 2 min, today)

Check ASC submission `468d466e`. If alive: paste `docs/APP_REVIEW_NOTES_SHORT.txt`. If closed: resubmit. Dec 17 is the last realistic pre-Christmas approval window. Missing it means waiting until January for App Store organic traffic on ski searches.

### 3. SHIP — Wire git on the VPS (Jack-only, 20 min, this week)

The deploy list just grew from 5 to 7 files in 48 hours. The VPS is not going to get simpler. Before the next server-side PR (there will be one), spend 20 minutes wiring git on the server so deploys become `git pull && pm2 restart`. The manual SCP pattern will cause a missed file on a rushed deploy, and it'll happen during peak traffic.

```bash
# One-time VPS setup:
ssh root@198.199.80.21
git clone https://github.com/j1mmychu/peakly.git /opt/peakly-proxy-git
cd /opt/peakly-proxy-git/server
pm2 start proxy.js --name peakly-proxy-git
# point Caddy to the new pm2 process, retire the hand-copied dir
```

Future deploys become: `git pull && pm2 restart peakly-proxy`

---

## Explicit Product Decisions This Report

| Item | Decision | Reasoning |
|------|----------|-----------|
| VPS git-deploy automation | **SHIP: this week, before the next server PR** | Complexity is compounding. 7-file manual SCP is not sustainable. 20-minute one-time fix. |
| Stale branches (36, growing ~2/day) | **CUT until January** | Noise. Don't touch during App Review window. |
| Tags thin coverage (225/404 venues ≤2 tags) | **DEFER to January** | No user is bouncing because a venue has 2 tags instead of 4. Ship growth first. |
| International tide/surf data (CMEMS, Copernicus) | **CUT until 500 users** | NOAA US tide isn't even live yet (blocked on P0-1). No scope expansion until existing features are deployed and working. |
| Peakly Pro revival | **CUT until 1K MAU** | <100 MAU confirmed. No revenue pressure. |

---

## Features Rejected This Week

| Feature | Reason |
|---------|--------|
| H1 static fallback for SEO | SEO is 94/100. App Store + Reddit is the distribution lever at <1K users. Not worth the engineering attention. |
| Hotel booking in deal score | Still v2. Scope during active App Review window is how apps accumulate unfinished features that reviewers flag. |
| JSON-LD structured data | SEO is not the constraint for the first 5K users. Reddit and App Store are. |
| New venue categories (climbing, hiking, etc.) | CLAUDE.md is explicit: "Do NOT add a category back without explicit launch-scope decision." Skiing + beach is the brand. Don't dilute it pre-launch. |

---

## Success Criteria

**What defines success at 90 days (March 2027)?**
- 5K users: Reddit launch + App Store approval + natural compounding through ski season
- 8K users: same + at least one earned media hit + functioning magic-link auth driving cross-device retention

**What has to be true for 8K, not 5K:**
1. App Store approved before Dec 20 — ski season discovery window is Nov–Jan
2. VPS deployed before Christmas traffic arrives — snow scoring is the core ski-venue differentiator
3. At least one earned distribution: r/skiing, r/travel, or a ski blog mention
4. Magic-link auth working end-to-end — the trust moment that converts a curiosity tap into a retained user

**Current 90-day risk:** VPS Day 128, App Review T+4. If both stay unresolved through Christmas, the first real traffic wave (Dec 20–Jan 2 ski planners) hits a product with broken snow scoring and no App Store presence. That's the scenario that lands at 2K users instead of 5K.

---

## One Product Risk Nobody Is Talking About

**The fare-accuracy arc is now creating UI dead zones at the worst possible time.**

PR #35 (honesty: show price only when exact) + PR #37 (settle fast: show "Check flights" on empty) is the right sequence. But the current state is: a significant fraction of venue cards show no dollar amount and a "Check flights" button — especially for less common routes. For a user opening the app for the first time during Christmas week, a grid of "Check flights" buttons looks like a broken product, not a principled product.

The VPS deploy (which wires fare-lookup.js and fare-policy.js server-side) is the full fix. But even after that, routes without Travelpayouts coverage will always show "Check flights." There is no current plan for what that fraction is or whether it's acceptable UX at launch.

**Before the Reddit post:** instrument the actual empty-fare rate (what % of venue-cards show "Check flights" vs a dollar amount for a typical US user). If it's >40%, the honesty is correct but the product looks incomplete to new users. The fix might be as simple as showing `~$X` (the BASE_PRICES estimate) in the button text as a floor even when no live fare exists — but that's a product call, not an engineering call, and it needs to be made before the first big traffic wave arrives.

---

*PM v244 — automated run, 2026-12-17 UTC*
