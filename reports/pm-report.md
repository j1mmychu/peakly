# Peakly PM Report v233 — 2026-12-06 (LAUNCH DAY +49, Christmas Window: T-7 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +23 days. Christmas window reply deadline: Dec 13 (7 days). VPS Day 117 undeployed. Code freeze Day 36.**

> **Stale prompt notice — Day 61 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v232 → v233)

| Commit | What | Right call? |
|--------|------|-------------|
| `c0d9b86` | DevOps report Dec 6 — RED, VPS Day 117, App Review +23d, AIRPORT_COORDS gap updated to 88 airports | ✅ routine |
| `cc7067a` | Content report Dec 6 — 94/100, 404 venues clean, 5 new staged venues (Flaine/Wengen/Davos ski + Lakshadweep/Réunion beach), 71 out-of-season beach venues flagged (scoring handles correctly) | ✅ routine |

**Zero app code commits for 36 consecutive days.** Code freeze holds. Correct.

**Overnight (Dec 5 → Dec 6) key findings:**
1. **AIRPORT_COORDS gap revised upward: 88 airports** (was PM's estimate of 77). DevOps ran a precise diff of `ALL_AIRPORTS` vs `AIRPORT_COORDS`. Includes LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, plus US cities like CLT, OAK, MCI. Every international user picking one of these as home airport gets a silent distance-filter bypass. This is not a cosmetic bug. The "within Nhr flight" chip is a core trust signal and it's broken for a large share of potential users.
2. **DevOps report includes a paste-ready fix** for all 88 airports — full `AIRPORT_COORDS` additions in `app.jsx` format. This is a ~2hr task with no algorithmic risk. Ships as the first post-freeze commit.
3. **Content score 94/100** — recovery from yesterday's 88. No data regressions. 5 new staged venues validated and ready for the post-freeze batch.
4. **Venue backlog continues growing** — staged venues include ski content for the peak Christmas window. Every day of freeze is a day we can't ship Flaine or Wengen.

---

## Overnight Activity Assessment

**7 days to Dec 13.** The window is functionally closed if App Review doesn't get a reply this week.

The gap between "Dec 13 reply" and "miss ski season" is ~3 re-review cycles. We have no margin. This report is v233. The App Review has been unresponded to for 23 days. If it auto-closes, we re-queue into January — after Christmas, after New Year's, after the peak ski-discovery window that justifies this entire build.

One action. One paste. That's it.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +23 days. Reply deadline Dec 13 (7 days).

**This is the only metric that matters this week.**

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Remaining scenarios:**
- Reply Dec 6 → review clears Dec 13–22 → strong Christmas window, one re-review margin ← **TODAY**
- Reply Dec 7–8 → review clears Dec 14–23 → possible Christmas, no margin
- Reply Dec 9–12 → review clears Dec 16–26 → one re-review = miss ski peak
- Dec 13+ → auto-close → re-queue → January → miss it entirely

**Not a technical problem. One paste.**

### 🚨 P0-B — VPS Redeploy: Day 117.

No change. Two-weekend scoring broken. iOS native proxy blocked. Alert deletion fails silently. 15 minutes.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 36.

Still live on GitHub. Visible during App Review. Delete in the same GitHub session as the App Review reply.

### P1 — AIRPORT_COORDS gap: 88 venue airports silently bypass distance filter.

Revised up from 77 to **88** by DevOps today. Includes LHR, CDG, AMS, FRA, and most major international airports. Every international user is affected. The "within Nhr flight" chip is core to the spontaneous-travel pitch — if it lies, the product lies.

**Decision: SHIP as first post-freeze commit, same session as the stale-branch cleanup.**
DevOps has the paste-ready fix. No algorithmic risk. ~2hr to verify and commit.

### P1 — FLL (Fort Lauderdale): 0 beach venues. Day 4.

**Decision: SHIP in first post-freeze batch alongside AIRPORT_COORDS fix.** Content has validated Fort Lauderdale Beach already. Top-5 US departure hub with zero local venues is a gap in the product's geographic promise.

### P2 — Bracket-walk count 406 vs 404 authoritative. Day 2.

No change. Almost certainly nested sub-object inflation in the bracket-walker. Authoritative eval count (134 + 270 = 404) is clean. Zero risk today. Revisit before next venue add.

### P2 — 20 stale remote branches. Hard deadline Dec 13.

**Decision: DELETE in the same GitHub session as the App Review reply.** Same session. Same 10 minutes.

### ✅ CLOSED — BASE_PRICES coverage: 100%.

Formally closed v232. No change.

---

## Three Explicit Product Decisions This Report

**Decision 1: AIRPORT_COORDS gap → ships as first post-freeze commit, not deferred further.**
Yesterday's decision was "SHIP post-freeze, before Reddit launch." Today's DevOps update revised the gap from 77 to 88 airports — all major international hubs included. This is worse than estimated. It ships Day 1 post-freeze, period. No further deferral.

**Decision 2: Content agent venue proposals (5 today: Flaine, Wengen, Davos ski + Lakshadweep, Réunion beach) → STAGE, do not ship.**
All five are strong additions. Flaine and Wengen are peak Christmas-window ski venues that would directly serve App Store discovery during ski season. They don't ship today because code freeze holds until App Review clears. Staged and ready.

**Decision 3: 20 stale branches → DELETE Dec 13 hard deadline, no extension.**
This is now 36 days since the last code commit. These branches are either merged or abandoned. They create noise in the repo and present poorly if App Review team looks at the GitHub page. No extension on Dec 13.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 7 days. One paste. `docs/APP_REVIEW_NOTES_SHORT.txt`.**
Nothing else moves. Not the VPS. Not venue adds. Not the AIRPORT_COORDS fix. This first.

**#2 — VPS Redeploy. Same SSH session. Day 117.**
Bundle with Open #23 (disk cache). 15 minutes. Unlocks two-weekend scoring, iOS proxy, alert deletion. This should have shipped 4 months ago.

**#3 — AIRPORT_COORDS fix. First app.jsx commit post-freeze.**
DevOps has the paste-ready block. 88 airports. No algorithmic risk. Ships the same day App Review clears and code freeze lifts.

---

## Features REJECTED This Week

| Feature | Reason |
|---------|--------|
| JSON-LD structured data | SEO uplift requires traffic to measure. No users. Post-launch only. CUT until Reddit launch. |
| ID format standardization (hyphens vs underscores) | Zero functional impact. Cosmetic churn. CUT. |
| Venue deep links | Correctly deferred before Reddit launch. Confirm: DEFER. |
| Lakshadweep + Réunion beach staging | Strong venues. Can't ship during freeze. Stage only. |
| Bracket-walk count investigation | P2 cosmetic. No action this week. DEFER. |

---

## Success Criteria

**What defines success at 90 days:**
- 5K users: conversion from one Reddit/HN post, retained by weekly score emails
- 8K users: requires at least one secondary channel (organic App Store discovery, word-of-mouth, geographic reach). The 5K→8K gap is a distribution question, not a product one.

**What has to be true for 8K, not 5K:**
1. **App Store live before Christmas** — this is now the single most leveraged decision. Miss this window and 90-day 8K becomes structurally impossible.
2. **Distance filter actually works** — 88-airport AIRPORT_COORDS gap closed before any marketing push. The "within Nhr flight" chip is the pitch.
3. **FLL + hub gaps filled** — Fort Lauderdale, Charlotte, international hub coverage. Broader geo reach = more people for whom Peakly is relevant.

**Current 90-day projection:** 5K–8K. The 8K number requires App Store live before Dec 25. That requires App Review reply this week.

---

## One Product Risk Nobody Is Talking About

**The venue pipeline is becoming a maintenance tax.**

We now have 404 venues, ~88 unvalidated staged, and 5 new proposals per day from the content agent. Post-freeze, this becomes a weekly task: validate ~35 venues, review rejects, stage the rest. Without a clear cap and a shipping cadence, the content agent loop compounds into a 150-venue backlog by February and a shipping pattern that looks like "dump 50 venues every 3 weeks" rather than a curated catalog.

The right system: **cap the catalog at 450 total for v1**, ship in batches of 10 max per week, and change the content agent directive from "propose 5 venues/day" to "audit data quality on existing venues + propose 1–2 high-impact gaps only." Quality > quantity. 404 venues is already more than any user will ever see in a single session.

---

*Report generated by scheduled PM agent. Next run: 2026-12-07.*
