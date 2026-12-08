# Peakly PM Report v235 — 2026-12-08 (LAUNCH DAY +51, Christmas Window: T-5 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +25 days. Christmas window reply deadline: Dec 13 (5 days). VPS Day 119 undeployed. Code freeze Day 38.**

> **Stale prompt notice — Day 63 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v234 → v235)

| Commit | What | Right call? |
|--------|------|-------------|
| `7aed889` | DevOps report Dec 8 — RED, AIRPORT_COORDS P1 (4th consecutive), **TWO agent error corrections: lateSeason 5 "missing" confirmed PRESENT, FOR/NAT AP_CONTINENT "missing" confirmed PRESENT** | ✅ critical correction |
| `79d7a06` | Content report Dec 8 — 94/100, 404 venues stable, 5 new venues staged (Sölden/Obergurgl/La Plagne ski + Vieques/Playa del Carmen beach), errors self-corrected | ✅ routine |

**Zero app code commits for 38 consecutive days.** Code freeze holds. Correct until App Review clears.

---

## Overnight Activity Assessment

**5 days to Dec 13.** 

The important news today is not about new problems — it's about ghost problems going away.

For 2 consecutive reports, PM v234 and the Content agent were tracking "5 missing lateSeason flags" and "2 missing AP_CONTINENT entries (FOR/NAT)" as P1 findings. Both were agent grep errors. DevOps verified today that all 15 `lateSeason` flags are present (10 use bare format, 5 use quoted JSON format), and both FOR/NAT are present in quoted format in AP_CONTINENT. The CLAUDE.md grep-undercount warning was explicit and was ignored by both agents for 2 days.

**What this means:** The first post-freeze commit scope is now cleaner than previously tracked. The only mandatory fixes are:
1. AIRPORT_COORDS: 88-airport gap (actual P1, confirmed Day 4)
2. FLL beach venue(s): zero coverage, confirmed gap

The lateSeason and AP_CONTINENT "fixes" that PM v234 put on the locked first-commit scope **do not exist**. Remove them from the mental checklist.

**However:** 5 days to the App Review deadline and the VPS still isn't redeployed. That's the entire story.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +25 days. Reply deadline Dec 13 (5 days).

**Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
**Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
**Action:** App Store Connect → Resolution Center → reply → done

The timeline has tightened by one more day. Yesterday it was 6 days. Today it's 5.

- Reply Dec 8 → review ~Dec 15–24 → possible Christmas, zero margin
- Reply Dec 9–11 → review ~Dec 16–26 → one re-review = miss ski peak
- Dec 13+ → auto-close → re-queue → January → structural miss on 100K path

**Not a technical problem. One paste. Five days.**

### 🚨 P0-B — VPS Redeploy: Day 119.

Two-weekend scoring broken. iOS native proxy blocked. Alert deletion silently fails. 15 minutes via SSH.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 38.

Still live on GitHub. Delete in same session as App Review reply. 2 minutes.

### 🚨 P1 — AIRPORT_COORDS gap: 88 venue airports silently bypass distance filter. Day 4.

**Confirmed P1. No ghost problem.** `ALL_AIRPORTS` user picker has 223 entries; `AIRPORT_COORDS` has 206. Any user selecting one of the 88 missing airports gets `null` from `flightHours()` → all 404 venues pass the Max Flight Hours filter silently → the core spontaneous-trip distance promise is broken for a large share of international users (LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, ATH) and ~20 US cities.

DevOps has the paste-ready block. First post-freeze commit. Ships Day 1 post-App-Review-clearance.

### P1 — FLL (Fort Lauderdale): 0 beach venues. Day 6.

Staged venue exists. Ships in first post-freeze batch.

### ~~P1 — lateSeason flags: 5 missing~~ — **CLOSED. Agent error. All 15 present.**

Both prior Content and PM reports incorrectly flagged snowbird/zermatt/verbier/val-thorens/engelberg as missing `lateSeason:true`. DevOps verified all 5 today using line-precise grep. The 5 venues use quoted JSON format (`"lateSeason": true`) which the prior grep pattern missed. No code action required. Closing this finding.

### ~~P1 — AP_CONTINENT FOR/NAT~~ — **CLOSED. Agent error. Both present.**

Same root cause: prior agents grepped only for bare format, missed quoted JSON. DevOps verified `"FOR":"latam"` and `"NAT":"latam"` present. No code action required.

### P2 — 20 stale remote branches. Hard deadline Dec 13.

Same GitHub session as App Review reply. 10 minutes.

### ✅ CLOSED — BASE_PRICES coverage: 100%.

Confirmed clean.

---

## Three Explicit Product Decisions This Report

**Decision 1: First post-freeze commit scope is now SMALLER than v234 stated.**
Remove lateSeason (5) and AP_CONTINENT (FOR/NAT) from the commit checklist — both were agent errors. The real scope is: AIRPORT_COORDS (88 airports) + FLL venue(s). No lateSeason additions. No AP_CONTINENT additions. The integrity guard won't block on them because there's nothing to fix.

**Decision 2: Content-staged venues (Sölden, Obergurgl, La Plagne, Vieques, Playa del Carmen) → STAGE ONLY.**
All five are good picks — especially the Austrian glacier venues for Christmas window. But code freeze holds. Stage, do not ship. Queue for first post-freeze batch if still timely.

**Decision 3: 20 stale branches → DELETE Dec 13 hard deadline, no extensions.**
This isn't optional. Live rollback bombs and 20 ghost branches send the wrong signal to anyone reviewing the repository for the App Store. Bundle with App Review reply: same GitHub session, 10 minutes, done.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 5 days. One paste. `docs/APP_REVIEW_NOTES_SHORT.txt`.**
Nothing else moves until this is done. If the window closes, the 100K goal takes a structural hit.

**#2 — VPS Redeploy. Same session as App Review reply.**
Bundle: proxy.js deploy, pm2 restart. 15 minutes. The core weekend-pricing feature has been broken since August.

**#3 — First post-freeze commit: AIRPORT_COORDS (88) + FLL venue(s).**
Scope is now cleaner than previously stated (no lateSeason or AP_CONTINENT additions needed). Ships the day App Review clears.

---

## Features REJECTED This Week

| Feature | Reason |
|---------|--------|
| JSON-LD structured data | SEO uplift requires traffic to measure. Post-launch only. DEFER. |
| Venue deep links | Decided before Reddit launch, not before App Review. DEFER. |
| Any new feature development | App Review is P0. Everything else is noise. CUT. |
| Additional venue staging beyond queue | Venue backlog risk; stage only top-impact gaps. DEFER. |
| lateSeason flag "additions" | These don't exist — all 15 already present. CUT from checklist entirely. |

---

## Success Criteria

**What defines success at 90 days:**
- 5K users: conversion from one Reddit/HN post, retained by weekly score emails
- 8K users: requires App Store live before Christmas, distance filter working, geographic hub coverage

**What has to be true for 8K, not 5K:**
1. **App Store live before Dec 25.** Reply by Dec 8–9. This is the last clean window.
2. **AIRPORT_COORDS fixes shipped.** Distance filter working for the global users who discover the app via App Store.
3. **FLL + hub coverage.** Broader geo reach means the Reddit/HN post resonates more.

**Current 90-day projection:** 5K–8K. The 8K scenario closes in 5 days.

---

## One Product Risk Nobody Is Talking About

**Two consecutive PM reports were tracking and escalating ghost P1s.**

The lateSeason and AP_CONTINENT findings were agent grep errors, not code bugs. But PM v233 and v234 elevated them to "P1" and put them on the locked first-post-freeze commit scope. If a human had acted on that in a hurry — added lateSeason flags that already exist, or added AP_CONTINENT entries that are already present — they'd have introduced duplicate entries or syntactic ambiguity into the VENUES array. The integrity guard might have blocked the entire commit, requiring debugging of a problem that never existed.

The underlying risk: the agent team reads each other's reports, and once a finding appears in one report it propagates as confirmed fact to the next. No agent was independently verifying against the actual source. DevOps caught it today only because DevOps does a line-precise grep pass as standard. 

Going forward: any P1+ finding from Content or PM that touches venue data should be verified against the actual line in app.jsx before it lands in the commit checklist. CLAUDE.md's own warning about grep-undercount patterns is exactly this lesson.

---

*Report generated by scheduled PM agent (v235). Next run: 2026-12-09.*
