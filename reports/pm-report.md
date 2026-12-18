# Peakly PM Report v245 — 2026-12-18 (LAUNCH DAY +61, App Review T+5, VPS Day 129)

**Status: 🔴 RED (unchanged) — no product commits in 24h. VPS 7-file deploy still undone. Christmas ski window opens in ~2 days.**

> **Stale prompt notice — Day 73:** the stored cron prompt says "182 venues, Pro $9/mo, Sentry DSN empty." Reality: 404 venues (134 ski / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%. Fix the stored prompt.
> **Verification limit:** this run's sandbox blocks j1mmychu.github.io and peakly-api.duckdns.org (proxy 403). That is an egress block, not an outage. Live site and VPS state below are unverified this run; git state is verified against a fresh fetch (origin/main `d45ba14`).

## Shipped since last report (v244 → v245)
- Product commits: **none.** Only `c04077d` (DevOps report) and `d45ba14` (Content report).
- Last product change remains PR #37 (`04484fd`, fare settling), after #35 (exact-trip fares) and #36 (TestFlight cert).
- Opportunity cost of a quiet day: low in code, high in calendar. Every unshipped Jack-only item now has a hard date on it.

## Blocked (specific blockers)
| Item | Blocker | Owner |
|------|---------|-------|
| Snow scoring, fare-lookup, exact-trip fare logic, iOS magic-link URL fix (server side) | VPS never redeployed. proxy.js on main needs `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. Deploying only proxy.js crashes on boot. Per CLAUDE.md, the old nearest-date fare behavior stays live for shipped builds until this lands. | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1). Reply with `docs/APP_REVIEW_NOTES_SHORT.txt` or resubmit. Holiday review slows from ~Dec 23. | Jack, ASC, ~2 min |
| Reddit/HN launch | Gated on VPS deploy (weather cache, correct fares). | Jack |
| LLC → REI / Backcountry / GetYourGuide | LLC approval. Not on this month's critical path. | Jack |

## Bug triage
- **P0 — VPS deploy (Day 129).** Wrong fares (nearest-date) and dead snow scoring on already-shipped builds. The weather cache is in-memory only, so the restart that ships this also wipes it (CLAUDE.md #23). Do the restart before traffic, not during.
- **P0 — App Review T+5.** Calendar-driven. No code fix possible.
- **P1 — Empty-fare rate unmeasured.** After PR #35/#37, cards without an exact cached round trip show "Check flights." Unknown fraction. See risk below.
- **Not issues:** Pro price discrepancy (Pro cut, moot), Sentry (live), cache buster (auto-bumped, lockstep green as of 12-17), JSON-LD / static h1 (SEO 94/100; not the constraint under 1K users).

## This week's top 3
1. **SHIP — VPS 7-file deploy + `pm2 restart`.** Verify `/health` and `pm2 logs` for "Cannot find module." Do it in one SSH session with a pre-copied backup of the old dir.
2. **SHIP — Answer/resubmit App Review today.**
3. **SHIP — Measure empty-fare rate on 20 real routes (5 min of `curl` after the deploy)** and decide the "Check flights" copy before any Reddit post.

## Explicit product decisions
| Item | Decision | Why |
|------|----------|-----|
| VPS git-deploy | **SHIP after this deploy lands** | 7-file SCP is a missed-file crash waiting for a rushed day. |
| Show `~$X` estimate on no-fare cards | **CUT** | CLAUDE.md fare-honesty rule (12-17): no dollar unless it is the trip the link opens. "Check flights" stays. Fix coverage, not honesty. |
| Pro revival, hotel scoring, new categories | **CUT** | <1K MAU, scope risk during review. |
| JSON-LD, static h1 | **DEFER to post-1K** | Distribution is App Store + Reddit. |
| Tag coverage (225/404 venues ≤2 tags) | **DEFER to January** | No bounce evidence. |
| Stale branches (~36) | **DEFER to January** | Noise. Prune once review settles. |
| More venue adds | **DEFER** | 404 is enough; deploy beats catalog. |

## Features rejected this week
- Estimated-price fallback on cards — breaks the fare-honesty rule just shipped.
- Hotels in deal score — v2.
- International tide/surf data — scope creep while NOAA/snow endpoints are still undeployed.
- Re-enabling Wishlists/Trips tabs — deferred until 1K users.

## Success criteria
- Hit 5K by 90 days: App Store live + Reddit post + ski-season compounding.
- Reach 8K: App Store approval before the holiday queue, VPS healthy before Dec 20 traffic, one earned mention (r/skiing, r/travel, blog), working magic-link retention.
- Leading indicators to watch: weekly `book_click` rate, share of cards with a real fare, D1/D7 return, crash-free sessions (Sentry).

## One product risk nobody is talking about
**The fare-honesty fix only pays off once the VPS is deployed, and it may make the grid look sparse.** The proxy now returns an empty fare unless an exact cached Fri–Mon round trip exists. Travelpayouts coverage is thin on many leisure routes, so a first-time user may see mostly "Check flights" buttons, which reads as broken instead of principled. Nobody has measured the fraction. Measure it before Reddit. If it's over ~40%, fix coverage (more cached lookups, nearby-airport search, better "Check flights" copy), not honesty.

*PM v245 — automated run, 2026-12-18 UTC*
