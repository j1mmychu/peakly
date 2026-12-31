# Peakly PM Report v257 — 2026-12-31 (LAUNCH DAY +74, App Review T+18, VPS Day 142)

> **Status: 🟡 AMBER, improving on engineering, unchanged on distribution.** origin/main `74396ba` (fresh fetch). Live site and VPS unverified: this sandbox gets 403 from j1mmychu.github.io and peakly-api.duckdns.org (egress block, not an outage; no VPS P0 filed).

## Overnight activity
- #43 (whentofly arrival limits, hub fares, 400/day budget), #44 (stale-fare disagreement, weather backoff), #46 (cold open was spending ~500 whentofly checks and emptying the budget), #47 (honest `fetched_at`, next weekend filled at 0 seller budget, US weekend windows), #48 (Ignav prefetch fallback, capped 30/day, 920 lifetime).
- Verdict: #46 and #47 were the right builds. They fix budget burn and fare honesty, the trust core of the product. #48 is defensible but is a fifth fare-source layer: more server surface, still undeployed, and it spends a paid lifetime cap. Opportunity cost: no commit moved distribution (App Review reply, TestFlight, Reddit).
- Pattern to name: since 12-17 almost every commit is fare plumbing, and every one of them is VPS-only and inert until Jack deploys. Merged-but-undeployed server work is now roughly 15 files across 8+ PRs.

## Shipped since last report
- Merged to main, **not live**: #43, #44, #46, #47, #48 (VPS files: `proxy.js`, `fare-lookup.js`, `fare-budget.js`, `fare-warm.js`, `weekend-fares.js`, `seller-fare.js`, `ignav-fare.js`, `ignav-budget.js`, `log.js`). `app.jsx` unchanged except the 24h client max-age for Ignav quotes.

## Blocked (all Jack-only)
1. VPS deploy: copy files to `/opt/peakly-proxy`, set `IGNAV_API_KEY` plus the two cap env vars, `pm2 restart peakly-proxy`, watch memory on the 1GB droplet through the first warm.
2. App Review reply, submission `468d466e` (Guideline 2.1), 18 days. Use `docs/APP_REVIEW_NOTES_SHORT.txt`.
3. New TestFlight build off current main (workflow `TestFlight`).
4. Reddit/HN: gated on 1 and a fill-rate number (60%+ of ski cards with a real fare).

## Bug triage
- P0: App Review reply outstanding (blocks the iOS download path entirely).
- P0: VPS behind main (shipped builds can still show wrong-date fares until deploy).
- P1: most of 143 destination airports have no real Fri–Mon fare, so cards say "Check flights."
- P1 (new): Ignav is capped at 30/day, so it fills a few routes a day at best. It will not move fill rate to 60% alone. Do not count on it for the launch gate.
- P2: out-of-set origins silently fall back to LAX; needs a visible label.
- P3: stored cron prompt is stale (182 venues, Pro $9/mo, Sentry empty). Reality: 404 venues, Pro cut, Sentry live.

## Decisions
1. SHIP: App Review reply today. It costs 10 minutes and is the only thing between us and any iOS download.
2. SHIP: one combined VPS deploy including Ignav env vars, then `/health` per-origin fresh/empty counts as the fill-rate measurement.
3. SHIP: "fares from LAX" label for out-of-set origins.
4. DEFER: Reddit/HN, JSON-LD, static h1 until the fill-rate number exists.
5. CUT: any further fare source or fallback layer (a sixth is not coming), more origins, Wishlists/Trips un-hide, estimate fallback.
6. CUT: new PRs touching `server/` until the current set is live. Merging faster than deploying is just inventory.

## This week's top 3
1. App Review reply and TestFlight build.
2. VPS deploy and verify (`/health.ignav`, per-origin fresh/empty, memory).
3. Read the fill rate; decide the Reddit date from the number, not the calendar.

## Rejected this week
- Another fare provider: five sources already, and the bottleneck is deploy, not coverage.
- Pushing Reddit before real prices show on first paint: a launch spike on "Check flights" burns the one shot.

## Success criteria
App approved; fill rate 60%+ of ski cards with a real fare; no OOM after warm; Day-7 return visits. For 8K rather than 5K in 90 days: Reddit lands with real prices on first paint and the Friday-evening return loop (alerts or widget) is live, so day-one users come back the next weekend.

## Product risk nobody is talking about
The Ignav lifetime cap (920) is a hard ceiling on a paid source that burns about 30/day, so it is gone in about a month, silently. After that fill rate quietly drops back with no alert. Add a `/health` warning at 80% of lifetime cap, or accept it as a launch-week boost only.
