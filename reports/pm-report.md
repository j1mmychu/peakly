# Peakly PM Report v237 — 2026-12-10 (LAUNCH DAY +53, App Review: T-3 days to Dec 13 deadline)

**Status: 🟡 YELLOW — Fare loading speed shipped (Cursor PR #26, 5s cap). App Review wall is now 3 days from hard deadline. VPS Day 121 undeployed. AIRPORT_COORDS P1 enters 7th consecutive report unresolved.**

> **Stale prompt notice — Day 65:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v236 → v237)

| Commit | What | Right call? |
|--------|------|-------------|
| `bf6d076` | **Viña del Mar photo replaced + 5s fare loading cap** — fares that don't resolve in 5s show `~$X` estimate instead of blocking render. Concurrency bumped to 24 (from 12). | ✅ Correct |
| `1e71239` | DevOps report (YELLOW) — PEAKLY_BUILD P0 resolved, VPS Day 121, App Review T-3 | ✅ Routine |
| `1521de1` | Content report (95/100) — 404 venues stable, 88-airport gap P1, 20 venues queued | ✅ Routine |

**Assessment:** The 5s fare cap is correct — users shouldn't stare at a loading card waiting for a fare that may never arrive. The ~$X estimate is honest fallback. Good call, right priority, clean execution.

No feature code shipped overnight. That's also correct. With 3 days to the App Review deadline, the only code that matters right now is code that prevents an App Review rejection.

---

## Overnight Activity Assessment

Three things to note:

1. **BASE_PRICES P1 is fully CLOSED.** Content confirms 181 unique destination APs with 100% coverage of all 165 venue APs. No gaps. The DevOps report's "4.5% coverage" assessment was a bracket-walk bug — Content has the right number. Close this out permanently.

2. **AIRPORT_COORDS gap is now 88 airports** (down from 89 — slight count variance between Content and DevOps runs). Still P1. Still the same airports: LHR, CDG, YYZ, AMS, FCO, etc. Full international set. This has been in every report since Dec 4 with no code shipped against it. That ends today.

3. **20 venues queued by Content, frozen since Oct 31.** At 404 venues we're not venue-constrained. These add zero urgency until App Review clears.

---

## Bug Triage

### 🚨 P0 — App Review: MISSED +27 days. Reply deadline Dec 13 (3 days).

**This is the only P0.** Everything else is blocked by or orthogonal to this.

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.
- Reply: `docs/APP_REVIEW_NOTES_SHORT.txt` (paste-ready, <4000 chars)
- Shot list: `docs/APP_REVIEW_NOTES.md`

**Timeline pressure is real now.** 3 days is not a lot of buffer:
- Reply Dec 10 → review ~Dec 17–21 → possible approval before Christmas
- Reply Dec 11 → probability of Christmas approval drops meaningfully
- Reply Dec 12 → edge-case
- Miss Dec 13 → auto-close → re-queue → January → structural miss on ski peak

**Jack: this is a manual action only you can take. 30 minutes in App Store Connect. No code shipped will change this number.**

### 🟡 P1 — AIRPORT_COORDS: 88 airports in picker return null from flightHours()

For users flying from LHR, CDG, YYZ, AMS, FCO, AUH, DXB, ICN, BKK, DEL, BOM, YUL, BER, MUC, IST, SIN, HKG and 70 more airports, the Max Flight Hours filter silently passes all 404 venues. The filter looks like it's working but isn't. For anyone who discovers Peakly from a Reddit post and doesn't live near a US hub, the core UX promise breaks on day 1.

**7th consecutive report. Full airport list in content-report.md. Fix documented.**

This is now being shipped today as a standalone commit — it's the highest-impact, lowest-risk code change in the queue.

### 🟡 P1 — VPS Day 121 undeployed

`server/proxy.js` changes are committed but not live:
- `forecast_days:14` (two-weekend scoring)
- iOS CORS fix (`capacitor://localhost`)
- Alert deletion (DELETE method)
- In-memory weather cache (exposed by a cold pm2 restart during redeploy)

Not blocking App Review. Blocking: two-weekend scoring, iOS fare accuracy, alert deletion. **SHIP after App Review reply is sent — Jack SSH action.**

### ✅ Closed — BASE_PRICES coverage

Content confirms 100% coverage (181 APs, all 165 venue APs covered). DevOps bracket-walk bug was giving false negatives. CLOSED.

### ✅ Resolved — PEAKLY_BUILD cache stamp

`20261210a` — fresh today, in lockstep across app.jsx, sw.js, index.html. 

### 🟢 Non-issue — Fare window 2–16 nights

The `fareIsShowable()` guard accepts up to 16-night round trips. Monitored, not reverted. Worth a post-launch analytics check: are "LIVE $X" fares appearing for 10+ night trips on weekend cards? If yes, tighten to 2–5 nights. No code change today.

---

## Priority List — This Week's Top 3 Only

### 1. Reply to App Review (JACK MANUAL — TODAY. Not tomorrow. Today.)

`docs/APP_REVIEW_NOTES_SHORT.txt` has the reply. Record screen showing core flow and score explanation. 30 minutes. The 100K goal lives or dies on this.

**Decision: SHIP. Dec 10.**

### 2. AIRPORT_COORDS: Add 88 missing airports (CLAUDE TASK — TODAY)

Being executed this run. Single clean commit, zero build impact, zero regression risk. Full list from content-report.md. Rough coordinates only needed for haversine.

**Decision: SHIP. Dec 10.**

### 3. VPS redeploy (JACK MANUAL — AFTER REVIEW REPLY SENT)

SSH to 198.199.80.21, copy `server/proxy.js` to `/opt/peakly-proxy`, `pm2 restart peakly-proxy`. Verify `/health` shows fresh `uptime` and `forecast_days:14`. Not blocking App Review. Blocking: two-weekend scoring (affects how good the app looks to anyone testing it after approval).

**Decision: SHIP. This week — after App Review reply is in queue.**

---

## Features REJECTED This Week

| Feature | Decision | Reasoning |
|---------|----------|-----------|
| 20 queued venues from Content (Dec 7–10) | **DEFER** | 404 venues is not the gap. Zero user impact until App Review clears. Post-approval batch-add in one commit. |
| JSON-LD structured data | **DEFER** | SEO compounds over months. Zero impact on the Dec 13 deadline or first 5K App Store users. Post-1K MAU. |
| Photo quality improvement (340 generic Wikipedia photos) | **DEFER** | Real gap, right priority order. After App Review and VPS redeploy. Requires UNSPLASH_KEY. |
| Stale branch cleanup (25 branches) | **DEFER** | Dev hygiene only. No user impact. Post-approval. |
| `alpe-dhuez-fr`, `soldeu-grandvalira-ad`, `curacao-beach-aw` venue adds (need new AP coords) | **DEFER** | Add the APs to AIRPORT_COORDS as part of the P1 fix, then queue venues for post-approval add. |

---

## Explicit Product Decisions This Report

1. **SHIP AIRPORT_COORDS fix today.** 7 reports is long enough. It's a straightforward add, it unblocks international users, it carries zero regression risk. This ships this run.

2. **CUT the idea of shipping new venues before App Review clears.** The 20 queued venues from Content are on ice until the first post-approval commit.

3. **CLOSE BASE_PRICES as a tracked item.** Content has verified 100% coverage. DevOps had a measurement bug. Done. Remove from future bug triage.

---

## Success Criteria

**What defines success at 90 days:**

| Metric | 5K users | 8K users |
|--------|----------|----------|
| App Store approval | Before Jan 1 | Before Dec 20 |
| First Reddit post | January | Dec 20–27 (Christmas ski window) |
| VPS redeployed | ✓ | ✓ |
| Core flow conversion | 40% complete onboarding | 55% complete onboarding |
| AIRPORT_COORDS fixed | ✓ | ✓ |

**What has to be true for 8K, not 5K:** App Review approves by Dec 20, Jack posts to r/skiing during Christmas week. That window closes Dec 26. Miss it and 8K becomes a February story. The Dec 13 reply is the upstream dependency on all of it.

---

## One Product Risk Nobody Is Talking About

**The app has 20 queued venues sitting in a Content agent report that nobody is applying.** This is fine right now — 404 venues is plenty. But the queue pattern creates a systemic risk: Content agents are doing real work (geo-verification, tag checks, AP validation) that never lands because there's always a code freeze. When the freeze lifts, there will be 25+ queued venues to batch-add. That batch commit will touch hundreds of lines of VENUES array in app.jsx, which is the single most dangerous thing to touch in a 14,423-line file. 

The risk is not the venues — it's the batch add becoming a vehicle for introducing subtle data errors (bad coords, missing AP entries, brace imbalance) that the auto-push guard doesn't fully catch. When the freeze lifts, don't batch-add via copy-paste from agent reports: run `validate-venues.mjs` on each one first, verify brace balance, spot-check 5 coords against OSM. The pipeline exists. Use it.

---

*Report generated by PM agent — 2026-12-10*
