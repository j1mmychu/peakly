# Peakly PM Report v234 — 2026-12-07 (LAUNCH DAY +50, Christmas Window: T-6 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +24 days. Christmas window reply deadline: Dec 13 (6 days). VPS Day 118 undeployed. Code freeze Day 37.**

> **Stale prompt notice — Day 62 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v233 → v234)

| Commit | What | Right call? |
|--------|------|-------------|
| `3448d4a` | DevOps report Dec 7 — RED, VPS Day 118, App Review +24d, AIRPORT_COORDS gap P1 (3rd consecutive, unactioned) | ✅ routine |
| `c40c53e` | Content report Dec 7 — 94/100, 404 venues stable, FOR/NAT AP_CONTINENT gaps flagged, 5 lateSeason flags missing, 5 new staged venues (Courmayeur/Alpe d'Huez + Koh Lanta/Langkawi/Siargao) | ✅ routine |

**Zero app code commits for 37 consecutive days.** Code freeze holds. Correct until App Review clears.

**Overnight (Dec 6 → Dec 7) key findings:**

1. **lateSeason flags: 5 confirmed missing.** Content agent cross-referenced CLAUDE.md's authoritative list of 15 against actual app.jsx — only 10 present. Missing: `snowbird`, `zermatt`, `verbier`, `val-thorens`, `engelberg`. These are glacier-tier resorts; without the flag, they hit the off-season cap and score poorly in December/January — exactly when users are booking ski trips. This is a scoring correctness bug in peak ski season.

2. **AP_CONTINENT gap (FOR/NAT) is now 3 consecutive reports unactioned.** Both are Brazilian beach venues (`beach_jericoacoara`, `beach_pipa_brazil`). One-line fix each. The venue integrity guard flags these on every app.jsx commit — meaning the first post-freeze commit will fail the guard until these are addressed.

3. **AIRPORT_COORDS gap still 88. Day 3 of this finding, no code action possible during freeze.** Queue confirmed.

4. **5 new staged venues from Content:** Courmayeur (ski, Italy), Alpe d'Huez (ski, France), Koh Lanta (beach, Thailand), Langkawi (beach, Malaysia), Siargao (beach, Philippines). Courmayeur and Alpe d'Huez are strong Christmas-window ski picks. Staged, not shipped.

---

## Overnight Activity Assessment

**6 days to Dec 13.** Not a week. Six days.

If the App Review auto-closes, re-queue puts us in January at earliest. That's after Christmas. After New Year's. After the natural "where should I ski?" discovery spike that the entire product is built to serve. The 100K download goal has a seasonal shape — missing the Christmas window is not just a delay, it's a compound loss.

The only blocker is a human paste. The reply text is written (`docs/APP_REVIEW_NOTES_SHORT.txt`). The submission ID is known (`468d466e-ab22-4db5-bc51-d897a9bcfb8e`). The resolution center is in App Store Connect. There is no technical work required.

Today is LAUNCH DAY +50. The app has been live on the web for 50 days. The iOS version is blocked by a human action that takes 3 minutes.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +24 days. Reply deadline Dec 13 (6 days). Day counter accelerating.

**Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
**Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
**Action:** App Store Connect → Resolution Center → reply → done

Remaining scenarios tighten daily:
- Reply Dec 7 → review ~Dec 14–23 → Christmas window possible, one re-review margin ← **TODAY**
- Reply Dec 8 → review ~Dec 15–24 → possible Christmas, zero margin
- Reply Dec 9–12 → review ~Dec 16–26 → one re-review = miss ski peak entirely
- Dec 13+ → auto-close → re-queue → January → structural miss on 100K path

**Not a technical problem. One paste. Six days.**

### 🚨 P0-B — VPS Redeploy: Day 118.

Same as yesterday. Two-weekend scoring broken. iOS native proxy blocked. Alert deletion silently fails. 15 minutes via SSH. Ships same session as App Review reply.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 37.

Still live on GitHub. Same GitHub session as App Review reply → delete both branches. 2 minutes.

### 🚨 P1 — lateSeason flags: 5 missing in peak ski season.

**New finding, Day 1. Elevated from content finding to P1.**

`snowbird`, `zermatt`, `verbier`, `val-thorens`, `engelberg` are all missing `lateSeason: true`. Without the flag, these glacier resorts hit the off-season cap and score poorly in December and January. Users searching for ski venues *right now* will see these resorts deprioritized or filtered out — during their actual operating season.

**Decision: SHIP as part of first post-freeze commit, same batch as AIRPORT_COORDS fix and FOR/NAT AP_CONTINENT fix.** No algorithmic risk. 5 one-line additions. Directly impacts scoring quality in Christmas ski window.

### 🚨 P1 — AIRPORT_COORDS gap: 88 venue airports silently bypass distance filter. Day 3.

No change. DevOps has the paste-ready block. First post-freeze commit. Ships same session as lateSeason fixes.

### P1 — AP_CONTINENT gap (FOR, NAT): Day 3.

`beach_jericoacoara` and `beach_pipa_brazil` missing continent data. The venue integrity guard in `auto-push.sh` will block the first post-freeze commit until these are fixed. They're on the commit checklist.

**Decision: SHIP in first post-freeze batch, mandatory — the guard won't pass without it.**

### P1 — FLL (Fort Lauderdale): 0 beach venues. Day 5.

No change. Staged venue exists. Ships in first post-freeze batch.

### P2 — Bracket-walk count 406 vs 404 authoritative. Day 3.

No change. Nested sub-object inflation in the bracket-walker. Zero risk. Revisit before next venue add.

### P2 — 20 stale remote branches. Hard deadline Dec 13.

No change. Same GitHub session as App Review reply. 10 minutes.

### ✅ CLOSED — BASE_PRICES coverage: 100%.

Confirmed clean. No revisit needed.

---

## Three Explicit Product Decisions This Report

**Decision 1: lateSeason fixes → first post-freeze commit, mandatory.**
5 missing flags on glacier-tier resorts in December is a scoring correctness bug at the worst possible time. This is not a "nice to have." These venues are actively in-season and users researching Christmas ski trips are seeing suppressed scores. Ships Day 1 post-freeze alongside AIRPORT_COORDS and AP_CONTINENT fixes — zero additional risk since they're all in the same commit batch.

**Decision 2: Content agent venue proposals (5 today: Courmayeur/Alpe d'Huez ski + Koh Lanta/Langkawi/Siargao beach) → STAGE, do not ship.**
All five are strong. Courmayeur and Alpe d'Huez are especially timely for Christmas ski discovery. Code freeze holds. Stage only. Queue for first post-freeze batch.

**Decision 3: First post-freeze commit scope is now locked — no additions.**
The first commit post-App-Review-clearance has a fixed scope: AIRPORT_COORDS (88 airports), lateSeason flags (5 venues), AP_CONTINENT gaps (FOR, NAT), FLL venue(s). No scope creep. No "while we're in there" additions. Surgical. Verified. Shipped.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 6 days. One paste. `docs/APP_REVIEW_NOTES_SHORT.txt`.**
Nothing else moves until this is done.

**#2 — VPS Redeploy + stale branch cleanup. Same session as App Review reply.**
Bundle: proxy.js deploy, pm2 restart, branch deletes. 25 minutes total. All three items use the same tooling context (SSH for VPS, GitHub session for branches).

**#3 — First post-freeze commit: AIRPORT_COORDS + lateSeason + AP_CONTINENT + FLL.**
Locked scope. Ships the day App Review clears. DevOps has the paste-ready blocks. No decisions needed at that moment — just apply and verify.

---

## Features REJECTED This Week

| Feature | Reason |
|---------|--------|
| JSON-LD structured data | SEO uplift requires traffic to measure. Post-launch only. CUT until Reddit launch. |
| Venue deep links | Deferred before Reddit launch. Confirm: DEFER. |
| Bracket-walk fix | P2 cosmetic. No functional impact. DEFER until it blocks something. |
| Additional venue staging beyond queue | Venue backlog risk (see below). Cap enforced. Stage only top-impact gaps. |
| Any new feature development | App Review is P0. Everything else is noise. |

---

## Success Criteria

**What defines success at 90 days:**
- 5K users: conversion from one Reddit/HN post, retained by weekly score emails
- 8K users: requires App Store live before Christmas, distance filter working, geographic hub coverage

**What has to be true for 8K, not 5K:**
1. **App Store live before Dec 25.** This is the entire leverage point. Miss it and the 8K number is structurally off the table.
2. **lateSeason + AIRPORT_COORDS fixes shipped.** The product's core promises — "best weekend," "within Nhr flight" — need to be true before the marketing push.
3. **FLL + hub coverage.** Broader geo reach means more of the people who see the Reddit post find Peakly relevant.

**Current 90-day projection:** 5K–8K. The 8K scenario requires App Review reply this week. The window is 6 days.

---

## One Product Risk Nobody Is Talking About

**The scoring correctness gap in Christmas ski season is active right now.**

Five glacier-tier resorts — Zermatt, Verbier, Val Thorens, Snowbird, Engelberg — are missing their `lateSeason: true` flags. In December, these venues are in full operation with deep snowpack. Without the flag, the off-season binary cap applies and they score poorly. A user in December who searches for European ski venues and sees Zermatt ranked below mid-tier resorts has experienced a trust-breaking moment they'll never come back from.

The lateSeason fix is trivial (5 one-line additions). The scoring bug is active during the exact season the product exists to serve. This is the kind of silent correctness failure that doesn't show up in Sentry — it just makes users think the app doesn't know what it's talking about.

This ships in the first post-freeze commit. Not negotiable.

---

*Report generated by scheduled PM agent (v234). Next run: 2026-12-08.*
