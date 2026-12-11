# Peakly PM Report v238 — 2026-12-11 (LAUNCH DAY +54, App Review: T-1 day to Dec 13 deadline)

**Status: 🔴 RED — App Review reply is due TOMORROW. This is the only thing that matters today. AIRPORT_COORDS P1 CLOSED (83 airports shipped, full coverage confirmed). VPS Day 122. Stale branches at 28.**

> **Stale prompt notice — Day 66:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v237 → v238)

| Commit | What | Right call? |
|--------|------|-------------|
| `d7f2d23` | **AIRPORT_COORDS: 83 missing airports added** — LHR, CDG, YYZ, AMS, FCO, DXB, ICN, BKK, DEL, BOM, SIN, HKG, BER, MUC, IST, AUH, YUL + 66 more. Full international coverage. | ✅ Correct. 8 reports too long. Done now. |
| `a4f95df` | **Show fare immediately** (Cursor PR #27) — fare estimate renders before network call completes; "LIVE $X" upgrades in place when proxy responds. 5s timeout already set. | ✅ Correct. Zero perceived wait on first render. |
| `21fc313` | DevOps report Dec 11 — YELLOW, App Review T-2, all integrity checks green. | ✅ Routine. |
| `a7ca115` | Content report Dec 11 — 91/100, 404 venues stable, 5 new venues queued (Davos, Livigno, Koh Lanta, Barbados, La Plagne). | ✅ Routine. |

**Assessment:** Two real wins from the last 24h. The AIRPORT_COORDS fix was overdue and clean — international users on LHR/CDG/DXB can now use the flight-hour filter correctly. Fare-first render is a good UX call: showing `~$X` immediately then upgrading to `LIVE $X` is the right trust pattern. No regressions reported.

---

## Overnight Activity Assessment

Three things:

1. **AIRPORT_COORDS P1 is fully CLOSED.** DevOps confirms all 165 venue APs covered in both AP_CONTINENT and AIRPORT_COORDS. This was 8 reports in the queue. Gone. The international UX promise now works.

2. **App Review deadline is T-1. Tomorrow is the last day.** Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed. The reply is paste-ready in `docs/APP_REVIEW_NOTES_SHORT.txt`. Screen recording shot list is in `docs/APP_REVIEW_NOTES.md`. **Jack: this is not a code problem. No commit I make changes this.**

3. **5 new venues queued by Content (Davos, Livigno, Koh Lanta, Barbados, La Plagne).** These are not being added today. They will not be added until App Review clears. Repeating the decision for clarity.

---

## Bug Triage

### 🔴 P0 — App Review: T-1. Reply by Dec 13.

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.

| File | Contents |
|------|----------|
| `docs/APP_REVIEW_NOTES_SHORT.txt` | Paste-ready reply, <4000 chars |
| `docs/APP_REVIEW_NOTES.md` | Full shot list + screenshot checklist |
| `support.html` | Live support page (linked) |

**Timeline math:**
- Reply Dec 11 (today) → review likely Dec 17–21 → approval before Christmas possible
- Reply Dec 12 (last day) → review Dec 18–22 → Christmas approval slim
- Miss Dec 13 → auto-close → re-queue → January → ski peak window missed entirely

**This is the only P0. Everything below is conditional on it.**

### ✅ CLOSED — AIRPORT_COORDS (was P1)

83 airports added in `d7f2d23`. DevOps confirms all 165 venue APs covered. `flightHours()` now returns valid values for LHR, CDG, YYZ, AMS, FCO, DXB, ICN, BKK, DEL, BOM, SIN, HKG, BER, MUC, IST, AUH, YUL. The Max Flight Hours filter works globally. Done.

### 🟡 P1 — VPS Day 122 undeployed

`server/proxy.js` changes committed Oct 2 but not live on the server:
- `forecast_days:14` (two-weekend scoring blocked)
- `capacitor://localhost` CORS (iOS native calls fail)
- `DELETE` in CORS methods (alert deletion silently fails)
- Last X-Forwarded-For fix (rate limiter bypassable)

Not blocking App Review. Blocking: two-weekend scoring (app looks weaker to anyone testing post-approval), iOS fare loading, alert deletion. **Jack SSH action, ~5 min, do this after the App Review reply is sent.**

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health
```

Verify: uptime resets to seconds, `forecast_days:14` in health response.

### 🟢 Closed — BASE_PRICES coverage
100% confirmed by Content. 2,709 keys, all 165 venue APs covered. Never re-open.

### 🟢 Non-issue — fare trip-length window
`fareIsShowable()` accepts 2–16 nights. Watching, not reverting. Post-launch analytics check: are "LIVE $X" fares appearing for 10+ night trips on weekend cards? Tighten to 2–5 nights if yes.

### 🟢 Non-issue — 28 stale remote branches
Dev hygiene. Zero user impact. Add to first post-approval cleanup commit.

---

## Priority List — This Week's Top 3 Only

### 1. App Review reply (JACK MANUAL — TODAY)

`docs/APP_REVIEW_NOTES_SHORT.txt` is paste-ready. Record screen showing core flow. 30 minutes. The 100K goal lives or dies on this.

**Decision: SHIP. Dec 11. Today. Not Dec 12.**

### 2. VPS redeploy (JACK MANUAL — AFTER REVIEW REPLY)

SSH to 198.199.80.21, copy `server/proxy.js`, `pm2 restart`, verify `/health`. Two-weekend scoring unblocked. App looks meaningfully better to App Store reviewers who test it after approval.

**Decision: SHIP. This week. After the App Review reply is confirmed sent.**

### 3. Photo quality pass (CODE TASK — AFTER APP REVIEW CLEARS)

340 of 404 venues show generic stock unrelated to the actual venue. This is the highest-impact remaining quality gap. Requires `UNSPLASH_KEY`. Run `scripts/photos-fetch.mjs → photos-review.mjs → photos-apply.mjs --write`.

**Decision: DEFER. Post-App Review. Week of Dec 15.**

---

## Features REJECTED This Week

| Feature | Decision | Reasoning |
|---------|----------|-----------|
| 5 new venues from Content (Davos, Livigno, Koh Lanta, Barbados, La Plagne) | **DEFER** | 404 venues is not the gap. Zero urgency until App Review clears. Post-approval batch via `validate-venues.mjs`. |
| 20+ total queued venues | **DEFER** | Same. The queue is not the problem. |
| JSON-LD structured data | **DEFER** | SEO compounds over months. Irrelevant to the Dec 13 deadline. Post-1K MAU. |
| Stale branch cleanup (28 branches) | **DEFER** | Dev hygiene only. Bundle into first post-approval commit. |
| Scoring algorithm changes | **CUT until post-launch** | CLAUDE.md is explicit: no scoring changes without algorithm critique. App Review window is not the time. |
| Tags depth improvement (225 venues with only 2 tags) | **DEFER** | Real gap. Post-launch, batch update pass via Content agent. |

---

## Explicit Product Decisions This Report

1. **CLOSE AIRPORT_COORDS permanently.** `d7f2d23` fixed it. Full international coverage confirmed by DevOps. Remove from every future bug triage. If a new venue comes in with an unrecognized AP, add it in the same commit as the venue.

2. **CUT all new venues until post-App Review.** Content has 20+ queued. The queue is not the product's bottleneck. Shipping any of them before the App Review reply wastes focus. Freeze holds.

3. **VPS redeploy is P1 not P2 starting Dec 13.** Once the App Review reply is in queue, the VPS fix becomes the highest-leverage unblocked item. Two-weekend scoring is a core UX promise that's been broken on live for 122 days. That needs to close before any Reddit post.

---

## Success Criteria

| Metric | 5K users | 8K users |
|--------|----------|----------|
| App Store approval | Before Jan 15 | Before Dec 25 |
| First Reddit post | January | Christmas week (Dec 22–26) |
| VPS redeployed | ✓ before Reddit | ✓ before Reddit |
| Core flow conversion | 40% complete onboarding | 55% complete onboarding |
| Photos: venue-specific | ≥50 marquee venues | ≥150 venues |

**What has to be true for 8K, not 5K:** App Review approves by Dec 20, VPS redeployed, Jack posts to r/skiing and r/travel during Christmas week. That window opens Dec 22 and closes Dec 27. Miss it and 8K becomes a February story. Everything in Dec 11's queue is upstream of that post.

---

## One Product Risk Nobody Is Talking About

**The fare-first render (PR #27) means users now see `~$X` estimates before live fares load — but BASE_PRICES quality is variable by region.** For the 165 APs now fully covered, the estimate is calibrated. For airports added recently (the 83 from `d7f2d23`), BASE_PRICES coverage needs a spot-check: did the PM commit that added the airports also add corresponding BASE_PRICES entries, or are those 83 airports returning `undefined` to the fare estimate? If `getTypicalPrice()` returns undefined for a new AP, the estimate card shows blank until live fares arrive — which is worse than the old behavior. Worth a one-line spot-check: `grep -c "LHR\|CDG\|DXB\|ICN\|BKK" app.jsx` to confirm BASE_PRICES keys exist for the high-traffic new entries.

---

*Report generated by PM agent — 2026-12-11*
