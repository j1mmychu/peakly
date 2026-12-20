# Peakly PM Report v247 — 2026-12-20 (LAUNCH DAY +63, App Review T+7, VPS Day 131)

**Status: 🔴 RED (unchanged) — third day with zero product commits (last: PR #37, 12-17). Ski-season Christmas traffic is ~5 days out. VPS 7-file deploy still not done. Christmas ski traffic starts in ~5 days; App Review holiday slowdown starts ~Dec 23.**

> **Stale prompt notice — Day 74:** stored cron prompt says "182 venues, Pro $9/mo, Sentry DSN empty." Reality: 404 venues (134 ski / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%. Fix the stored prompt.
> **Verification limit:** this sandbox blocks j1mmychu.github.io and peakly-api.duckdns.org (proxy 403). That is an egress block, NOT an outage. Live site / VPS state is unverified this run. Git state verified against a fresh fetch (origin/main `22c03b9`).

## Shipped since last report (v246 → v247)
- Product commits: **none.** Only automated DevOps (`3bd2c53`) and Content (`22c03b9`) reports landed.
- Last product change is still PR #37 (`04484fd`, 12-17). Cache stamp is `20261217b`; auto-bump handles the next push.
- Opportunity cost: code is ahead of the server by 5 PRs (#33–#37). Every day the VPS stays behind, shipped builds keep the old nearest-date fares and no snow scoring.

## Blocked
| Item | Blocker | Owner |
|------|---------|-------|
| Snow scoring, exact-trip fares, fare-lookup, iOS magic-link server side | VPS not redeployed. Needs `proxy.js` + `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. proxy.js alone crashes on boot. | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1). Reply with `docs/APP_REVIEW_NOTES_SHORT.txt` or resubmit. | Jack, ASC, ~2 min |
| Reddit/HN launch | Gated on VPS deploy + empty-fare measurement. | Jack |
| LLC → REI / Backcountry / GetYourGuide | LLC approval; off this month's critical path. | Jack |

## Bug triage
- **P0 — VPS deploy (Day 130).** Wrong fares on shipped builds, dead snow scoring. Weather cache is in-memory only; the restart wipes it, so deploy before traffic, not during.
- **P0 — App Review T+7.** Calendar-driven; no code fix.
- **P1 — Empty-fare rate unmeasured.** Post #35/#37, cards without an exact cached round trip show "Check flights." Fraction unknown.
- **Not issues:** Pro price ($9 vs $79; Pro cut, moot), Sentry (live), cache buster (auto-bumped, lockstep), JSON-LD / static h1 (SEO ~94/100; not the constraint under 1K users).

## This week's top 3
1. **SHIP — VPS 7-file deploy + `pm2 restart`**, backup old dir first, check `/health` and `pm2 logs` for "Cannot find module."
2. **SHIP — Answer/resubmit App Review today.**
3. **SHIP — Measure empty-fare rate on ~20 real routes** after deploy; settle "Check flights" copy before any Reddit post.

## Explicit product decisions
| Item | Decision | Why |
|------|----------|-----|
| VPS git-deploy automation | **SHIP right after this deploy** | 7-file copy is a missed-file crash waiting to happen. |
| `~$X` estimate on no-fare cards | **CUT** | Fare-honesty rule (12-17): no dollar unless it's the trip the link opens. |
| Pro revival, hotel scoring, new categories | **CUT** | <1K MAU; scope risk during review. |
| JSON-LD, static h1 | **DEFER to post-1K** | Distribution is App Store + Reddit. |
| Tag coverage (225/404 ≤2 tags) | **DEFER to January** | No bounce evidence. |
| Stale branches (~36 remote) | **DEFER to January** | Noise only. |
| More venue adds | **DEFER** | 404 is enough; deploy beats catalog. |

## Features rejected this week
- Estimated-price fallback on cards — breaks the fare-honesty rule.
- Hotels in deal score — v2.
- Re-enabling Wishlists/Trips tabs — wait for 1K users.
- New code features while the server is 5 PRs behind — more unshipped surface, same blocker.

## Success criteria
- 5K in 90 days: App Store live + Reddit post + ski-season compounding.
- 8K: App Store approval before the holiday queue, VPS healthy before ~Dec 24 traffic, one earned mention (r/skiing, r/travel), magic-link retention working.
- Leading indicators: weekly `book_click` rate, share of cards with a real fare, D1/D7 return, crash-free sessions (Sentry).

## One product risk nobody is talking about
**Client/server version skew.** Five PRs of client behavior (#33–#37) assume server files that aren't deployed. Web users get new client code immediately via Pages; the old proxy answers them with old semantics. The fallback in #32 covers some of this, but nobody has tested the matrix (new web client × old proxy, TestFlight build × old proxy). A mismatch shows up as wrong fares or blank cards on the busiest week, not as a crash Sentry will flag. Deploy, then test both clients against the live proxy.

**Escalation (v247):** Deadline math now matters. Apple's holiday review slowdown starts ~Dec 23 and the VPS deploy is a 10-minute job. If neither is done by Dec 22, the Christmas ski window ships with wrong fares on every installed build. Decision: **no new code work until the deploy is done.**

*PM v247 — automated run, 2026-12-20 UTC*
