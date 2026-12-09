# Peakly PM Report v236 — 2026-12-09 (LAUNCH DAY +52, App Review: T-4 days to Dec 13 deadline)

**Status: 🟡 YELLOW — Cache P0 self-resolved (Cursor PR #24 bumped PEAKLY_BUILD to `20261209a`). App Review wall unchanged at MISSED +26d, Dec 13 deadline in 4 days. VPS Day 120 undeployed. Photo bundling shipped.**

> **Stale prompt notice — Day 64 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v235 → v236)

| Commit | What | Right call? |
|--------|------|-------------|
| `66d4fe8` | **Photos now show on iOS** — card opacity bug fixed (images stayed at opacity 0 waiting for `onLoad` that WebView never fires). Real fix for TestFlight blanks. | ✅ P0 for TestFlight |
| `daaca60` | **Viewport locked at 1×** — tapping text fields no longer zooms and locks the WebView. Photo sizes cut from 177KB → 49KB per card. 30-min fare local cache added + first wave capped at 12 venues. | ✅ Correct scope |
| `9d18d17` | **Photo bundle for iOS build** — every venue gets a checked bundled photo; Unsplash/Wikimedia hostlinks stay on web. | ✅ Required for App Review |
| `b01f65d` | **Last 13 venues with gradient placeholders** given bundled photos. Zero cards without images. **Cache stamp bumped to `20261209a`** — resolves P0 from DevOps report. | ✅ Cache P0 resolved |
| `7740b7c` | DevOps report — RED, flagged cache P0 (now resolved), AIRPORT_COORDS P1 | ✅ correct audit |
| `5cec64c` | Content report — 5 new venues queued, photo gaps flagged | ✅ routine |

**Assessment:** This was the right sprint. TestFlight had visible blank cards and a zoom bug — both were P0s for anyone testing the app before submitting to App Review. Shipping photos + UI fixes before the Dec 13 deadline is exactly the prioritization the 100K path demands.

**Concern:** 174-line insertion from two Cursor PRs + photo bundle work happened with no PM signoff. The code change (fare window 2–7 nights → 2–16 nights) is a meaningful scoring change. The original `duffelWrongLength` guard existed specifically to prevent misleading multi-week fares from badging as LIVE. The new range allows 16-night fares. That's a valid tradeoff for coverage, but it was made silently. Noted for the record.

---

## Overnight Activity Assessment

Three things changed today:

1. **Cache P0 resolved.** `PEAKLY_BUILD = "20261209a"` bumped in `b01f65d`. Returning users will get fresh code on next visit. The DevOps report flagged the P0 correctly; it was resolved by the same day's work. Net: no regression ships to users.

2. **iOS TestFlight quality improved significantly.** Photos showing, viewport locked, fares faster. This is what Apple's reviewer will see. The timing before Dec 13 is correct.

3. **data/photo-bundle.json added (311KB, 6072 lines).** This ships 404 curated photos inside the iOS IPA rather than hotlinking Unsplash at runtime. The tradeoff is IPA size increase. Acceptable: photo quality is a top-of-funnel conversion factor, and App Store reviewers will see real photos of real venues.

---

## Bug Triage

### 🚨 P0 — App Review: MISSED +26 days. Reply deadline Dec 13 (4 days).

**This is the only P0.** Everything else is blocked by or orthogonal to this.

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.
Reply text: `docs/APP_REVIEW_NOTES_SHORT.txt` (paste-ready, <4000 chars)
Screen recording: shot list in `docs/APP_REVIEW_NOTES.md`

Timeline math:
- Reply Dec 9 (today) → review ~Dec 16–20 → possible approval before Christmas
- Reply Dec 10 → one more day gone → probability drops meaningfully
- Miss Dec 13 → auto-close → re-queue → January → structural miss on ski peak

**Jack: this is a manual action only you can take. No amount of code shipped changes this. 30 minutes in App Store Connect.**

### 🟡 P1 — AIRPORT_COORDS: 89 airports in picker return null from flightHours()

For any user with a home airport in this set (LHR, CDG, YYZ, AMS, FCO, etc.), the Max Flight Hours filter silently passes ALL 404 venues. The filter looks like it's working but isn't. For international users — a large segment if any marketing lands — the core UX promise breaks.

**5th consecutive report. Fix is documented. No new code shipped against it.**

The fix: add the 89 airports to `AIRPORT_COORDS` in app.jsx. Full list in content-report.md. Rough coordinates only needed — haversine result at ±50km is irrelevant to whether "within 8hr" shows the right continent.

**SHIP: scope this as the first post-App Review commit. Single, clean, unambiguous fix.**

### ✅ P0 Resolved — PEAKLY_BUILD cache stamp

Bumped to `20261209a` in `b01f65d`. Service worker will correctly bust cache for returning users.

### 🟡 P2 — VPS Day 120 undeployed

`server/proxy.js` changes are committed but not live:
- `forecast_days:14` (two-weekend scoring)
- iOS CORS fix (`capacitor://localhost`)
- Alert deletion fix (DELETE method)
- 30-min fare cache (now also in `daaca60`)

**This is not blocking App Review.** The web product works without it. It stays P2 until App Review clears, then becomes the first infrastructure commit.

### 🟢 Non-issue — Fare window 2–7 → 2–16 nights

The `fareIsShowable()` guard now accepts up to 16-night round trips. This was the original `duffelWrongLength` guard's job. The new range is more permissive but not wrong — a 10-day fare is a real fare, not a hallucination. The tradeoff is that some fares will be "LIVE" on longer trips than a Fri–Mon weekend. Acceptable for coverage. Worth watching in analytics post-launch.

---

## Priority List — This Week's Top 3 Only

### 1. Reply to App Review (JACK MANUAL — TODAY)
Not code. Not a PM task. 30 minutes in App Store Connect.
`docs/APP_REVIEW_NOTES.md` has the paste-ready reply. Attach the screen recording.
**Decision: SHIP. Due today.**

### 2. AIRPORT_COORDS: Add 89 missing airports (CLAUDE TASK — AFTER REPLY)
Single targeted commit. Full list provided by Content agent. Zero risk — adding coords doesn't break anything. No build step changes.
**Decision: SHIP. First code commit after App Review reply sent.**

### 3. VPS redeploy (JACK MANUAL — AFTER APPROVAL)
SSH to 198.199.80.21, copy `server/proxy.js` to `/opt/peakly-proxy`, `pm2 restart peakly-proxy`.
Not blocking App Review. Blocking: two-weekend scoring, iOS fare accuracy, alert deletion.
**Decision: SHIP. Week of Dec 13 after App Review is in the reviewer's queue.**

---

## Features REJECTED This Week

| Feature | Decision | Reasoning |
|---------|----------|-----------|
| BASE_PRICES backfill (165 APs → 100% coverage) | **DEFER** | Low-signal placeholder prices. The ~$X estimate from BASE_PRICES is functionally fine; real fares via Travelpayouts are the actual answer. Not a launch blocker. |
| JSON-LD structured data for SEO | **DEFER** | SEO compounds over months. Zero impact on App Review or the first 5K users who come from app stores. Post-1K MAU. |
| New venues (5 queued by Content agent) | **DEFER** | 404 venues is not the gap. The gap is the App Review wall. Venue adds before approval are noise. |
| Static h1 fallback | **DEFER** | Same as JSON-LD — SEO value only. Post-launch. |
| Stale branch cleanup (23 branches) | **DEFER** | No user impact. Dev hygiene task. Post-approval. |

---

## Explicit Product Decisions This Report

1. **DEFER all new features until App Review clears.** The only code commitment for the next 4 days is AIRPORT_COORDS. Everything else deferred.

2. **SHIP photo bundling for iOS was correct.** This was the right sprint. TestFlight quality improvements before the Dec 13 deadline directly increase approval probability. Zero opportunity cost — there was no competing code work to ship.

3. **CUT the idea of re-submitting a new binary before the Dec 13 deadline.** The existing build 3 (submission `468d466e`) is the right submission. A new binary resets the queue position and costs days. Reply to the existing review, don't re-submit.

---

## Success Criteria

**What defines success at 90 days:**

| Metric | 5K users | 8K users |
|--------|----------|----------|
| App Store approval | Before Jan 1 | Before Dec 20 |
| First Reddit post | Jan | Dec 20–27 (ski Christmas window) |
| VPS redeployed | ✓ | ✓ |
| Core flow conversion | 40% complete onboarding | 55% complete onboarding |
| Photos quality | Current (bundled) | ✓ |

**What has to be true for 8K, not 5K:** App Review approves by Dec 20, Jack posts to r/skiing or r/travel during the Christmas week travel surge. That window is worth 3-5× a normal week's organic traffic. Miss it and 8K becomes a February story, not a December story.

**The Dec 13 reply is the only action that changes the probability of 8K.**

---

## One Product Risk Nobody Is Talking About

**The fare window expansion (2–16 nights) may cause "LIVE" fares to appear on venues when the actual Fri–Mon round trip isn't available.** The old 2–4 day guard was tighter for a reason: a 10-night "live" fare to a ski resort displayed on a "this weekend" card is technically correct but experientially misleading. Users see "LIVE $340" and book expecting a 4-night trip; the fare is actually a 10-night trip priced at $340.

The `fareIsShowable` function now accepts 2–16 nights. The card renders "LIVE $X" for all of them. The detail sheet presumably shows the actual dates — but the card doesn't. First-time users won't cross-reference the detail sheet before booking.

**This isn't blocking anything today.** It's a trust-and-conversion issue post-launch. Worth a targeted code review of the card render path before Reddit launch: either show trip length on the card ("LIVE $X · 10 nights") or tighten the window back to 2–5 nights and accept lower coverage.

---

*Report generated by PM agent — 2026-12-09*
