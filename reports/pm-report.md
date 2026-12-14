# Peakly PM Report v241 — 2026-12-14 (LAUNCH DAY +57, App Review: **T+1 — SKI WINDOW STATUS UNKNOWN**)

**Status: 🔴 RED — Dec 13 App Review reply deadline has passed. If Jack did not reply to submission `468d466e`, the submission auto-closes and the Christmas ski window is gone. The only way to know: open App Store Connect. If it's still open, reply NOW. VPS is Day 125 and now has a critical new dependency (`snow.js`) that will crash pm2 on restart unless both files are copied.**

> **Stale prompt notice — Day 69:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v240 → v241)

| Commit | What | Right call? |
|--------|------|-------------|
| `82509ea` | PR #29 — Audit loop: date labels on scores/fares, correct 2026–27 pass tags, stop offering Mammoth flights (drive-only), fix filter layout at 390px. | ✅ **Yes.** Accuracy work. Date labels fix the most common confusion: "is this score for this weekend or next?" Pass tags prevent a skiing-specific credibility hole over Christmas. |
| `ca6bfde` | PR #30 — Real resort snow reports from MtnPowder + SNOTEL depth within 8 miles. Never a model base estimate. server/snow.js added (322 lines), server/ski-venues.json (806 lines of resort mappings). | ✅ **Yes, with a caveat.** This is the highest-impact quality improvement of the quarter for ski venues. Live base depth from actual resort reports beats Open-Meteo modeled snowfall every time. The caveat: it ships dead (`/api/snow` returns 500 until Jack deploys snow.js to VPS). The code shipped on a Sunday before the VPS was updated. |
| `7a810d3` | PR #31 — Calm resort card (single score), fix iOS sign-in (proxy instead of direct WebKit), batch weekend fares (`/api/flights/batch`). | ✅ **Yes.** iOS sign-in fix is real user-facing friction on the platform that needs App Store approval. Batch fares reduce latency. |
| `c662c7c`+`7385ac5` | PR #28 — Fix build 8 audit: privacy, weekend fares, scores, Bachelor pick. | ✅ **Yes.** Accuracy bugs. |
| `7fdca2a` | DevOps report Dec 14 — YELLOW, 30 stale branches, all integrity checks green. | ✅ Routine. |
| `0dc5bd6` | Content report Dec 14 — GREEN 94/100, 404 venues clean. | ✅ Routine. |

**24-hour assessment:** Four PRs merged since v240. The repo is active — Jack is working. Quality of the work is high: snow reports, date labels, and iOS sign-in are all things that matter for the Christmas window. The problem is the deployment gap. Three significant PRs are live in GitHub but dead on the VPS. And the VPS redeploy is now more complex than it was yesterday: `snow.js` and `ski-venues.json` are new dependencies — a bare `proxy.js` copy + pm2 restart will crash the proxy.

---

## Overnight Activity Assessment

### What Jack actually built over the last 24 hours

Jack merged 3 PRs in a single day (Dec 13). That's real output. The decisions were right:

- **PR #29 (date labels):** Surfaces when users most needed clarity. A score labeled "this weekend (Dec 20–22)" is 10x more trustworthy than an unlabeled number.
- **PR #30 (snow reports):** This is the killer feature for a ski app in December. Whistler's card showing real base depth + open lifts instead of a model estimate is the credibility upgrade that makes the Reddit post possible.
- **PR #31 (iOS sign-in fix):** Removes friction on the exact platform Apple is reviewing. Every reviewer sees iOS.

### What's broken

The gap between repo and VPS means:
- `/api/snow` returns 500 for every ski venue card that requests it
- `/api/flights/batch` may behave differently than the old `/api/flights` endpoint depending on what's on VPS
- iOS sign-in fix (proxy route) is in app.jsx but the proxy it calls doesn't have that route yet

The app works because there's fallback logic everywhere. But the ski season's headline feature — real snow reports — is showing "no report" on every venue. That's the state users see today.

---

## Bug Triage

### 🔴 P0 — App Review status unknown (Jack-only action, check immediately)

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.

The Dec 13 deadline was yesterday. Two scenarios:

**Scenario A — Jack replied Dec 13:** Still in the window. Review takes 2–5 days. Christmas approval (~35% odds) is still possible. No action needed here.

**Scenario B — Jack did NOT reply:** The submission has auto-closed or is about to. Opening App Store Connect takes 60 seconds. If it's still open, reply NOW. `docs/APP_REVIEW_NOTES_SHORT.txt` is paste-ready. The review text exists. This is a copy-paste action.

**Either way, Jack needs to open App Store Connect and confirm status before anything else.**

### 🔴 P0 — VPS redeploy is now more complex, and `/api/snow` is dead

The VPS redeploy command has changed since yesterday. It now requires THREE files:

```bash
# From local machine:
scp server/proxy.js server/snow.js server/ski-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health | jq .
```

**A proxy.js-only copy will crash pm2** because `proxy.js` now `require('./snow')` and `snow.js` is not on VPS yet. Verify after restart: health response should include snow coverage stats.

Until this deploy lands: every ski venue card shows "no report" for base depth. That's the product's biggest new feature shipping as "broken."

### 🟡 P1 — 30 stale remote branches (up from 26 yesterday)

Four new branches appeared: `claude/analyze-test-coverage-WVIsT`, `claude/redesign-front-page-EndKs`, `claude/review-peakly-ux-UQ0Qu`, `claude/simplify-alerts-page-2ejGB`. These are likely exploratory agent runs. No urgency, but the number is growing — post-App Review cleanup is a 5-minute job:

```bash
git branch -r | grep -E 'origin/(claude|cursor)/' | sed 's|origin/||' | xargs git push origin --delete
```

Scan before running — verify no unmerged work in the cursor branches (some had real code).

### ✅ Closed This Week

- AIRPORT_COORDS 100% — closed
- BASE_PRICES 100% — closed  
- Sentry live — closed
- Venue dupes 0 — closed
- Brace balance clean — closed
- lateSeason 15 venues — correct
- GEAR_ITEMS 0 — correct (Amazon cut for v1)

---

## Priority List

### 1. SHIP — App Review: check status NOW, reply if still open (Jack-only, 10 minutes)

This is the only action that moves the 90-day projection. Everything else is table stakes.

### 2. SHIP — VPS redeploy with all three files (Jack-only, 10 minutes)

PR #30's snow reports are the Christmas feature. They show "no report" until Jack deploys. Run the 3-file scp + pm2 restart. The proxy must restart clean — verify with `/health`.

### 3. DEFER — Photos pipeline

~346 of 404 venues still showing generic stock. This is the Reddit launch gate. It's not the Christmas App Store gate. Sequence: App Review clears → VPS redeploy → photos → Reddit post. Don't skip steps.

---

## Explicit Product Decisions

| Decision | Verdict | Reasoning |
|----------|---------|-----------|
| Add 5 staged venues (Val d'Isère, Courchevel, Playa del Carmen, Seminyak, Niseko) | **DEFER** | No code ships until App Review returns. Val d'Isère and Courchevel would be strong Christmas adds. Stage them, don't ship them. |
| Peakly Pro revival | **CUT** | Still cut. <1K MAU. No revenue gap justifies reopening this. |
| SRI hashes on CDN scripts | **DEFER until 1K MAU** | Real security hardening. Wrong time. Babel inline eval risk means this needs a careful test. |
| Tags thin-coverage (190 beach venues with 2 tags) | **DEFER** | P2. Tags power search/filter but users aren't hitting the filter wall at current MAU. Post-launch sprint. |
| JSON-LD structured data | **CUT until 500 users** | SEO is 94/100. App Store + Reddit is the growth lever at this stage, not structured data. |

---

## Features REJECTED This Week

| Feature | Rejected Because |
|---------|-----------------|
| Re-enabling categories beyond ski + beach | Cut with deliberation on 2026-05-03. No product call has changed this. |
| Hotels in deal score | Deferred to v2 since May 2026. The simplicity is the product. |
| Any new analytics instrumentation | At <100 MAU, more instruments don't tell you more. Build what matters, not dashboards. |
| iOS widget Xcode wiring | Still needs 15-min one-time Xcode GUI step. Real. But App Review takes priority over features. |

---

## Success Criteria

**90-day projection (through mid-March 2027): 5K–8K users**

What has to be true for 8K, not 5K — updated view:

1. **App Review clears and the app ships.** Every other item is downstream of this.
2. **Snow reports land (VPS redeploy happens today).** This is the differentiator for Christmas week. A ski app showing real base depth from MtnPowder + SNOTEL in December is a credible product. A ski app showing "no report" is not.
3. **Reddit launch post in first week of January.** The post needs: (a) App Store listing live, (b) real snow reports working, (c) photos not obviously wrong. Currently 2 of 3.
4. **Photos pipeline runs before the Reddit post.** Whistler's card showing a beach kills the post. `UNSPLASH_KEY` is the only blocker. This has been deferred 57 days. It is now the critical path item between App Review approval and Reddit launch.

**What the last 24 hours changed about this projection:** PR #30 (snow reports) is the most significant quality leap in the last 2 months. If it ships on the VPS today, the Christmas window product is materially better. The 90-day projection improves from 5K to the 6K–7K range if snow reports + App Store approval + Reddit post land in sequence.

---

## One Product Risk Nobody Is Talking About

**The VPS redeploy complexity just doubled, and it's sitting undeployed at the worst possible time.**

PR #30 added `server/snow.js` (322 lines) and `server/ski-venues.json` (806 lines of resort mappings). These are hard dependencies — `proxy.js` now `require('./snow')` at the top level. A developer or future automated session who copies only `proxy.js` to the VPS (the documented deploy command) will crash pm2. The proxy goes down. All weather, flight, and snow data stops working. The app falls back to direct Open-Meteo (weather still works) but flights and snow reports go dark.

This isn't hypothetical. The documented deploy command in every PM report since v239 says `scp server/proxy.js root@...`. That command is now wrong. It needs to be `scp server/proxy.js server/snow.js server/ski-venues.json root@...`.

The fix is updating the documentation and the VPS deploy. But if someone runs the old command before reading this report, the proxy crashes.

**Action: Jack, when you SSH to redeploy, copy all three files. The old one-liner is wrong.**

---

*Report generated: 2026-12-14 by peakly-pm agent (automated)*
