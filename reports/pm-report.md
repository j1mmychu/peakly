# Peakly PM Report v259 — 2027-01-02 (LAUNCH DAY +76, App Review T+20, VPS Day 144)

> **Status: 🟡 AMBER, unchanged.** origin/main `2a2652b` (fresh fetch). Live site and VPS unverified: this sandbox gets 403 from j1mmychu.github.io and peakly-api.duckdns.org (egress block, not an outage; no VPS-down finding filed).

**v259 delta (2027-01-02):** no product commits since v258. Only the DevOps, Content and PM reports landed (`268f4ae`, `2a2652b`). `app.jsx` and `server/` are unchanged, so the decisions below carry over. Good: the server freeze held. The cost is another day with the VPS deploy, the App Review reply and the TestFlight build all still waiting on Jack.


## Overnight activity
- `bb329bd` (#49): warmer fare budgets paced across four 6h UTC windows, split evenly over LAX/SFO/JFK/BOS. Right call: it protects the 400/day budget so one reset can't empty the day. Cost: a fifth straight server-only change while the server is stale. The app (`app.jsx`) is untouched since 12-31, so no client regression risk.
- `0f9a6e0` (#48, 12-31): Ignav prefetch fallback, capped at 30/day and 920 lifetime. Reasonable fill lever, but the lifetime cap ends in about 31 days.
- Remaining commits: DevOps, Content and PM reports.

## Shipped since last report
- Warmer pacing (#49), in the repo only. Not live until the VPS is redeployed.

## Blocked (all Jack-only)
1. VPS deploy. The file list grew again (`fare-pace.js`, `ignav-budget.js`, `ignav-fare.js`). Use the scp list in today's DevOps report, and set `IGNAV_API_KEY` first. An old list crashes on restart with `Cannot find module`. Bundle the `_wxCache` disk persistence (Open #23).
2. App Review reply on submission `468d466e` (Guideline 2.1), now 19 days old. Paste `docs/APP_REVIEW_NOTES_SHORT.txt`.
3. New TestFlight build from current main.
4. Reddit/HN, gated on 1 and a measured fill rate (60%+ of ski cards with a real fare).

## Bug triage
- P0: VPS is about a dozen commits behind main. Shipped builds can show a wrong-date fare and none of the budget protections are active.
- P0: App Review reply outstanding. Each day is a day of launch lost.
- P1: Ignav lifetime cap is a hard cliff around 2027-02-01. Add a `/health` warning or a calendar reminder.
- P1: most destination airports still show "Check flights."
- P2: out-of-set origins silently fall back to LAX (needs a visible label).
- P3: the stored cron prompt is stale (182 venues, Pro $9/mo, Sentry empty). Reality: 404 venues, Pro cut, Sentry live. Jack should update the routine.

## Decisions
1. SHIP: VPS deploy today, then watch `pm2 monit` for an hour.
2. SHIP: App Review reply today.
3. SHIP: "fares from LAX" label for out-of-set origins.
4. DEFER: Reddit/HN, JSON-LD and static h1 until the deploy and a fill-rate number exist.
5. CUT: further server-side fare layers, more origins, and Wishlists/Trips un-hide. Server work is frozen until the current stack is live.

## This week's top 3
1. VPS deploy and verify (`/health` shows `.ignav` and per-window spend; `/api/weekend-fares/snapshot`).
2. App Review reply plus TestFlight build.
3. Measure fill rate per origin, then decide on Reddit.

## Rejected this week
- More fare sources or origins: the stack is already ahead of what is deployed.
- Un-hiding Wishlists/Trips: the 1K-user rule holds.

## Product risk nobody is talking about
Five budget and pacing layers are tuned for a quota that has never run in production. The paid fare budgets (whentofly 400/day, Ignav 920 lifetime) are small enough that a single Reddit spike could drain them in one day, and the fallback then is "Check flights" on most cards. The launch needs a fill-rate measurement, not more tuning.

## Success criteria
Fill rate of 60%+ on ski cards, no OOM on the 1GB droplet after the warm job, App approved. For 8K rather than 5K users in 90 days, the Reddit launch must land with real prices on first paint.
