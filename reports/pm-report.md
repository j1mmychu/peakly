# Peakly PM Report v243 — 2026-12-16 (LAUNCH DAY +59, App Review T+3, VPS Day 127)

**Status: 🔴 RED — VPS deploy is now Day 3 overdue. Snow/forecast scoring broken on live site. App Review T+3 past the ski window Jack stated. Christmas traffic starts Dec 20 — 4 days.**

> **Stale prompt notice — Day 71:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v242 → v243)

| Commit | What | Right call? |
|--------|------|-------------|
| `638f490` | PR #34 — Fix magic-link emails. Native iOS now uses `peakly://` return URL instead of `capacitor://localhost/` (which Mail can't open). Browser sign-in uses the live GitHub Pages URL. Proxy rewrites any rogue localhost address. +136 lines app.jsx, proxy.js updated. | ✅ **Yes, right call.** This was blocking magic-link auth on iOS. The sign-in flow was silently broken for anyone who tried on the TestFlight build — the confirmation email landed in their inbox with a link that opened nothing. This is a P0 for App Store. Ship it and deploy it. |
| `163c94b` | Daily Content report (automated) | ✅ Routine |
| `a5320ee` | Daily DevOps report (automated) | ✅ Routine |

**24-hour assessment:** PR #34 is the most user-impacting fix of the week. Broken email auth means every user who tried to sign in and cloud-sync on iOS got a dead link. That's a silent trust killer. Good catch. Merged fast, deployed via GitHub Pages automatically. VPS piece of PR #34 (proxy.js rewrite logic) is in the 5-file deploy that's still sitting on Jack's desk.

---

## Overnight Activity (Dec 15 → Dec 16)

One PR merged. Zero VPS deploys. Zero App Review responses detected.

The gap between GitHub Pages (up to date) and the VPS (3 PRs behind) keeps widening. The VPS is now carrying a proxy.js from before PR #34's proxy rewrite, which means the localhost→peakly:// URL correction isn't live server-side yet. iOS sign-in confirmation emails still redirecting to the old URL on the production backend.

---

## Bug Triage

### 🔴 P0-1 — VPS deploy: Day 3, now 5+ files required

proxy.js requires `./snow` and `./forecast` at startup (PR #30/33). Those files don't exist on the VPS. If pm2 restarts for any reason, the proxy dies and takes all scoring, weather, and flights with it. Additionally PR #34's proxy.js URL rewrite isn't live yet.

**Files required (minimum 5):**
```
server/proxy.js
server/snow.js
server/forecast.js
server/ski-venues.json
server/beach-venues.json
```

**Time to fix:** 10 minutes. SCP + pm2 restart + `/health` verify. Jack-only task.

**Consequence of continued delay:** The app is quietly serving ski venues without real snow depth (the whole point of PR #30/33). The Christmas ski traffic window opens in 4 days. Every user who opens the app between now and VPS deploy gets degraded data — they just don't know it.

### 🔴 P0-2 — iOS magic-link auth broken end-to-end (server-side piece not live)

PR #34 fixed the app.jsx side (redirects to `peakly://` on native). The proxy.js rewrite logic (corrects stale localhost URLs) is in the same PR but requires the VPS deploy. Until that lands, a user getting an old-cached email confirmation link still bounces to a dead URL.

This is a dependency on P0-1. Same 10-minute fix. No separate action required.

### 🔴 P0-3 — App Review T+3: Christmas window at risk

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e`. Guideline 2.1. The ski season rationale Jack stated was "December." We're Dec 16. Dec 20 is Christmas week. The App Store holiday review queue slows ~50% from Dec 23 through Jan 2.

If Jack hasn't replied to Apple's information request: paste `docs/APP_REVIEW_NOTES_SHORT.txt` into ASC today. If submission is closed: resubmit. Getting into the queue by Dec 17 is the last realistic shot at a pre-Christmas approval.

### 🟡 P1 — Cache buster stale (20261215b, should be 20261216a)

PR #33/34 merged via GitHub and bypassed the auto-push hook. Users cached before those merges are running old code. DevOps has the exact 3-line fix. Bundle this into the next manual code push.

### ✅ Green

- 404 venues, 0 dups, braces 5992/5992 ✅
- BASE_PRICES 100% (all 167 venue APs covered) ✅
- AP_CONTINENT + AIRPORT_COORDS 100% ✅
- lateSeason 15 venues ✅
- Sentry live ✅
- GEAR_ITEMS 0 ✅

---

## Priority List — Top 3 Only

### 1. SHIP — VPS 5-file deploy (Jack-only, 10 min, today)

Do this first. It unblocks: real snow scoring live for Christmas traffic, PR #34's server-side auth fix, the cache buster bump (do it in the same session).

```bash
# Local machine:
scp server/proxy.js server/snow.js server/forecast.js \
    server/ski-venues.json server/beach-venues.json \
    root@198.199.80.21:/opt/peakly-proxy/

# VPS:
ssh root@198.199.80.21
cd /opt/peakly-proxy && pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Verify: `/health` shows `snow` and `forecast` keys. No "Cannot find module" in pm2 logs.

### 2. SHIP — Reply to App Review (Jack-only, 2 min, TODAY)

Open App Store Connect. Check submission `468d466e`. If alive: paste `docs/APP_REVIEW_NOTES_SHORT.txt`. If closed: resubmit same binary. Dec 16 is the last day with a realistic pre-Christmas approval window.

### 3. SHIP — Bump cache buster to 20261216a (agent can do, 2 min)

DevOps report has the exact 3-line fix. Bundle into the next commit that touches app.jsx/sw.js/index.html. The PR #34 app.jsx changes are live on GitHub Pages but users with old SW caches won't get them until the CACHE_NAME changes.

---

## Explicit Product Decisions This Report

| Item | Decision | Reasoning |
|------|----------|-----------|
| VPS deploy automation (git on server) | **SHIP: wire git-pull deploy before next server-side PR** | We're now doing 5-file manual SCPs. The next server-side PR makes it 6+. This is the last report that will say "10-minute fix" — complexity compounds. Before any more server/*.js code lands, wire git on the VPS: `git clone git@github.com:j1mmychu/peakly.git /opt/peakly-proxy-git`, update the deploy to `git pull && pm2 restart`. Cost: 20 minutes once. Payoff: every future PR auto-applies with a single SSH command. |
| Stale branches (33 branches, growing by 2/day) | **DEFER to first week of January** | Noise, not risk. Don't touch during App Review. |
| JSON-LD structured data | **CUT until 500 users** | SEO drives organic search. App Store + Reddit drives our first 5K. Zero evidence structured data is the constraint. |
| Tags thin coverage (225 venues at ≤2 tags) | **DEFER to January** | Filter wall is not a problem at current scale. |
| International tide data (CMEMS etc.) | **DEFER until US tide verified live** | The US NOAA tide differentiator isn't even deployed yet (blocked on P0-1). Don't add scope before the existing feature is live. |

---

## Features Rejected This Week

| Feature | Reason |
|---------|--------|
| Peakly Pro revival | <1K MAU. No revenue pressure. Table it. |
| H1 static fallback for SEO | SEO is 94/100. App Store + word-of-mouth is the growth lever, not search crawlability. |
| Hotel booking in deal score | Still v2. Scope creep during a live App Review window is exactly how apps get rejected for unfinished features. |

---

## Success Criteria

**What defines success at 90 days (March 2027)?**
- 5K users: Reddit launch + App Store approval, natural compounding
- 8K users: Reddit launch + App Store approval + at least one earned media hit (ski blog, weather nerd tweet, etc.)

**What has to be true for 8K, not 5K:**
1. App Store live before Christmas (Dec 20 deadline). The ski season discovery window is Nov–Jan. Missing it costs 3 months of organic App Store traffic on "ski weekend" searches.
2. Snow depth scoring live (VPS deploy) so the app actually delivers on its promise when the Christmas ski crowd arrives.
3. At least one piece of earned distribution: a Reddit post in r/skiing or r/travel, a tweet from a ski influencer, or a mention in a weekend-sports newsletter.
4. Magic-link auth working (PR #34 + VPS deploy) so users can sync across devices — the trust moment that converts a curiosity tap into a retained user.

**Current 90-day risk:** If the VPS stays un-deployed through Christmas week and App Review stays stuck, the app will have its first real traffic window (Christmas ski planners searching for weekend trips) with broken snow scoring and no App Store presence. That's the scenario where we land at 2K users, not 5K.

---

## One Product Risk Nobody Is Talking About

**The repo is growing a silent server-side complexity tax.**

In the last 2 weeks: snow.js (PR #30), forecast.js + ski/beach-venues.json (PR #33), proxy.js URL rewrite (PR #34) — over 2,500 lines of new server-side code, 5 new server files, all deployed via manual SCP to a hand-copied directory.

The VPS was designed as a thin proxy (200-line proxy.js). It's becoming an application server. Each new module that lands on main without an automated deploy path creates a window where the live server and the repo diverge. Right now that window is 3 days. After the next server PR it'll be longer.

The risk isn't today — it's that by February, the VPS deploy SCP list will be 8 files, some with npm deps, and Jack will be doing this manually from whatever machine he happens to have open. One missed file on a rushed deploy and snow scoring silently breaks again, except now it's during peak traffic and there's no agent watching it at 4am.

**The fix is wiring git on the VPS, today, not next month.** See decision above.

---

*PM v243 — automated run, 2026-12-16 UTC*
