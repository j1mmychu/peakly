# Peakly PM Report v225 — 2026-11-28 (LAUNCH DAY +41, Cyber Monday TODAY)

**Status: 🔴 RED — App Review MISSED +15 days. Cyber Monday is TODAY. Auto-close clock ~15 days. VPS Day 109 undeployed. Code freeze Day 28.**

> **Stale prompt notice — Day 53 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v224 → v225)

| Commit | What | Right call? |
|--------|------|-------------|
| `e46d212` | DevOps report Nov 28 — RED, VPS Day 109, App Review MISSED +15d, Cyber Monday TODAY | ✅ routine |
| `e122ddf` | Content report Nov 28 — 97/100, 404 venues, Cyber Monday peak, 5 new proposals (Courmayeur, Flaine, Rincon PR, Vieques PR, Seminyak Bali) | ✅ routine |

**Zero app code commits for 28 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Nov 27 → Nov 28):**
- Cyber Monday is live TODAY — highest online travel booking day of the year. Ski Christmas trip searches are peaking globally.
- Content added 5 more venue proposals to the backlog: Courmayeur, Flaine, Rincon PR, Vieques PR, Seminyak Bali. Total backlog ~50 venues frozen, waiting for freeze to lift.
- 20 stale branches unchanged.
- No new P0s. All core checks green (404 venues, 5684/5684 braces, lateSeason 15 confirmed).

---

## Overnight Activity (Nov 27 → Nov 28)

**Cyber Monday is TODAY.** This is not a window that's coming — it's happening right now. Cyber Monday is the single highest-volume online travel booking day of the year. Christmas ski-trip bookings peak today and taper into next week. Users who bought gifts all weekend are now booking the trip itself.

The App Review submission has been unanswered for 15 days. The reply text is written (`docs/APP_REVIEW_NOTES_SHORT.txt`). This is the gap between "product that exists" and "product anyone finds."

**The auto-close clock is now ~15 days.** Apple auto-closes submissions after 30 days of silence from the developer. We are at day 15. The midpoint. If `468d466e-ab22-4db5-bc51-d897a9bcfb8e` closes, the entire review queue resets — 1–3 more weeks of review plus a fresh build submission. The effective miss becomes the entire ski season peak, not just Cyber Monday.

**Christmas week fallback.** Dec 23–Jan 1 is still a viable window. Alps open, Caribbean peak, 404 venues. But it requires a reply before ~Dec 13 to clear review before the holiday queue slows.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +15 days. Cyber Monday is TODAY. Auto-close clock: ~15 days.

One reply. 10 minutes. No Mac. No Xcode.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Runbook:** `docs/PHONE_ONLY_RELEASE.md`

**Timing scenarios:**
- Reply TODAY (Nov 28) → fastest approval Nov 29–30 → live Cyber Monday / end of travel booking week
- Reply by Dec 13 → catch Christmas week (Dec 23–Jan 1) → strong window
- Past Dec 13 → submission auto-closes → re-queue → miss ski season peak entirely

### 🚨 P0-B — VPS Redeploy: Day 109. Same afternoon as the App Review reply.

Four user-facing breakages active on first iOS impressions:
- Two-weekend scoring disabled (iOS CORS blocked)
- Alert deletion silently fails
- Disk cache not live (cold restart spikes Open-Meteo)
- iOS native blocked from proxy entirely

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 28.

Both branches are hundreds of commits ahead of main on GitHub. One merge by an automated agent ends the project. Delete both while logged in for the App Review reply. 30 seconds. It has been 28 days.

### P1 — SXM AIRPORT_COORDS gap (blocks Orient Beach SXM + Vieques PR venues).

`SXM` missing from `AIRPORT_COORDS`. Two-line fix — first post-freeze commit, before the 50-venue batch:
```
SXM: {lat:18.0410, lon:-63.1089}  // AIRPORT_COORDS
"SXM": "north_america"             // AP_CONTINENT
```

### P2 — 20 stale remote branches.

DEFER. Delete in bulk while logged into GitHub for the App Review reply.

### P2 — Cache stamp `20261031a`: 28 days stale.

DEFER. Auto-bumps on next app.jsx commit. Correct during code freeze.

### ✅ CLOSED — lateSeason:true count discrepancy.

15 confirmed (10 unquoted + 5 JSON-quoted). CLAUDE.md correct. Stop flagging.

### ✅ CLOSED — BASE_PRICES coverage.

183 entries, 165 unique venue APs, 0 gaps. 100%. Stop flagging.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 15 days overdue. Reply TODAY for Cyber Monday. Auto-close ~15 days out.**
`docs/APP_REVIEW_NOTES_SHORT.txt`. No Mac. No Xcode. One paste. This is the entire company right now. Every day this slides costs a launch window.

**#2 — VPS Redeploy. Same afternoon as the reply.**
Day 109. First iOS users hit broken two-weekend scoring without it. Bundle Open #23 disk cache — documented, same SSH session, 30 extra lines. 15 minutes total.

**#3 — Delete `fix-appjsx-final` + `restore-appjsx`. While logged into GitHub for the reply.**
30 seconds. Only catastrophic risk in the codebase. 28 days is long enough.

---

## Explicit Product Decisions

**Decision 1: Cyber Monday travel booking window is LIVE TODAY — not passed, not "almost."**
The highest-volume online travel booking day of the year is happening right now. A reply sent today + 24–48h Apple turnaround = app live before the booking wave crests. This is not spin. It's arithmetic.

**Decision 2: Christmas week (Dec 23–Jan 1) is the locked fallback, NOT a consolation prize.**
404 venues, Alps open, Caribbean peak, 50-venue backlog shipping post-freeze. Christmas week may outperform a cold Cyber Monday launch on DAU retention — users have more time to explore. The window is real. But it requires a reply before Dec 13 to safely clear review before the holiday queue slows Apple's team.

**Decision 3: 50-venue backlog ships as one batch immediately after first post-freeze code commit.**
SXM airport gap fix first (2 lines), then the full batch. No piecemeal adds during peak traffic — one clean commit, full batch, same build as the first post-freeze push. Davos-Klosters, Avoriaz, La Plagne, Courmayeur, Flaine are peak Alps inventory for Christmas week. Rincon/Vieques are Caribbean inventory. Every day without them is a catalog gap during the highest-relevance window of the year.

---

## Features REJECTED This Week

- **Scoring overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No algorithm changes during App Review. Zero users means zero signal.
- **Front page redesign** (`claude/redesign-front-page-EndKs`) — REJECTED. Ship first. Ships run on data, not intuition.
- **UI overhaul** (`claude/improve-peakly-ui-UHCHG`) — REJECTED. Post-launch with analytics.
- **Alert page consolidation** (two branches: `claude/condense-alert-page-jzdLo`, `claude/simplify-alerts-page-2ejGB`) — REJECTED. Alerts iOS-gated until APNS live.
- **Code review cleanup** (`claude/code-review-cleanup-HjoCS`) — REJECTED. 14,256-line single-file monolith by design.
- **UX review suggestions** (`claude/review-peakly-ux-UQ0Qu`) — REJECTED. No users, no data.
- **Profile simplification** (`claude/simplify-profile-page-Bi2Tc`) — REJECTED. Code freeze.
- **Onboarding overhaul** (`claude/streamline-onboarding-account-97XRR`) — REJECTED. Rebuilt Aug 2026. No A/B data.
- **Test coverage analysis** (`claude/analyze-test-coverage-WVIsT`) — REJECTED permanently. No test suite exists and none should in a single-file no-build architecture. Architecture, not gap.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply today → live by Cyber Monday / Christmas → first installs during peak ski booking traffic
- VPS deployed same day → iOS two-weekend scoring works from first user → no 1-star reviews
- 50-venue batch post-freeze → catalog depth for Christmas (Alps fully open, Caribbean peak)
- Christmas week Reddit/HN post (Dec 23–28) → ski + Caribbean double-peak → 2K+ organic in 72h
- VPS disk cache live → survives a Reddit traffic spike without Open-Meteo rate-limit blowout

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss ski season peak entirely
- VPS still undeployed on launch day → first iOS impressions damaged → 1-star reviews
- Reddit post delayed to January → ski season past peak, beach not yet

---

## One Product Risk Nobody Is Talking About

**The 50-venue backlog is now a liability if the code freeze runs much longer.**

The backlog has grown to ~50 venues over 28 days of freezing. Five more were added today (Courmayeur, Flaine, Rincon PR, Vieques PR, Seminyak Bali). The plan is to ship them as one batch on the first post-freeze commit — but that batch is now large enough that a single bad paste (wrong bracket, missing comma, duplicate ID) could introduce a parse error that kills the entire Explore grid on launch day.

The risk is not the venues themselves — it's the merge operation on a 14,256-line file when the author is simultaneously trying to handle App Review, VPS redeploy, and branch cleanup all in the same afternoon. One typo in position 1 of a 50-venue batch is a silent ErrorBoundary crash.

Mitigation: `validate-venues.mjs` exists and must run before paste. The auto-push guard catches brace imbalance. But the right answer is to plan for a staged batch: SXM fix alone as commit 1, then 10-15 venues at a time with smoke tests between. Not 50 at once on the most important day the app has ever had.
