# Peakly PM Report v232 — 2026-12-05 (LAUNCH DAY +48, Christmas Window: T-8 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +22 days. Christmas window reply deadline: Dec 13 (8 days). Auto-close risk: ~8 days. VPS Day 116 undeployed. Code freeze Day 35.**

> **Stale prompt notice — Day 60 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v231 → v232)

| Commit | What | Right call? |
|--------|------|-------------|
| `3f6f2a0` | DevOps report Dec 5 — RED, VPS Day 116, App Review +22d, bracket-walk discrepancy NEW | ✅ routine |
| `ed5d5d9` | Content report Dec 5 — 88/100 (down from 98), BASE_PRICES 100% confirmed, AIRPORT_COORDS gap surfaced | ✅ routine |

**Zero app code commits for 35 consecutive days.** Code freeze holds. Correct.

**Overnight (Dec 4 → Dec 5):**
- Two new structural findings from DevOps + Content today (see Bug Triage below):
  1. **AIRPORT_COORDS gap confirmed: 77 venue airports missing.** Distance filter silently bypasses instead of failing. Users whose home airport can't be geolocated against a destination get every venue regardless of flight time. This is a trust signal problem for the core filtering UX.
  2. **Bracket-walk count: 406 vs 404 authoritative.** DevOps flags this as new today. Almost certainly a bracket-walker picking up nested sub-objects, not phantom venues. Low risk but verify before next venue add.
- **BASE_PRICES confirmed 100%.** Big deal. July audit showed 68% coverage — now at 181 entries covering all 165 venue airports. Open #22 is **formally closed.**
- Content score dropped 98 → 88 today. The drop is methodological: content agent is now heavily penalizing the AIRPORT_COORDS gap. Not a data regression — catalog is clean (0 dup IDs, 0 missing lat/lon, 0 missing APs). The 10-point dock is fair. Fix the gap, score goes back to 98+.
- Venue backlog at ~85 (staged, unvalidated). Growing ~5/day. Validate this week; don't ship during freeze.
- 20 stale branches: unchanged. Dec 13 hard deadline stands.

---

## Overnight Activity Assessment

**8 days to Dec 13.** The window is now closing faster than it's opening.

The bracket-walk discrepancy and AIRPORT_COORDS gap both came in today. Neither is a launch blocker. The AIRPORT_COORDS one is worth fixing post-freeze — it's a silent UX degradation on the distance filter, which is a trust signal for the spontaneous-travel pitch. If we tell someone "here are your ≤6hr flights from NYC" and 19% of venues are bypassing that filter, the promise is hollow.

The backlog problem hasn't changed: ~85 venues staged, validation unrun. At current pace (~5/day), that's ~115 by Dec 13. Run `validate-venues.mjs` this week. Do not let this compound into a 120-venue panic paste.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +22 days. Reply deadline Dec 13 (8 days).

This is the only metric that matters this week.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Remaining scenarios (tightening daily):**
- Reply Dec 5–6 → review clears Dec 12–21 → strong Christmas window, margin for one re-review
- Reply Dec 7–9 → review clears Dec 14–23 → possible Christmas, margin gone
- Reply Dec 10–12 → review clears Dec 17–26 → one re-review = miss ski season peak
- Dec 13+ → auto-close → re-queue → miss ski season

**This is not a technical problem. This is a one-paste action.**

### 🚨 P0-B — VPS Redeploy: Day 116.

No change. Two-weekend scoring broken. iOS native proxy blocked. Alert deletion fails silently. 15-minute fix.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 35.

Still live on GitHub. Visible during App Review. Delete in the same GitHub session as the App Review reply.

### P1 — AIRPORT_COORDS gap: 77 venue airports silently bypass distance filter. NEW.

Confirmed today by content agent. Impact: `flightHours()` returns `null` for 77 destination airports — the max-flight-time filter passes them all through instead of filtering them out. For a user set to ≤4hr flights, 19% of venues are invisible to that logic.

**Decision: SHIP post-freeze, before Reddit launch.** One-time coordinate fill pass. ~2hr task. Must land before any traffic spike — the "within Nhr flight" chip is a core trust signal.

### P1 — FLL (Fort Lauderdale): 0 beach venues. Day 3.

Top-5 US departure hub. Zero venues. Ships as first post-freeze venue batch. Frozen until App Review clears.

### P2 — Bracket-walk count 406 vs 404 authoritative. NEW.

Bracket-walker picking up nested sub-objects in the VENUES array. Almost certainly cosmetic — the eval-based category counter (134 ski + 270 beach = 404) is authoritative. Run the eval counter before the next venue add to confirm. If eval also shows 406, two phantom objects need to be found and removed.

**Decision: DEFER investigation until next venue add. No action today.**

### P2 — ~85 unvalidated venues in backlog.

DEFER shipping. Run `validate-venues.mjs` this week during the freeze. Ship in batches of 10–15 after freeze lifts.

### P2 — 20 stale remote branches. Hard deadline Dec 13.

Delete in the same GitHub session as the App Review reply.

### ✅ CLOSED — BASE_PRICES coverage: 100%.

July 2026 audit showed 68% (100 of 146 airports missing). Current: 181 entries, all 165 venue airports covered. `~$X` estimate now renders on every card. **Open #22 formally closed.** This was a headline UX gap — it's done.

---

## Three Explicit Product Decisions This Report

**Decision 1: AIRPORT_COORDS gap → SHIP post-freeze, before Reddit launch (P1).**
Not a freeze item. But it must land before any marketing push. The distance filter is a trust signal — if it silently skips 19% of venues, the "within X hrs" chip is unreliable. One audit pass, ~2hr, no user-facing change needed.

**Decision 2: Content score drop 98→88 → ACKNOWLEDGE, no action.**
This is correct scoring from the agent, not a regression. The dock is for the AIRPORT_COORDS gap. Fix the gap post-freeze, score recovers. Do not change the agent methodology to avoid an honest finding.

**Decision 3: Venue backlog validation → SHIP this week (run only, don't commit).**
85 venues staged. Run `validate-venues.mjs` on the full backlog during the freeze so the first post-freeze commit is clean and fast, not a 100-venue panic paste under time pressure. Validate; stage; ship after App Review clears.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. Dec 13. 8 days. One paste.**
Nothing else moves until this is done. Text is written.

**#2 — VPS Redeploy. Same SSH session. Day 116.**
Bundle with Open #23 (disk cache for `_wxCache`). 15 minutes. Unlocks two-weekend scoring, iOS proxy, alert deletion.

**#3 — Run `validate-venues.mjs` on the ~85 staged venues.**
Not a ship — a validation pass during the freeze. Prep the first post-freeze batch so it's ready to merge the day App Review clears.

---

## Features REJECTED This Week

| Feature | Reason |
|---------|--------|
| JSON-LD structured data | SEO uplift is real but immeasurable pre-traffic. No users to benefit from it yet. Post-launch. |
| ID format standardization (hyphens vs underscores) | Zero functional impact. This is cosmetic churn during a critical window. CUT. |
| Venue deep links (before Reddit launch) | Correctly deferred in v231. Confirm that decision holds: DEFER until post-Reddit. |
| Venue proposals from content agent (5 today) | Don't ship during code freeze. Validate only. |
| s/h hemisphere off-season visual smoke test | Good idea; can't run it in this sandbox. Jack should spot-check the front-page carousel in a browser. |

---

## Success Criteria

**What defines success at 90 days:**
- 5K users: conversion from one Reddit/HN post, retained by weekly score emails
- 8K users: requires at least one secondary channel (organic SEO, App Store discovery, word-of-mouth from early users). The gap between 5K and 8K is entirely a distribution question, not a product one.

**What has to be true for 8K, not 5K:**
1. App Store live before Christmas (ski season peak + app discovery spike)
2. FLL + other hub gaps filled (broader geographic reach = more people for whom Peakly is relevant)
3. Distance filter actually works (77-airport AIRPORT_COORDS gap closed) — trust signal for the core pitch

---

## One Product Risk Nobody Is Talking About

**The venue backlog is growing into a release-day liability.**

At ~5 venues/day, the queue will be ~115 unvalidated venues by Dec 13. Post-freeze, there will be pressure to ship them all fast to "make up for lost time." A 100-venue batch in one commit, written and validated under time pressure, is exactly how the July 2026 venue integrity bugs got introduced (coordinate errors, missing airport registrations, photo mismatches). The right answer is two clean batches of 15–20, not one panicked paste of 100. Set that expectation now.
