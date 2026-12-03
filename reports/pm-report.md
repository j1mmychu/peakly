# Peakly PM Report v230 — 2026-12-03 (LAUNCH DAY +46, Christmas Window: T-10 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +20 days. Christmas window reply deadline: Dec 13 (10 days). Auto-close risk: ~10 days. VPS Day 114 undeployed. Code freeze Day 33.**

> **Stale prompt notice — Day 58 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v229 → v230)

| Commit | What | Right call? |
|--------|------|-------------|
| `73c02f0` | DevOps report Dec 3 — RED, VPS Day 114, App Review +20d, bracket-walk resolved | ✅ routine |
| `7ad07cd` | Content report Dec 3 — 98/100, 404 clean, 5 new venue proposals (blocked by freeze), FLL gap flagged | ✅ routine |

**Zero app code commits for 33 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Dec 2 → Dec 3):**
- Data health holds at 98/100. Zero data quality fires.
- Content flagged **FLL (Fort Lauderdale)** as a gap: 0 beach venues served from one of the top-5 busiest US airports. High December traffic. Should be first batch after freeze lifts.
- Content proposed 5 new venues: Bridger Bowl (ski, MT), Timberline Lodge (ski, OR), Rincon PR (beach), Playa Conchal (beach, Costa Rica), Fort Lauderdale Beach. All December-seasonally appropriate. All blocked by freeze.
- **Bracket-walk discrepancy (PM v229) resolved by DevOps:** 404 is authoritative. The "406" was node bracket-walker false positives from JSX attribute objects inside the VENUES block, not missing `category` fields. P1 downgraded to closed.
- 20 stale branches: unchanged.
- Venue backlog now ~75 (70 from prior + 5 today).

---

## Overnight Activity Assessment

**10 days to Dec 13.** One fewer day than yesterday.

The FLL gap is worth flagging: Fort Lauderdale is a primary East Coast departure hub for Caribbean beach trips. Zero venues served from FLL means every East Coast user looking at Caribbean beach options in December is priced off the best fares. This is a backlog item, not an emergency — but it should be first in the post-freeze batch, not 15th.

Bracket-walk discrepancy: closed. 404 is correct. No audit action needed.

Everything technical is still ready. The bottleneck is still the same two manual actions.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +20 days. Reply deadline Dec 13 (10 days).

**Day 20 missed. 10 days left.** The window to get Christmas-window approval is now measured in reply days, not reply weeks.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Updated scenarios:**
- Reply Dec 3–5 → review clears Dec 10–19 → strong Christmas window
- Reply Dec 6–8 → review clears Dec 13–22 → possible Christmas, one re-review = miss
- Reply Dec 9–12 → review clears Dec 16–26 → tightest scenario, no second chances
- Dec 13+ → auto-close risk → re-queue → miss ski season peak entirely

### 🚨 P0-B — VPS Redeploy: Day 114.

No change. Breaks two-weekend scoring + iOS native proxy + alert deletion. 15-minute task. Same SSH session as the App Review reply.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 33.

Still live on GitHub. Delete while logged in for the App Review reply. 30 seconds.

### ✅ CLOSED — Bracket-walk discrepancy (PM v229 P1).

DevOps confirmed 404 is authoritative. JSX attribute objects inside VENUES block caused the false 406 count. No data fix needed.

### ✅ CLOSED — Open #22 BASE_PRICES Coverage.

181 origin airports. 165/165 venue APs covered. Full deal score support.

### P1 — SXM + LGK airport data gaps.

Both missing from `AP_CONTINENT`/`AIRPORTS`. Ships as first post-freeze commit alongside the FLL venue batch. 4 lines total.

### P1 — FLL (Fort Lauderdale): 0 beach venues.

Top-5 US departure hub. Zero venues served from FLL in December. A major East Coast user segment sees Caribbean beach options priced at whatever the nearest matched airport gives them (MIA, usually), not at FLL fares. This is the highest-impact data gap in the current catalog. First batch, not last.

### P2 — ~75 unvalidated venues in backlog.

Backlog grew again (70 → 75). DEFER shipping. Run `validate-venues.mjs` during the freeze. Ship in batches of 10–15, not all at once.

### P2 — 20 stale remote branches.

DEFER. Delete in the same GitHub session as the App Review reply.

### P2 — Cache stamp `20261031a`: 33 days stale.

DEFER. Auto-bumps on next app.jsx commit. No action during freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 10 days left. Reply this week or miss Christmas.**
Text is written. Zero technical work required. One paste.

**#2 — VPS Redeploy. Same SSH session as #1.**
Day 114. 15 minutes. Bundle with Open #23 disk cache.

**#3 — Run the venue backlog through `validate-venues.mjs` this week.**
~75 venues sitting unvalidated during a code freeze. When the freeze lifts there will be Christmas time pressure and a large unvalidated queue. Validate now. Sequence FLL + LGK batch first.

---

## Explicit Product Decisions

**Decision 1: FLL is promoted to the top of the post-freeze venue batch.**
Zero venues from one of the top-5 US departure hubs during December Caribbean peak is not a "nice to have." It's a coverage gap that affects a material slice of East Coast users. FLL goes first in the validated batch after the freeze lifts, alongside the LGK/SXM airport data patches.

**Decision 2: Content agent gets a "staged" list in its prompt — today.**
The venue backlog has grown to 75 during a 33-day code freeze with no shipped venues. Content has proposed Playa del Carmen 3 times, Cortina 2 times. The agent doesn't know what's already staged. This report is not the fix — the fix is adding a "staged venues" block to `tasks/agents/content-data.md` so it stops re-proposing venues already acknowledged. Without this, the backlog will be 110+ by Christmas and someone will batch-paste it under time pressure.

**Decision 3: The 20 stale branches get a hard deadline — Dec 13.**
Every report says "defer, delete in the same GitHub session as the App Review reply." That session is now T-10 days away. Dec 13 is the outer limit for both. These branches are a rollback bomb during the highest-traffic window of the year. Dec 13 is not a soft target.

---

## Features REJECTED This Week

- **UI overhaul branches** (redesign-front-page, improve-peakly-ui, review-ux) — REJECTED. Zero live users to validate against. Ship first.
- **Scoring system overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No behavioral data yet. Frozen product ships better than a re-scored product that hasn't been tested.
- **Alert page consolidation** (condense-alert-page, simplify-alerts-page) — REJECTED. APNS is not live. Don't optimize a gated feature.
- **Onboarding overhaul** (`claude/streamline-onboarding-account-97XRR`) — REJECTED. Onboarding was already cut from 4 screens to 2 in August. No data showing current flow is broken.
- **Code review / refactor cleanup** (`claude/code-review-cleanup-HjoCS`) — REJECTED permanently. Monolith by design. Not on the roadmap.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first organic installs during peak ski + Caribbean traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews
- FLL batch validated and queued → first post-freeze batch ships FLL + LGK in one clean commit
- Christmas week Reddit/HN post (Dec 23–28) → double-peak → 2K+ organic installs in 72h
- VPS disk cache (Open #23) live before Reddit spike → survives traffic without Open-Meteo throttle

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski peak entirely
- VPS undeployed on first iOS users → two-weekend scoring broken → 1-star reviews out of the gate
- 75-venue backlog pasted as one Christmas-eve commit → invariant guard catches a brace error on Dec 24
- Content agent keeps proposing Playa del Carmen

---

## One Product Risk Nobody Is Talking About

**The 20 stale branches are a rollback bomb on the highest-traffic week of the year.**

If a P0 regression hits Christmas week — a render error, a broken score, a bad venue batch — the standard recovery is a fast revert or hotfix push. With 20 stale branches live on origin, any GitHub UI action during that crisis (looking for the "good" commit, browsing history, triaging) has ambient noise from 20 branches that may contain partial, conflicting, or misnamed work. Some of them (`fix-appjsx-final`, `restore-appjsx`) are literal rollback artifacts from prior crises that never got cleaned up.

This isn't about disk space. It's about cognitive overhead during a P0 at midnight on Dec 26 with 500 users having a bad first experience. The fix takes 90 seconds and Jack is logging into GitHub anyway for the App Review reply. Delete them before Christmas, not after.
