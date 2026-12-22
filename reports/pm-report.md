# Peakly PM Report v249 — 2026-12-22 (LAUNCH DAY +65, App Review T+9, VPS Day 133)

**Status: 🔴 RED (unchanged) — fifth day with zero product commits on main (last: PR #37, 12-17). Christmas ski traffic is ~2 days out and Apple's holiday review slowdown starts tomorrow. Both Jack-only P0s (VPS deploy, App Review reply) are still open.**

> **Stale prompt notice — Day 76:** stored cron prompt says "182 venues, Pro $9/mo, Sentry DSN empty." Reality: 404 venues (134 ski / 270 beach), Pro cut, Sentry live, BASE_PRICES 100%. Fix the stored prompt.
> **Verification limit:** this sandbox blocks peakly-api.duckdns.org and j1mmychu.github.io (proxy 403) — egress block, NOT an outage. Live site and VPS are unverified. Git and PR state verified against a fresh fetch (origin/main `e31f97b`).

## Shipped since last report (v248 → v249)
- Product commits on main: **none.** Only DevOps (`562f20b`) and Content (`e31f97b`) reports.
- **New to this report: PR #38 is open and unmerged** ("Show real weather for every resort and settle fares within 5 seconds", opened 12-18, 10 files, +1108/−333). It touches `app.jsx`, `server/proxy.js`, and adds `server/weekend-fares.js`. Prior PM reports didn't mention it.

## Blocked
| Item | Blocker | Owner |
|------|---------|-------|
| Snow scoring, exact-trip fares, iOS magic-link server side | VPS not redeployed. Needs `proxy.js` + `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. proxy.js alone crashes on boot. **If PR #38 merges first, add `weekend-fares.js` (8 files).** | Jack, SSH, ~10 min |
| App Store approval | Submission `468d466e` (Guideline 2.1). Reply with `docs/APP_REVIEW_NOTES_SHORT.txt` or resubmit. | Jack, ASC, ~2 min |
| PR #38 | Awaiting a review/merge decision. Fixes cards hidden behind "Check flights", fares dropped by a slower pass, and a startup fare warm that priced nothing. | Jack |
| Reddit/HN launch | Gated on VPS deploy + empty-fare measurement. | Jack |
| LLC → REI / Backcountry / GetYourGuide | LLC approval; off this month's critical path. | Jack |

## Bug triage
- **P0 — VPS deploy (Day 133).** Shipped builds show old nearest-date fares ($207 shown vs $442 real on LAX→SEA Dec 18–21). Snow scoring is dead. Deploy before Dec 24 traffic; the restart wipes the in-memory weather cache.
- **P0 — App Review T+9.** Calendar-driven. After ~Dec 23 the queue slows to roughly Jan 2.
- **P1 — PR #38 sits unmerged for 4 days.** It fixes a user-visible defect: the grid hides cards once 40% of a category has a price, so the catalog looks smaller than 404. Its fix needs the same server deploy, so merge and deploy together, not separately.
- **P1 — Empty-fare rate unmeasured** ("Check flights" share after #35/#37). PR #38 adds `scripts/test-flight-prices.mjs`, which can do the measuring.
- **Not issues:** Pro price (Pro cut), Sentry (live), cache buster (auto-bumped; `20261217b` is only old because nothing shipped), JSON-LD / static h1 (not the constraint under 1K users).

## Overnight activity review
- Two report-only commits. Right call: nothing. Opportunity cost: another day of the server running 5 PRs behind the client.
- Pattern: five days of agent reports and no product movement. The reports are accurate and the bottleneck is one human at one terminal. Another report doesn't change that.

## This week's top 3
1. **SHIP — VPS deploy + `pm2 restart`.** Back up the old dir, run `node --check proxy.js`, then check `/health` and `pm2 logs` for "Cannot find module". Do it today.
2. **SHIP — Answer or resubmit App Review today.** It's a 2-minute action and the window closes tomorrow.
3. **SHIP — Review and merge PR #38 right after the deploy,** then redeploy `proxy.js` + `weekend-fares.js`. Run the price test script on ~20 real routes before any Reddit post.

## Explicit product decisions
| Item | Decision | Why |
|------|----------|-----|
| PR #38 (all-resorts weather, fares within 5s) | **SHIP after VPS deploy** | Fixes hidden cards and dropped fares. Merging before the server is current widens the skew. |
| VPS git-deploy automation | **SHIP right after both deploys** | The deploy is now 7–8 files by hand. A missed file is a crash on boot. |
| `~$X` estimate on no-fare cards | **CUT** | Fare-honesty rule (12-17). |
| Pro revival, hotel scoring, new categories | **CUT** | <1K MAU; scope risk. |
| JSON-LD, static h1 | **DEFER to post-1K** | Distribution is App Store + Reddit. |
| Tag coverage, stale branches, more venues | **DEFER to January** | No bounce evidence; deploy beats catalog. |
| Reddit/HN post | **DEFER until deploy + fare measurement done** | A post on wrong fares burns the one launch shot. |

## Features rejected this week
- Estimated-price fallback on cards — breaks fare honesty.
- Hotels in deal score — v2.
- Re-enabling Wishlists/Trips — wait for 1K users.
- Any new feature PR while the server is 5+ PRs behind — each one widens the deploy.

## Success criteria
- 5K in 90 days: App Store live + Reddit post + ski-season compounding.
- 8K: App Store approval before the holiday queue, VPS healthy before Dec 24, one earned mention (r/skiing, r/travel), magic-link retention working.
- Leading indicators: `book_click` rate, share of cards with a real fare, D1/D7 return, crash-free sessions.

## One product risk nobody is talking about
**The deploy surface keeps growing while nobody deploys.** The server needs 7 files today and 8 once PR #38 lands. Every day of delay adds another file that must be copied by hand, and a missed file crashes the proxy on boot (`proxy.js` alone does). A proxy crash during Christmas week means no fares and no weather for every user, and the client's fallbacks can mask it. Automate the deploy (copy-list script or git clone on the VPS) once, so this stops being a risk.

**Escalation (v249):** Today is the last full working day before the Dec 24 ski peak and the holiday review slowdown. If the deploy and the App Review reply aren't done by end of day Dec 22, expect the Christmas window to run on wrong fares and an unapproved app.

*PM v249 — automated run, 2026-12-22 UTC*
