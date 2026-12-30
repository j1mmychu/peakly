# Peakly PM Report v256 — 2026-12-30 (LAUNCH DAY +73, App Review T+17, VPS Day 141)

> **Status: 🟡 AMBER, unchanged.** origin/main `38d32fc` (fresh fetch). No product commits since v254 (12-28); only DevOps/Content/PM reports landed. VPS and live site unverified: this sandbox gets 403 from peakly-api.duckdns.org (egress block, not an outage).

## Overnight activity
- Commits since v255: DevOps and Content reports only. Opportunity cost: a second quiet day in the holiday window, with five merged PRs (#38–#42) still undeployed.

## Shipped since last report
- Nothing.

## Blocked (all Jack-only)
1. Combined VPS deploy (10-file list in v254) plus `_wxCache` disk persistence. Until then no fare/forecast/speed gain reaches users, and old builds can show a wrong-date fare.
2. App Review reply on submission `468d466e` (Guideline 2.1). Use `docs/APP_REVIEW_NOTES_SHORT.txt`. 17 days old.
3. New TestFlight build off current main (workflow `TestFlight`).
4. Reddit/HN: gated on 1 and a fill-rate measurement (at least 60% of ski cards with a real fare).

## Bug triage
- P0: VPS stale (wrong-date fare on shipped builds). P0: App Review reply outstanding.
- P1: most of 143 destination airports lack a real Fri–Mon fare, so cards say "Check flights."
- P2: out-of-set origins silently fall back to LAX; needs a visible label.
- P3: the stored cron prompt is stale (182 venues, Pro $9/mo, Sentry empty). Reality is 404 venues, Pro cut, Sentry live.

## Decisions
1. SHIP: VPS deploy today, watch `pm2 monit` for an hour.
2. SHIP: App Review reply today.
3. SHIP: "fares from LAX" label for out-of-set origins (copy-level).
4. DEFER: Reddit/HN, JSON-LD, static h1 until deploy and fill-rate number exist.
5. CUT: estimate fallback, new fare-fallback layers, more origins, Wishlists/Trips un-hide.

## This week's top 3
1. VPS deploy and verify (`/health`, `/api/weekend-fares/snapshot`).
2. App Review reply and TestFlight build.
3. Measure fill rate per origin.

## Rejected this week
- New features and more origins while the server is 10 files behind main.

## Success criteria
Fill rate of 60%+ of ski cards with a real fare, no OOM on the 1GB droplet after the warm job, App approved. To reach 8K rather than 5K users in 90 days, the Reddit launch needs to land with real prices on first paint.

## Risk nobody is discussing
The merge cadence has become the risk: five PRs of server code have never run in production. The first deploy is also the first test of the warm job on 1GB RAM, so a failure then would hit the day of the launch post.

---

# Peakly PM Report v255 — 2026-12-29 (LAUNCH DAY +72, App Review T+16, VPS Day 140)

> **v255 delta (Dec 29):** no state change. origin/main `2a91617`: since v254 only DevOps and Content reports landed. Zero product commits. VPS and live site unverified (sandbox gets 403 from peakly-api.duckdns.org, an egress block, not an outage).
> **Shipped since last report:** nothing.
> **Blocked:** (1) one combined VPS deploy (10-file list in v254), (2) App Review reply on submission `468d466e` (use `docs/APP_REVIEW_NOTES_SHORT.txt`), (3) new TestFlight build, (4) Reddit/HN, gated on 1 and a fare fill-rate measurement. All four are Jack-only.
> **Decisions (unchanged):** SHIP the combined VPS deploy plus `_wxCache` disk persistence; SHIP the App Review reply; DEFER Reddit/HN until deploy and fill rate above 60% of ski cards; CUT the estimate fallback and any new fare-fallback layer.
> **Top 3:** 1) VPS deploy, then watch `pm2 monit` for an hour; 2) App Review reply and TestFlight build; 3) measure fill rate per origin.
> **Rejected this week:** new features and more origins while the server is 10 files behind main.
> **Risk nobody is discussing:** the first deploy is also the first load test of the warm job on a 1GB droplet. Deploy, watch memory, and only then post.

---

# Peakly PM Report v254 — 2026-12-28 (LAUNCH DAY +71, App Review T+15, VPS Day 139)

> **Status: 🟡 AMBER (up from RED).** The nine-day product drought ended. Four PRs merged to main on 12-28 (#38, #39, #40, #42, plus #41). The Jack-only P0s are still open, and the server is now further behind than before.
> **Verification limit:** this sandbox gets 403 from peakly-api.duckdns.org and j1mmychu.github.io (egress block, not an outage). VPS and live site are unverified. Git state is verified against a fresh fetch (origin/main `2d8c1a0`).

## Shipped since last report (v253 → v254)
- **#38 + #39 merged:** real Open-Meteo forecast for all 404 venues in one bundle (8s budget, direct chunked fallback), exact-trip fare lookup, "Check flights" instead of `~$` estimates.
- **#41 (15c2320):** prices and photos paint from a local disk snapshot. The proxy gzips JSON (forecast ~615KB → ~130KB), persists fare caches to disk, and warms 16 US origins. Web and iOS ship the 404 venue JPEGs; the service worker caches them first.
- **#42 (4933ab4):** departure origins cut to four (LAX, SFO, JFK, BOS). Fare warm now waits for every destination, then fills from the calendar. This also fixes `/api/flights/latest`, which was crashing on a plain-text 404.
- **#40:** TestFlight 409 Invalid Certificate fix (double-encoded CSR). The phone-only release path should now work.
- Opportunity cost: all of this is client-side or in unreleased server files. **None of the fare or speed gains reach users until the VPS is redeployed.** Shipping more server code on top of an undeployed server raises the cost of the deploy each time.

## Blocked
| Item | Blocker | Owner |
|------|---------|-------|
| All fare/forecast/speed work above | VPS not redeployed. Files needed: `proxy.js`, `weekend-fares.js`, `seller-fare.js`, `upstream-json.js`, `fare-lookup.js`, `fare-policy.js`, `snow.js`, `forecast.js`, `ski-venues.json`, `beach-venues.json` (the old 7-file list is stale). | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1) awaiting a reply. Use `docs/APP_REVIEW_NOTES_SHORT.txt`. | Jack, ASC, ~2 min |
| New TestFlight build | Run the `TestFlight` workflow. Existing builds still show estimates. | Jack, phone |
| Reddit/HN | Gated on the VPS deploy and a fill-rate measurement. | Jack |

## Bug triage
- **P0:** VPS stale. Old builds can still show a wrong-date fare (LAX→SEA $207 vs $442). Honesty bug, live today.
- **P0:** App Review reply is 15 days old. The holiday queue is slow, and each day costs launch time.
- **P1:** Most of the 143 destination airports have no real Fri–Mon fare, so most cards say "Check flights." The Weekend Score has little price signal to rank on.
- **P2:** The four-origin limit (anyone else falls back to LAX) is a silent wrong-origin for users in Chicago, Denver and so on. Needs a visible "showing fares from LAX" label.
- **P3:** The stored cron prompt is stale (182 venues, Pro $9/mo, Sentry empty). Reality: 404 venues, Pro cut, Sentry live. Fix the prompt.

## Decisions
1. **SHIP:** one combined VPS deploy using the 10-file list above, plus `_wxCache` disk persistence in the same SSH session.
2. **SHIP:** the App Review reply today.
3. **SHIP:** a "fares from LAX" label for out-of-set origins, and a typical-fare hint on "Check flights" cards. Small, copy-level.
4. **DEFER:** Reddit/HN until the deploy lands and a fill-rate number exists. Target: at least 60% of ski cards with a real fare.
5. **DEFER:** the APNS fix verification, BASE_PRICES backfill and photo upgrades until after launch traffic.
6. **CUT:** estimate fallback (stays cut), JSON-LD/static h1 as a priority (low impact next to fares), Wishlists/Trips un-hide.

## This week's top 3
1. One combined VPS deploy, then `curl /health` and `/api/weekend-fares/snapshot`.
2. App Review reply or resubmit, then a TestFlight build off current main.
3. Measure real-fare fill rate per origin and fix the biggest gap (ski airports).

## Rejected this week
- Another fare-fallback layer: this is the third arc (#35, #39, #42), and the answer is deploy and measure, not more code.
- More origins beyond four: each added origin multiplies warm load on a 1GB droplet.
- New features while the server is 10 files behind.

## Success criteria
Fill rate above 60% of cards with a real fare, App Review approved, VPS `/health` shows the new build. For 8K users and not 5K: App Store approval by mid-January, a Reddit post landing in the snow season, and ski cards showing real prices at that moment. A first-open that shows "Check flights" everywhere will not retain.

## Product risk nobody is discussing
Four PRs in one day, 466+ lines of server code, and a 1GB droplet with in-memory plus disk caches that will be warmed by 16 origins. Nobody has run this under load. The first deploy could OOM or hit Travelpayouts rate limits during the warm, and a Reddit post right after would be the first real load test. Deploy, watch `pm2 monit` for an hour, and only then post.

---

# Peakly PM Report v254 — 2026-12-27 (LAUNCH DAY +70, App Review T+14, VPS Day 138)

> **v254 delta (Dec 27):** no state change. origin/main `aee76e4`: only DevOps, Content and PM reports since PR #37 (12-17, ten days, zero product commits). PR #38 (open since 12-18) and PR #39 (open since 12-25) are both unmerged. Sandbox gets 403 from the VPS (egress block, not an outage), so VPS and live site are unverified.
>
> **Decisions unchanged:** SHIP one combined VPS deploy (all fare/snow/forecast files), SHIP App Review reply, SHIP merge of #38+#39 then TestFlight build 13, DEFER Reddit, CUT estimate fallback. **Rejected this week:** any new fare-fallback layer and any new feature while the server is 8+ files behind main.
> **Risk nobody is discussing (carried):** with fare honesty on, ~133 ski cards say "Check flights" in peak season, so the deal score has little to rank on. Settle that copy and a typical-fare hint before any Reddit post.
> **Success criteria:** 5K by day 90 needs a working App Store listing and live exact fares; 8K needs the Reddit post to land on a deployed server with fares populated for most ski routes.

---

# Peakly PM Report v253 — 2026-12-26 (LAUNCH DAY +69, App Review T+13, VPS Day 137)

> **v253 delta (Dec 26):** one state change. **PR #39 opened 12-25 (Cursor agent, Jack's account): "Show real weekend fares when the flight calendar comes back empty."** It adds an exact depart/return lookup on the proxy when the calendar and month-matrix are empty, asks about every airport (not the first 24), and shows "Check flights" instead of `~$` estimates. 7 files, +187/−28, 25 fare tests pass. Its own test: JFK→MIA shows $726 with a bound booking link, but **no ski airport has an exact Fri–Mon fare for this weekend, so 133 ski cards would say "Check flights."** Still no product commit on main since PR #37 (12-17, nine days). PR #38 still open. Sandbox gets 403 from the VPS and the live site (egress block), so both are unverified.
>
> **Decisions on #39:** **SHIP, but sequence it.** (1) VPS deploy now needs `proxy.js`, `fare-lookup.js`, `seller-fare.js` plus the earlier files. Do ONE combined deploy, not two. (2) Merge #38 and #39 together (both touch fare flow; resolve conflicts once). (3) Build 12 on TestFlight still shows estimates and asks only 24 airports, so a new build is required. **CUT the estimate fallback stays CUT.** **New risk: 133 of ~135 ski cards saying "Check flights" at peak ski season is honest but looks like a broken product. Settle that copy and a "typical fare" hint before any Reddit post.** Everything else from v252 stands: SHIP VPS deploy, SHIP App Review reply, DEFER Reddit.
>
> **Top 3 this week:** 1) one combined VPS deploy; 2) App Review reply/resubmit; 3) merge #38+#39, cut TestFlight build 13.
> **Rejected:** another fare-fallback layer (two arcs already: #35, #39); new features while the server is 8+ files behind.
> **Risk nobody is discussing:** fare honesty correctly removed fake prices, but the product's core promise ("cheap flight + firing weather") now renders mostly as "Check flights" for ski. The deal score has little to rank on until fares fill in.

---

# Peakly PM Report v252 — 2026-12-25 (LAUNCH DAY +68, App Review T+12, VPS Day 136)

> **v252 delta (Dec 25):** no state change. origin/main `af89c4a`: the only commits since v251 are DevOps and Content reports; zero product commits since PR #37 (12-17, eight days). PR #38 still open and untouched. Sandbox gets 403 from the VPS and the live site (egress block, not an outage), so both are unverified. **Decisions unchanged: SHIP VPS 7-file deploy, SHIP App Review reply, SHIP PR #38 after the deploy, DEFER Reddit, CUT estimate fallback.** Per v250's own rule, further reports add nothing until one of the two Jack-only actions moves.

---

# v251 baseline
> **v251 delta (Dec 24):** no state change since v250. origin/main `2c689d2` has only DevOps and Content reports since the last product commit (12-17). PR #38 is still open and untouched since 12-18. This sandbox gets 403 from peakly-api.duckdns.org and j1mmychu.github.io (egress block, not an outage), so VPS and live site are unverified. Everything below stands. Today is the Dec 24 ski peak. Every day the VPS deploy and App Review reply slip is a day off the Christmas window. **Decisions unchanged: SHIP VPS deploy, SHIP App Review reply, DEFER Reddit, CUT estimate fallback.**

---

# v250 baseline (2026-12-23)

**Status: 🔴 RED (unchanged) — sixth day with zero product commits on main (last: PR #37, 12-17). Dec 24 ski peak is tomorrow and Apple's holiday review slowdown has started. Both Jack-only P0s (VPS deploy, App Review reply) are still open.**

> **Stale prompt notice — Day 77:** the stored cron prompt says "182 venues, Pro $9/mo, Sentry DSN empty." Reality: 404 venues (134 ski / 270 beach), Pro cut, Sentry live, BASE_PRICES 100%. Fix the stored prompt.
> **Verification limit:** this sandbox blocks peakly-api.duckdns.org (proxy 403), an egress block, not an outage. VPS and live site are unverified. Git and PR state verified against a fresh fetch (origin/main `b7ad1d7`).

## Shipped since last report (v249 → v250)
- Product commits on main: **none.** Only DevOps (`a0ae0b0`) and Content (`b7ad1d7`) reports. Opportunity cost: five days of Christmas-season fixes sitting off the server.
- PR #38 (all-resorts weather, fares within 5s) is still open, untouched since 12-18.

## Blocked
| Item | Blocker | Owner |
|------|---------|-------|
| Exact-trip fares, snow scoring, iOS magic-link server side | VPS not redeployed. Needs `proxy.js`, `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. `proxy.js` alone crashes on boot. | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1). Reply with `docs/APP_REVIEW_NOTES_SHORT.txt` or resubmit. | Jack, ASC, ~2 min |
| Reddit/HN launch | Gated on VPS deploy + empty-fare measurement. | Jack |
| PR #38 | Merging before the VPS is current widens the skew. | Jack |
| LLC → REI / Backcountry / GetYourGuide | LLC approval; off this month's critical path. | Jack |

## Bug triage
- **P0 — VPS deploy (Day 134).** Shipped builds still show old nearest-date fares ($207 vs $442 case); snow scoring is dead. Restart wipes the in-memory weather cache.
- **P0 — App Review T+10.** Calendar-driven. Every holiday day lost is a day off the Christmas window.
- **P1 — Empty-fare rate unmeasured** ("Check flights" share after #35/#37).
- **P2 — 0 of 9 `<img>` use `loading="lazy"`** (15 min).
- **Not issues:** Pro price (Pro cut), Sentry (live), cache buster (auto-bumped), JSON-LD / static h1 (not the constraint under 1K users).

## This week's top 3
1. **SHIP — VPS 7-file deploy + `pm2 restart`** (back up the old dir; check `/health` and `pm2 logs` for "Cannot find module").
2. **SHIP — Answer or resubmit App Review today.**
3. **SHIP — Measure empty-fare rate on ~20 real routes** and settle the "Check flights" copy before any Reddit post.

## Explicit product decisions
| Item | Decision | Why |
|------|----------|-----|
| PR #38 | **SHIP after VPS deploy** | Fixes hidden cards and dropped fares; deploy first so the server isn't further behind. |
| VPS git-deploy automation | **SHIP right after both deploys** | The hand copy is 7–8 files. A missed file crashes the proxy on boot. |
| `~$X` estimate on no-fare cards | **CUT** | Fare-honesty rule (12-17). |
| Pro revival, hotel scoring, new categories | **CUT** | Under 1K MAU; scope risk. |
| JSON-LD, static h1 | **DEFER to post-1K** | Distribution is App Store + Reddit. |
| Tag coverage, stale branches, more venues | **DEFER to January** | No bounce evidence; deploy beats catalog. |
| `loading="lazy"` on images | **SHIP in January batch** | Small win, not a launch gate. |
| Reddit/HN post | **DEFER until deploy + fare measurement done** | A post on wrong fares burns the one launch shot. |

## Features rejected this week
- Estimated-price fallback on cards — breaks fare honesty.
- Hotels in deal score — v2.
- Re-enabling Wishlists/Trips — wait for 1K users.
- Any new feature PR while the server is 5+ PRs behind — each one widens the deploy.

## Success criteria
- 5K in 90 days: App Store live + Reddit post + ski-season compounding.
- 8K: App Store approval soon after the holiday queue, VPS healthy, one earned mention (r/skiing, r/travel), magic-link retention working.
- Leading indicators: `book_click` rate, share of cards with a real fare, D1/D7 return, crash-free sessions.

## One product risk nobody is talking about
**The agent loop is producing reports, not outcomes.** Six straight daily PM, DevOps and Content reports now repeat the same two Jack-only P0s, and each one adds nothing new. The reports are accurate, but the cadence has stopped changing anything. If the deploy and the App Review reply don't happen, the Christmas window is gone regardless of how well we describe it. Next report should go out only if state changes.

*PM v250 — automated run, 2026-12-23 UTC*
