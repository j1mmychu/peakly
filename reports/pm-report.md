# Peakly PM Report v229 — 2026-12-02 (LAUNCH DAY +45, Christmas Window: T-11 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +19 days. Christmas window reply deadline: Dec 13 (11 days). Auto-close risk: ~11 days. VPS Day 113 undeployed. Code freeze Day 32.**

> **Stale prompt notice — Day 57 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v228 → v229)

| Commit | What | Right call? |
|--------|------|-------------|
| `2c1b2d1` | DevOps report Dec 2 — RED, VPS Day 113, bracket-walk discrepancy (404 vs 406) flagged | ✅ routine |
| `e0c46cd` | Content report Dec 2 — 98/100, 404 venues clean, 5 new venue proposals (not shipped — freeze holds), Seminyak + La Plagne new | ✅ routine |

**Zero app code commits for 32 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Dec 1 → Dec 2):**
- Data health score improves 97→98. No new data bugs.
- Content proposes 5 new venues: La Plagne, Sun Valley, Schladming, Playa del Carmen (duplicate of Nov 30 proposal — flag), Seminyak. Good December picks. All blocked by freeze.
- **Bracket-walk discrepancy flagged:** Node bracket-counter returns 406; grep returns 404. DevOps believes 2 venue objects lack a `category` field or have it in an unexpected format. Operational count stays 404 (grep-verified). First post-freeze session should audit.
- Venue backlog now ~70 (65 from prior + 5 today). Content also flagged Playa del Carmen again (3rd time). That venue belongs in the validated batch, not proposed fresh daily.
- LGK (Langkawi) still not in `AP_CONTINENT`/`AIRPORTS`. Blocks Langkawi venue. Same 2-line pre-step as SXM.
- 20 stale branches: unchanged. Still a rollback bomb risk.

---

## Overnight Activity Assessment

**11 days to Dec 13.** Countdown is not slowing down.

The state hasn't changed. The two manual actions — App Review reply and VPS redeploy — remain undone and can only be done by Jack. Everything technical is ready. The paste-ready reply text exists at `docs/APP_REVIEW_NOTES_SHORT.txt`. The VPS redeploy is 15 minutes. There is no technical dependency outstanding.

DevOps caught something new today worth noting: the bracket-walk discrepancy (404 vs 406) means 2 venue objects in the VENUES array may lack a `category` field. This doesn't affect users now (filtered out), but it's a data quality issue to close in the first post-freeze commit alongside the airport data patches.

Data health is excellent (98/100). App is ready for users. The bottleneck is entirely manual.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +19 days. Reply deadline Dec 13 (11 days).

**Day 11 of the final countdown.** The window between "submit reply" and "live on App Store" is 7-10 days under normal review velocity. At 11 days to deadline, there is exactly zero margin for a second round-trip.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Updated scenarios:**
- Reply Dec 2–5 → review clears Dec 9–19 → strong Christmas window
- Reply Dec 6–10 → review clears Dec 13–24 → possible Christmas, one re-review = miss
- Reply Dec 11–13 → review clears Dec 18–28 → tightest scenario, no second chances
- Past Dec 13 → auto-close → re-queue → miss ski season peak

### 🚨 P0-B — VPS Redeploy: Day 113.

No change. Same SSH session as the App Review reply. 15 minutes.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 32.

Still live. Delete while logged into GitHub for the App Review reply. 30 seconds.

### ✅ CLOSED — Open #22 BASE_PRICES Coverage.

Confirmed closed. 165/165 venue airports covered. Full deal score support.

### P1 — SXM + LGK airport data gaps.

Both missing from `AP_CONTINENT`/`AIRPORTS`. Ships as first post-freeze commit. 4 lines total. These block 2 venue proposals from the backlog.

### P1 — Bracket-walk discrepancy (404 vs 406).

2 venue objects likely missing `category` field. Not user-visible now. First post-freeze audit item.

### P2 — 70+ unvalidated venues in backlog.

Backlog has grown from 65 to ~70. DEFER shipping. Use freeze time to validate through `validate-venues.mjs`. See Risk section below.

### P2 — 20 stale remote branches.

DEFER. Delete while logged into GitHub for the App Review reply.

### P2 — Cache stamp `20261031a`: 32 days stale.

DEFER. Auto-bumps on next app.jsx commit. No action during freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 11 days left. Reply this week or miss Christmas.**
Nothing changes until this happens. Text is written. Zero technical work required.

**#2 — VPS Redeploy. Same SSH session as #1.**
Day 113. iOS two-weekend scoring is broken. 15-minute task. Bundle with Open #23 disk cache.

**#3 — Validate the venue backlog during the freeze.**
~70 venues sitting unvalidated. Run them through `validate-venues.mjs` now — not after the freeze lifts. The first post-freeze commit should ship a clean, pre-validated batch of 10–15 venues, not a 70-venue batch under Christmas time pressure.

---

## Explicit Product Decisions

**Decision 1: Playa del Carmen is IN the backlog — stop proposing it.**
Content has proposed this venue 3 times in 4 days. It's a good December beach pick. It's already in the staging queue. Content agent should stop re-proposing venues that are already acknowledged in the backlog. Add a "staged, do not re-propose" list to `content-data.md`.

**Decision 2: Bracket-walk discrepancy (404 vs 406) is a P1 audit item, not a P0.**
Two objects missing `category` are filtered out at render time. Users see 404 venues. No crash, no incorrect behavior. But it's a data integrity flag that must be resolved in the first post-freeze session before shipping new venue batches. It could be two objects from a prior batch paste with malformed keys.

**Decision 3: 20 stale branches get deleted in the same GitHub session as the App Review reply.**
This keeps getting deferred. It takes 90 seconds. The next time Jack is logged into GitHub to submit the App Review reply, delete them. Add it to the App Review session checklist in `docs/APP_REVIEW_NOTES_SHORT.txt`.

---

## Features REJECTED This Week

- **Scoring overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No live users, no behavioral signal to optimize against.
- **Front page redesign** (`claude/redesign-front-page-EndKs`) — REJECTED. Ship first, then redesign on real funnel data from Plausible.
- **Alert page consolidation** (two branches) — REJECTED. Alerts are iOS-gated until APNS is live. Don't optimize a hidden feature.
- **Code review / refactor cleanup** (`claude/code-review-cleanup-HjoCS`) — REJECTED permanently. Monolith by design. Not on the roadmap.
- **Test coverage analysis** (`claude/analyze-test-coverage-WVIsT`) — REJECTED. Browser-tested, Playwright smoke runs. No test framework to add. Wrong problem.
- **Profile page simplification** (`claude/simplify-profile-page-Bi2Tc`) — REJECTED. No data showing profile is a retention leak. Build on evidence.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first installs during peak ski + Caribbean traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews
- Bracket-walk audit resolves cleanly → no phantom venues in first post-freeze batch
- Staged venue batch post-freeze → 70 backlog venues ship in validated batches of 10–15
- Christmas week Reddit/HN post (Dec 23–28) → ski + Caribbean double-peak → 2K+ organic in 72h
- VPS disk cache live → survives Reddit spike without Open-Meteo throttle

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski peak
- VPS undeployed on first iOS users → two-weekend scoring broken → 1-star reviews
- 70-venue batch pasted as one commit → one typo → dead grid on Christmas day
- Playa del Carmen proposed a 4th time (joke, mostly)

---

## One Product Risk Nobody Is Talking About

**The venue backlog proposal loop is creating technical debt faster than the freeze can contain it.**

70 unvalidated venues. Daily 5-venue proposals during a 32-day code freeze. By the time the freeze lifts — if it lifts Dec 13 after App Review clears — the backlog will be 85+. The content agent proposes venues it has proposed before (Playa del Carmen: 3x, Cortina: 2x). It doesn't track what's already staged. It doesn't run `validate-venues.mjs`. It just proposes.

The real risk: when the freeze lifts, there's time pressure (Christmas peak), a large unvalidated backlog, and no clear sequencing. That's exactly the scenario where someone pastes all 85 venues in one commit to "get it done before the holiday" — and the invariant guard catches a brace error on Dec 24.

The fix is in the content agent's prompt, not in this report. Add a "staged venues" list to `tasks/agents/content-data.md`. Stop counting daily proposals as progress. Start counting validated, sequenced, ready-to-ship venues as progress. That's the number that matters.
