# Peakly PM Report v228 — 2026-12-01 (LAUNCH DAY +44, Christmas Window: T-12 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +18 days. Christmas window reply deadline: Dec 13 (12 days). Auto-close risk: ~12 days. VPS Day 112 undeployed. Code freeze Day 31.**

> **Stale prompt notice — Day 56 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v227 → v228)

| Commit | What | Right call? |
|--------|------|-------------|
| `ffecba1` | DevOps report Dec 1 — RED, VPS Day 112, all core checks GREEN, 31d cache freeze (correct) | ✅ routine |
| `577f8d7` | Content report Dec 1 — 97/100, 404 venues clean, 100% BASE_PRICES confirmed, 5 new venue proposals (not shipped — code freeze holds) | ✅ routine |

**Zero app code commits for 31 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Nov 30 → Dec 1):**
- Content confirms **BASE_PRICES now at 100% coverage** — 165/165 venue airports. Open #22 is CLOSED. This matters: the deal score headline feature is now fully supported on every venue.
- Content proposed 5 new venues (Davos, Langkawi, Tulum, Playa del Carmen, Cortina). These are good December picks. They cannot ship during the freeze. Added to staging backlog.
- Venue backlog now ~65 (60 from prior days + 5 today). The batch is at the size where it needs to be validated and sequenced, not just accumulated.
- 20 stale branches: unchanged. Still live. Still a rollback bomb risk.
- No new P0s. No code regressions. All integrity checks green.
- Langkawi (`LGK`) is not yet in `AP_CONTINENT`/`AIRPORTS` — requires a data-only pre-step before that venue can ship.

---

## Overnight Activity Assessment

**12 days to Dec 13.** The window is narrowing by one day per report. The math hasn't changed:

- Reply this week → review likely clears Dec 8–19 → live for Christmas peak
- Reply Dec 13 → review clears Dec 20–28 → tightest scenario
- Past Dec 13 → auto-close → re-queue → MLK Jan 2027

Nothing technical is blocking the reply. `docs/APP_REVIEW_NOTES_SHORT.txt` has the paste-ready text. The VPS redeploy is a 15-minute SSH task with no open questions. These are both manual actions that only Jack can execute.

The good news from today: data quality is clean (97/100), scoring works correctly for December's ski + tropical beach peak, and BASE_PRICES at 100% means deal scores are honest on every venue. The app is ready to receive users. The only thing between Peakly and the Christmas peak is a reply on App Store Connect.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +18 days. Reply deadline Dec 13 (12 days).

No change from yesterday. The situation is binary: reply or miss Christmas.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Updated scenarios:**
- Reply Dec 1–5 (this week) → review clears Dec 8–19 → strong Christmas window
- Reply Dec 6–13 → review clears Dec 13–28 → possible Christmas but risky
- Past Dec 13 → auto-close → re-queue → miss ski season peak

### 🚨 P0-B — VPS Redeploy: Day 112.

Bundle with App Review reply. Same SSH session. 15 minutes.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 31.

Still live. Delete in the same session as the App Review reply. 30 seconds.

### ✅ CLOSED — Open #22 BASE_PRICES Coverage.

Content confirmed 100% coverage (165/165 venue airports). Full deal score support on every venue. No action needed. Closed.

### P1 — SXM AIRPORT_COORDS gap.

Still open. `SXM` missing from `AIRPORT_COORDS` + `AP_CONTINENT`. 2-line fix. Ships as first post-freeze commit, isolated.

### P1 — LGK missing from AP_CONTINENT/AIRPORTS.

Langkawi (`LGK`) is not in the airport data. Blocks the `langkawi-beach-my` venue proposal. Ships as part of the first post-freeze airport patch commit — same commit as SXM or immediately after.

### P2 — 225 two-tag venues.

DEFER. Post-launch pass. Users don't see tag counts; they filter by tag. Thin results are a quality issue, not a correctness issue. No user-visible breakage.

### P2 — 20 stale remote branches.

DEFER. Delete in bulk while logged into GitHub for the App Review reply.

### P2 — Cache stamp `20261031a`: 31 days stale.

DEFER. Auto-bumps on next app.jsx commit. No action during freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. Dec 13 is 12 days away.**
Everything else on this list depends on this. Text is written. No technical work required.

**#2 — VPS Redeploy. Same session.**
Day 112. iOS two-weekend scoring is broken. 15-minute task. Bundle Open #23 disk cache — documented, same SSH session.

**#3 — Venue staging while freeze holds.**
~65 venues in the backlog. While no code ships, run them through `validate-venues.mjs` and sequence them: (1) SXM + LGK airport patch, (2) first batch of 10–15 validated venues, (3) next batch. Do not accumulate past 65 — the risk of a bad brace in a 100-venue single commit on Christmas day isn't acceptable.

---

## Explicit Product Decisions

**Decision 1: Open #22 (BASE_PRICES) is CLOSED.**
Content confirmed 165/165 venue airports covered. The deal score has full pricing support. This was a P2 for months. It's done. Remove from the open list.

**Decision 2: LGK airport data is a pre-condition for Langkawi venue, not a blocker for the freeze.**
The venue is good (Langkawi in December is a strong pick — dry season, correct market). But `LGK` must be in `AP_CONTINENT`/`AIRPORTS` before the venue can be pasted. These 2 lines ship in the first post-freeze commit alongside SXM. Do not hold the entire venue batch for this — it's a 60-second data fix.

**Decision 3: Venue backlog is CAPPED. No new proposals for 7 days.**
65 venues is enough to stage and sequence. Daily 5-venue proposals during a code freeze are accumulating debt, not value. Content should spend the next week validating the backlog through `validate-venues.mjs` and flagging which ones have airport data gaps (like LGK). Propose new venues again after the first post-freeze batch ships.

---

## Features REJECTED This Week

- **Scoring overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No live users, no signal. Build on data.
- **Front page redesign** (`claude/redesign-front-page-EndKs`) — REJECTED. Ship first, redesign on Plausible funnel data.
- **UI overhaul** (`claude/improve-peakly-ui-UHCHG`) — REJECTED. Post-launch with real user behavior.
- **Alert page consolidation / simplification** (two branches) — REJECTED. Alerts are iOS-gated until APNS is live. Don't optimize a hidden feature.
- **Code review / refactor** (`claude/code-review-cleanup-HjoCS`) — REJECTED permanently. Monolith by design. Split is not on the roadmap.
- **Onboarding overhaul** (`claude/streamline-onboarding-account-97XRR`) — REJECTED. Rebuilt Aug 2026. No A/B data.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first installs during peak ski + Caribbean traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews about broken conditions
- LGK + SXM airport patch → venue quality clean → no dead links on new users' home airports
- Staged venue batch post-freeze → 65 backlog venues ship cleanly across 5–6 commits with smoke tests
- Christmas week Reddit/HN post (Dec 23–28) → ski + Caribbean double-peak → 2K+ organic in 72h
- VPS disk cache live → survives Reddit spike without Open-Meteo throttle

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski peak
- VPS undeployed on first iOS users → two-weekend scoring broken → 1-star reviews
- 65-venue batch pasted as one commit → one typo → dead grid on Christmas day
- Reddit post fires before VPS redeploy → Open-Meteo rate ceiling hit → app appears down

---

## One Product Risk Nobody Is Talking About

**The venue backlog is a quality trap.**

65 staged venues sounds like momentum. It isn't. It's 65 unvalidated venue objects sitting in reports that have never been run through `validate-venues.mjs`. Each one has an `ap` code that may or may not be in `AP_CONTINENT`. Each photo URL is from `source.unsplash.com` or the content agent — not verified against the actual venue. Some of these venues (see: Langkawi's LGK gap, Diani's near-duplicate caught mid-report today) have data errors the content agent already flagged.

If these ship in bulk — even in batches — without a validation pass, the invariant guard will catch brace errors but it won't catch coordinate errors, duplicate IDs in the new batch, or airport codes that don't route correctly. The 2026-07-24 session audited 373 venues and found 4 real coordinate errors. A rushed 65-venue batch under Christmas time pressure will find more.

The mitigation: before the freeze lifts, run all 65 through `validate-venues.mjs`. Flag the ones with airport gaps (LGK, any others). Sequence the clean ones into batches of 10–15. Ship the airport patch commit first. Then batches. Then fix stragglers. The rule is not "batch size ≤ 15" — it's "every venue in the batch is validated before it ships."
