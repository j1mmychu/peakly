# Peakly PM Report v227 — 2026-11-30 (LAUNCH DAY +43, Christmas Window: T-13 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +17 days. Christmas window reply deadline: Dec 13 (13 days). Auto-close risk: ~13 days. VPS Day 111 undeployed. Code freeze Day 30.**

> **Stale prompt notice — Day 55 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v226 → v227)

| Commit | What | Right call? |
|--------|------|-------------|
| `de3c559` | DevOps report Nov 30 — RED, VPS Day 111, all core checks GREEN, 30d cache freeze (correct) | ✅ routine |
| `035f337` | Content report Nov 30 — 95/100, 404 venues, 5 new proposals (La Plagne, Livigno, Alpe d'Huez, Fernando de Noronha, El Nido Lagoon), 225 two-tag venues flagged | ✅ routine |

**Zero app code commits for 30 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Nov 29 → Nov 30):**
- Christmas booking window is now live. Alps at peak depth. Caribbean at peak. This is the highest-value week to be in the App Store.
- Content flagged 225 venues with only 2 tags (thin search corpus). Not a launch blocker — functional but below quality floor.
- Content backlog: **~60 venues** (10 staged in-report today, more accumulated from daily 5-per-day additions). The batch is growing unsustainably. See risk section.
- 20 stale branches unchanged (including the two rollback bombs).
- No new P0s. All core integrity checks green.

---

## Overnight Activity Assessment

**The clock is running.** 13 days to the Dec 13 reply deadline. After that:
- Dec 13 miss → auto-close → re-queue → 1–3 week fresh review cycle → miss Christmas week → next ski peak is MLK Jan 2027
- Dec 13 hit → 1–2 week review → live Dec 23–28 → first installs during peak Alps + Caribbean traffic

There is nothing technical blocking the reply. The reply text is written (`docs/APP_REVIEW_NOTES_SHORT.txt`). This is a manual action that requires Jack to be at App Store Connect. Every day without it is a day the Christmas window narrows.

**Code freeze at day 30 is correct.** No changes until App Review resolves or the submission auto-closes. The temptation to "just add SXM" or "just ship the venue batch" before the review clears is a trap — any change to app.jsx triggers a new build, potentially a new review cycle, and complicates the submission state. Hold.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +17 days. Christmas window reply deadline Dec 13 (13 days).

The situation is identical to yesterday. It will be identical tomorrow. Nothing changes until Jack replies.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Window scenarios (updated):**
- Reply this week (Dec 1–5) → review completes Dec 8–19 → live for Christmas week peak
- Reply Dec 6–13 → review completes Dec 13–27 → possible Christmas but tightest scenario
- Past Dec 13 → auto-close → re-queue → miss ski season peak → MLK Jan 2027 is next

### 🚨 P0-B — VPS Redeploy: Day 111.

Same call, same day as App Review reply. 15 minutes. First iOS users need working two-weekend scoring.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 30.

Still live on GitHub. Still a catastrophic regression risk if any automated agent merges them. Delete in the same session as the App Review reply. 30 seconds.

### P1 — SXM AIRPORT_COORDS gap.

Still open. `SXM` missing from `AIRPORT_COORDS` + `AP_CONTINENT`. 2-line fix. Ships as first post-freeze commit, isolated.

### ✅ CLOSED — Open #22 BASE_PRICES coverage.

183 entries, 165 airports, 0 gaps. Done.

### P2 — 225 two-tag venues.

Tag quality gap. Functional but thin for search and filtering. First post-launch pass, not launch-blocking.

### P2 — 20 stale remote branches.

DEFER. Delete in bulk while logged into GitHub for the App Review reply.

### P2 — Cache stamp `20261031a`: 30 days stale.

DEFER. Auto-bumps on next app.jsx commit. Correct during code freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. Dec 13 is 13 days away.**
The reply text is written. This is a manual action. No technical work required. Every day this slips is a day closer to missing Christmas week entirely.

**#2 — VPS Redeploy. Same session as the App Review reply.**
Day 111. iOS two-weekend scoring is broken without it. This is a 15-minute task that's been deferred for 111 days. Bundle Open #23 disk cache — documented, same SSH session.

**#3 — Venue batch prep (staging, not shipping).**
The backlog is now ~60 venues and growing. While code freeze holds, stage the first 15 through `validate-venues.mjs` so they're commit-ready the moment the freeze lifts. SXM fix as commit 1 (2 lines). First venue batch as commit 2 (10–15 venues, validated). Do not paste 60 venues at once. Ever.

---

## Explicit Product Decisions

**Decision 1: Content agent venue proposals are CAPPED at 5/day until freeze lifts.**
The backlog is at ~60 venues. Daily 5-venue additions serve no purpose while code freeze holds — they can't ship and the batch is already large enough to be risky. After today's report, Content should switch from "propose new venues" to "validate and stage existing backlog through `validate-venues.mjs`." The question isn't what to add; it's what's ready to ship in what order.

**Decision 2: The two-tag venue quality gap is DEFERRED post-launch.**
225 venues with 2 tags is a data quality issue, not a launch blocker. Users filtering by tag will see thinner results from these venues, but the core scoring (weather + flights) is unaffected. Backfill tag depth in a focused pass after the first real user complaints come in. Don't optimize search quality for zero users.

**Decision 3: Post-review, ship order is SXM fix → venue batch (10–15) → venue batch (10–15) → remainder.**
No single-commit 60-venue paste. The risk of a brace imbalance during peak Christmas traffic is not acceptable. Each batch validates through `validate-venues.mjs` + smoke test before the next. Auto-push guard catches imbalance — but a revert on Christmas day is worse than a staged ship.

---

## Features REJECTED This Week

- **Scoring overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No app live, no users, no signal.
- **Front page redesign** (`claude/redesign-front-page-EndKs`) — REJECTED. Ship first. Redesign on user data, not agent intuition.
- **UI overhaul** (`claude/improve-peakly-ui-UHCHG`) — REJECTED. Post-launch, guided by Plausible funnel data.
- **Alert page consolidation** (two branches) — REJECTED. Alerts iOS-gated until APNS live. Optimizing a hidden feature.
- **Code review cleanup** (`claude/code-review-cleanup-HjoCS`) — REJECTED permanently. Monolith by design.
- **UX review suggestions** (`claude/review-peakly-ux-UQ0Qu`) — REJECTED. No real users, no data, no changes.
- **Onboarding overhaul** (`claude/streamline-onboarding-account-97XRR`) — REJECTED. Rebuilt Aug 2026. No A/B data.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first installs during peak ski + Caribbean traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews about broken conditions
- Staged venue batch post-freeze → 60 backlog venues ship cleanly across 4–5 commits with smoke tests
- Christmas week Reddit/HN post (Dec 23–28) → ski + Caribbean double-peak → 2K+ organic in 72h
- VPS disk cache live → survives Reddit spike without Open-Meteo throttle

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski season peak
- VPS still undeployed on launch day → first iOS impressions damaged → 1-star reviews
- 60-venue batch pasted as one commit → one typo → Explore grid dead on Christmas day

---

## One Product Risk Nobody Is Talking About

**The 30-day App Store submission silence looks like abandonment.**

Apple's reviewer sees: a submission that's been in "Information Needed" state for 17+ days with zero developer response. This is not a neutral signal. App Store reviewers notice response velocity — a developer who takes 3+ weeks to reply to "we need more information" creates a flag on the developer account, not just the submission.

The risk isn't just auto-close. It's that when Jack does reply, the reviewer who picks it up has pre-existing context: "this developer has been unresponsive." That doesn't block approval, but it correlates with stricter guideline scrutiny on the next pass.

The mitigation is the same as it's always been: reply now. But the cost of continuing to wait has a second dimension that isn't captured in the "14-day auto-close" framing alone.
