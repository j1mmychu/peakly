# Peakly PM Report v248 — 2026-12-21 (LAUNCH DAY +64, App Review T+8, VPS Day 132)

**Status: 🔴 RED (unchanged) — fourth day with zero product commits (last: PR #37, 12-17). Christmas ski traffic ~4 days out. Apple's holiday review slowdown starts ~Dec 23. The VPS 7-file deploy and the App Review reply are both still Jack-only and still open.**

> **Stale prompt notice — Day 75:** stored cron prompt says "182 venues, Pro $9/mo, Sentry DSN empty." Reality: 404 venues (134 ski / 270 beach), Pro cut, Sentry live, BASE_PRICES 100%. Fix the stored prompt.
> **Verification limit:** this sandbox blocks peakly-api.duckdns.org (proxy 403) — egress block, NOT an outage. VPS/live state unverified. Git state verified against a fresh fetch (origin/main `564f891`).

## Shipped since last report (v247 → v248)
- Product commits: **none.** Only DevOps (`ac620cc`) and Content (`564f891`) reports.
- Last product change: PR #37 (`04484fd`, 12-17). Code is 5 PRs (#33–#37) ahead of the server.

## Blocked
| Item | Blocker | Owner |
|------|---------|-------|
| Snow scoring, exact-trip fares, iOS magic-link server side | VPS not redeployed. Needs `proxy.js` + `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. proxy.js alone crashes on boot. | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1). Reply with `docs/APP_REVIEW_NOTES_SHORT.txt` or resubmit. | Jack, ASC, ~2 min |
| Reddit/HN launch | Gated on VPS deploy + empty-fare measurement. | Jack |
| LLC → REI / Backcountry / GetYourGuide | LLC approval; not on this month's critical path. | Jack |

## Bug triage
- **P0 — VPS deploy (Day 132).** Shipped builds show old nearest-date fares; snow scoring dead. Deploy before Dec 24 traffic; restart wipes the in-memory weather cache.
- **P0 — App Review T+8.** Calendar-driven; slowdown ~Dec 23.
- **P1 — Empty-fare rate unmeasured** ("Check flights" share after #35/#37).
- **Not issues:** Pro price (Pro cut), Sentry (live), cache buster (auto-bumped), JSON-LD / static h1 (not the constraint under 1K users).

## This week's top 3
1. **SHIP — VPS 7-file deploy + `pm2 restart`** (back up old dir; check `/health` and `pm2 logs` for "Cannot find module").
2. **SHIP — Answer/resubmit App Review today.**
3. **SHIP — Measure empty-fare rate on ~20 real routes**, settle "Check flights" copy before any Reddit post.

## Explicit product decisions
| Item | Decision | Why |
|------|----------|-----|
| VPS git-deploy automation | **SHIP right after this deploy** | 7-file manual copy is a missed-file crash waiting to happen. |
| `~$X` estimate on no-fare cards | **CUT** | Fare-honesty rule (12-17). |
| Pro revival, hotel scoring, new categories | **CUT** | <1K MAU; scope risk. |
| JSON-LD, static h1 | **DEFER to post-1K** | Distribution is App Store + Reddit. |
| Tag coverage, stale branches, more venues | **DEFER to January** | No bounce evidence; deploy beats catalog. |

## Features rejected this week
- Estimated-price fallback on cards — breaks fare honesty.
- Hotels in deal score — v2.
- Re-enabling Wishlists/Trips — wait for 1K users.
- Any new code feature while the server is 5 PRs behind.

## Success criteria
- 5K in 90 days: App Store live + Reddit post + ski-season compounding.
- 8K: App Store approval before the holiday queue, VPS healthy before Dec 24, one earned mention (r/skiing, r/travel), magic-link retention working.
- Leading indicators: `book_click` rate, share of cards with a real fare, D1/D7 return, crash-free sessions.

## One product risk nobody is talking about
**Client/server version skew.** Web users get #33–#37 instantly via Pages while the old proxy answers with old semantics; untested matrix (new web × old proxy, TestFlight × old proxy). Failure mode is wrong fares or blank cards in the busiest week, not a crash Sentry flags. Deploy, then test both clients against the live proxy.

**Escalation (v248):** If the deploy and App Review reply aren't done by Dec 22, the Christmas ski window runs on wrong fares and an unapproved app. No new code work until both are done.

*PM v248 — automated run, 2026-12-21 UTC*
