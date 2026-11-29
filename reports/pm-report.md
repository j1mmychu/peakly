# Peakly PM Report v226 — 2026-11-29 (LAUNCH DAY +42, Post-Cyber Monday)

**Status: 🔴 RED — App Review MISSED +16 days. Cyber Monday is PAST. Christmas window requires reply by Dec 13. Auto-close clock ~14 days. VPS Day 110 undeployed. Code freeze Day 29.**

> **Stale prompt notice — Day 54 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v225 → v226)

| Commit | What | Right call? |
|--------|------|-------------|
| `203b5c0` | DevOps report Nov 29 — RED, VPS Day 110, all core checks GREEN | ✅ routine |
| `8e8d075` | Content report Nov 29 — 97/100, 404 venues, 5 new proposals (Cortina, Livigno, Soldeu, Sestriere, Playa del Carmen), Open #22 BASE_PRICES resolved | ✅ routine |

**Zero app code commits for 29 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Nov 28 → Nov 29):**
- Cyber Monday is behind us. The online travel booking wave has peaked. Christmas week is now the locked launch window.
- Content added 5 more venue proposals: Cortina d'Ampezzo, Livigno, Soldeu (Andorra), Sestriere (Italy), Playa del Carmen. Total backlog ~55 venues frozen, all peak-season inventory.
- Open #22 BASE_PRICES: **confirmed CLOSED** — 183 entries, 165 venue airports, 0 gaps, 100% coverage.
- 20 stale branches unchanged.
- No new P0s. All core checks green (404 venues, 5684/5684 braces, lateSeason 15 confirmed).

---

## Overnight Activity Assessment

**Cyber Monday passed.** No app live. That window is gone.

What this means concretely: the app missed the single highest-volume online travel booking day of the year. Christmas week (Dec 23–Jan 1) is now the primary launch target — Alps at full depth, Caribbean peak, 404 venues worth showing.

**The auto-close clock is ~14 days.** Apple auto-closes submissions with no developer reply after 30 days. We are at day 16. If submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` closes, the entire review queue resets. Fresh submission + new review cycle = 1–3 more weeks minimum. At that point the Christmas window likely closes too, and the next viable ski-season peak is Martin Luther King weekend in January.

**What's required to catch Christmas week:**
- Reply to Apple before ~Dec 13 → 1–2 week review turnaround → live Dec 23–28 for Christmas travel peak
- Same afternoon: VPS redeploy → iOS two-weekend scoring works from first user
- Venue batch ships post-freeze → catalog depth for the actual week

The window is tight but real. Dec 13 is 14 days from today.

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +16 days. Christmas window requires reply by Dec 13.

One reply. 10 minutes. No Mac. No Xcode.

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Runbook:** `docs/PHONE_ONLY_RELEASE.md`

**Window scenarios:**
- Reply this week (Nov 29–Dec 5) → review in 1–2 weeks → live for Christmas week peak
- Reply Dec 6–13 → review completes Dec 13–27 → possible Christmas week but tight
- Past Dec 13 → submission auto-closes → re-queue → miss ski season peak, next window is MLK Jan 2027

### 🚨 P0-B — VPS Redeploy: Day 110.

Same afternoon as the App Review reply. First iOS users hit broken two-weekend scoring without it.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 29.

Both branches are hundreds of commits ahead of main on GitHub. One errant merge by an automated agent ends the project. Delete while logged into GitHub for the App Review reply. 30 seconds. This has been open 29 days.

### P1 — SXM AIRPORT_COORDS gap.

`SXM` missing from `AIRPORT_COORDS`. Blocks Orient Beach SXM + Vieques PR venues from scoring. First post-freeze commit:
```
SXM: {lat:18.0410, lon:-63.1089}  // AIRPORT_COORDS
"SXM": "north_america"             // AP_CONTINENT
```

### ✅ CLOSED — Open #22 BASE_PRICES coverage.

183 entries, 165 unique venue APs, 0 gaps. 100%. Formally closed.

### P2 — 20 stale remote branches.

DEFER. Delete in bulk while logged into GitHub for the App Review reply.

### P2 — Cache stamp `20261031a`: 29 days stale.

DEFER. Auto-bumps on next app.jsx commit. Correct during code freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. The window is Dec 13 to catch Christmas. That's 14 days.**
Every day without a reply is one day closer to auto-close and a full reset of the review queue. The reply is written. `docs/APP_REVIEW_NOTES_SHORT.txt`. Paste. Done.

**#2 — VPS Redeploy. Same session as the App Review reply.**
Day 110. First iOS users need working two-weekend scoring. Bundle Open #23 disk cache — documented, same SSH session. This is a 15-minute task that's been deferred for 110 days.

**#3 — Delete the rollback bombs while logged into GitHub.**
30 seconds. `fix-appjsx-final` and `restore-appjsx` are live timebombs. Any automated agent that touches these branches is a catastrophic regression event. 29 days is not acceptable for a known P0.

---

## Explicit Product Decisions

**Decision 1: Cyber Monday is PAST — Christmas week (Dec 23–Jan 1) is the primary launch window, not a fallback.**
This is not a demotion. Christmas week may outperform a cold Cyber Monday launch on DAU retention — users have 10 days off to actually explore the app, Alps at full depth, Caribbean at peak. But it requires action by Dec 13. That deadline is now the company's north star.

**Decision 2: CLOSE Open #22 (BASE_PRICES coverage) formally.**
Content confirmed 183 entries, 165 airports, 0 gaps. DevOps confirmed. This was listed as P2 in every report since July 2026. It's done. Remove from the open bugs list in CLAUDE.md on the next CLAUDE.md sync.

**Decision 3: 50-venue batch ships staged, not as a single commit.**
The backlog is now ~55 venues. A single bad paste on launch day — wrong bracket, missing comma, duplicate ID — kills the Explore grid during peak Christmas traffic. Plan: SXM fix as commit 1 (2 lines, isolated risk), then batches of 10–15 venues each with `validate-venues.mjs` + smoke test between. `validate-venues.mjs` must run before every batch. No single 55-venue paste.

---

## Features REJECTED This Week

- **Scoring overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No algorithm changes during App Review. No users means no signal to optimize against.
- **Front page redesign** (`claude/redesign-front-page-EndKs`) — REJECTED. Ship first. Redesigns run on user data, not agent intuition.
- **UI overhaul** (`claude/improve-peakly-ui-UHCHG`) — REJECTED. Post-launch, guided by Plausible funnel data.
- **Alert page consolidation** (two branches: `claude/condense-alert-page-jzdLo`, `claude/simplify-alerts-page-2ejGB`) — REJECTED. Alerts iOS-gated until APNS live. Optimizing a hidden feature.
- **Code review cleanup** (`claude/code-review-cleanup-HjoCS`) — REJECTED permanently. 14,256-line single-file monolith by design.
- **UX review suggestions** (`claude/review-peakly-ux-UQ0Qu`) — REJECTED. No real users, no data, no changes.
- **Test coverage analysis** (`claude/analyze-test-coverage-WVIsT`) — REJECTED permanently. Single-file no-build architecture. No test suite exists or should.
- **Onboarding overhaul** (`claude/streamline-onboarding-account-97XRR`) — REJECTED. Rebuilt Aug 2026. No A/B data to optimize from.
- **Profile simplification** (`claude/simplify-profile-page-Bi2Tc`) — REJECTED. Code freeze. No users to validate against.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first installs during peak ski booking traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews about broken conditions
- Staged venue batch post-freeze → 55 backlog venues land cleanly without a parse bomb
- Christmas week Reddit/HN post (Dec 23–28) → ski + Caribbean double-peak → 2K+ organic in 72h
- VPS disk cache live → survives Reddit traffic spike without Open-Meteo rate-limit blowout

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski season peak
- VPS still undeployed on launch day → first iOS impressions damaged → 1-star reviews
- 55-venue batch pasted as single commit → one typo → Explore grid dead on Christmas day

---

## One Product Risk Nobody Is Talking About

**The venue backlog is growing faster than it can safely ship.**

The batch was ~40 venues at day 1 of code freeze. It's now ~55 and growing — Content is adding 5 per day because there's nothing else to do. By the time the freeze lifts (say Dec 5 if reply is sent today), the batch will likely be 60+ venues.

A 60-venue batch pasted into a 14,256-line file on the highest-stakes commit of the year is a human error waiting to happen. `validate-venues.mjs` catches bad data, but a brace imbalance in the paste position (not the data itself) passes validation and breaks rendering. The auto-push guard catches brace imbalance — but only after the commit is already written, potentially forcing a revert on launch day.

The mitigation isn't a process change — it's a size limit. Each content agent run should be capped at: **add no more than 5 venues to the backlog if the total exceeds 50**. The batch is already big enough. Stop growing it and start staging the first 15 so they're ready to ship as commit 2 (after the SXM fix) the moment the freeze lifts.
