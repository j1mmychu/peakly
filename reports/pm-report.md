# Peakly PM Report v240 — 2026-12-13 (LAUNCH DAY +56, App Review: **T-0. TODAY IS THE LAST DAY.**)

**Status: 🔴 RED — Dec 13 is the final deadline for the App Review reply. This is the last report that can say "do it today." After today, the submission auto-closes. The ski peak window (Dec 23–Jan 6) closes with it.**

> **Stale prompt notice — Day 68:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v239 → v240)

| Commit | What | Right call? |
|--------|------|-------------|
| `dd3a299` | Content report Dec 13 — GREEN 94/100, 404 venues/0 dupes/100% photos+BASE_PRICES, 15 lateSeason, 5 new venue objects queued (Val d'Isère/Courchevel/Playa del Carmen/Seminyak/Niseko). | ✅ Routine. |
| `12a7a19` | DevOps report Dec 13 — YELLOW, App Review T-0, all integrity checks green, 26 stale remote branches. | ✅ Routine. |

**24-hour assessment:** Zero code changes. Correct. The catalog is at 404 venues, all integrity checks green, Sentry live, BASE_PRICES 100%. The app is in the best shape it has ever shipped in. The only thing that matters today is not in this repo.

---

## Overnight Activity Assessment

Three things happened since v239, in order of importance:

1. **App Review deadline is NOW.** `468d466e-ab22-4db5-bc51-d897a9bcfb8e` has been sitting at Guideline 2.1 — information needed — for over a month. The reply is written. `docs/APP_REVIEW_NOTES_SHORT.txt` is paste-ready. The screen recordings are logged in `docs/APP_REVIEW_NOTES.md`. This is a copy-paste action, not a code action. If it doesn't go today, the submission auto-closes and the Christmas ski window is gone. That is a ~$3K–$10K opportunity cost (App Store installs during peak ski week at any realistic conversion).

2. **Content confirms 5 new venues staged (Val d'Isère, Courchevel, Playa del Carmen, Seminyak, Niseko).** DEFER. Same call as v239. No venue touches the catalog until App Review returns a verdict. Val d'Isère and Courchevel would be strong additions for Christmas week — but not today.

3. **26 stale remote branches accumulating.** DEFER. Post-App Review housekeeping. The only risk is a confused future session treating a stale `cursor/` branch as current work — low probability.

---

## Bug Triage

### 🔴 P0 — App Review reply: today is the absolute last day

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.

**What to do:**
1. Open App Store Connect → My Apps → Peakly → Resolution Center
2. Paste contents of `docs/APP_REVIEW_NOTES_SHORT.txt` (< 4000 chars, verified)
3. Attach screen recordings per `docs/APP_REVIEW_NOTES.md` shot list
4. Send

**Timeline math:**
- Send today (Dec 13) → review Dec 18–22 → Christmas approval possible (~35% odds)
- Miss today → auto-close → re-queue → January at earliest → ski peak window fully missed
- Each day of delay since Nov 15 has cost ~1–2 days of ski-season organic App Store traffic

**No code change, no build, no git push resolves this. It's a human action.**

### 🟡 P1 — VPS Day 124 undeployed

Committed proxy.js fixes that are inert on the server:
- `forecast_days:14` — two-weekend scoring silently capped at 1 week
- `capacitor://localhost` CORS — iOS native calls fail outright
- `DELETE` CORS method — alert deletion silently broken since launch
- Rate limiter last-XFF fix — rate limiter bypassable

**5-minute fix after the App Review reply:**
```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health
```
Verify: uptime resets, `forecast_days:14` in health response.

### ⚠️ Housekeeping — 26 stale remote branches

26 `claude/` and `cursor/` branches. No urgency. Cleanup after App Review:
```bash
git branch -r | grep -E 'origin/(claude|cursor)/' | sed 's|origin/||' | xargs git push origin --delete
```
Scan before deleting — verify no unmerged work you want.

### ✅ CLOSED — AIRPORT_COORDS, BASE_PRICES, Sentry, brace balance, venue dupes

All closed. Never re-open. App is structurally clean.

---

## Priority List

### 1. SHIP — App Review reply (Jack-only, today, non-negotiable)

No code. No build. 10 minutes. If this doesn't happen today, the ski season launch is January at best.

### 2. SHIP — VPS redeploy (Jack-only, same session, 5 minutes)

Do this immediately after sending the App Review reply. Two-weekend scoring comes back live. iOS CORS unblocks. Alert deletion works. It has been 124 days. The window is today while Jack is already on the computer.

### 3. DEFER — 5 queued venues (Val d'Isère, Courchevel, Playa del Carmen, Seminyak, Niseko)

After App Review result. These are strong adds — Courchevel and Val d'Isère are peak Christmas ski destinations. Stage them, don't ship them until the submission clears.

---

## Explicit Product Decisions

| Decision | Verdict | Reasoning |
|----------|---------|-----------|
| Add 5 queued ski/beach venues before App Review | **DEFER** | Zero code ships until Apple responds. The catalog at 404 is not the reason we don't have an app. |
| Clean up 26 stale remote branches | **DEFER** | Post-App Review housekeeping. No urgency, no risk. |
| Tags thin-coverage fix (Content flagged 70% of beach venues have only 2 tags) | **DEFER** | Tags power search/filter UX. Real fix, but not the launch gate. Queue for post-App Review sprint. |
| JSON-LD structured data | **CUT until 500 users** | SEO is 94/100. The constraint on the 90-day projection isn't search traffic — it's App Store + Reddit. JSON-LD doesn't move the needle before 500 users. |
| Photos: 346 of 404 venues still showing generic stock | **P1 post-App Review** | This is the Reddit launch quality gate. Whistler's card shows a beach. That kills the post. Run `UNSPLASH_KEY=... node scripts/photos-fetch.mjs` after App Review clears, before Reddit post. |

---

## Features REJECTED This Week

| Feature | Rejected Because |
|---------|-----------------|
| Any new venue category | Surfing was cut with deliberation. No category comes back without a real product call and a scoring-algorithm review. |
| Peakly Pro revival | Cut for v1. No revenue gap at <1K MAU justifies reopening this. |
| Hotels in deal score | Deferred to v2 since May 2026. Still deferred. The simplicity moat is the product. |
| SRI on CDN scripts + CSP meta | Medium risk (could break Babel inline eval). Real security hardening, wrong time — do it when MAU > 1K and the app is stable. |

---

## Success Criteria

**90-day projection (through mid-March 2027): 5K–8K users**

What has to be true for 8K, not 5K:

1. **App Review clears before Christmas (~35% if reply sent today, ~0% if missed).** The ski peak window Dec 23–Jan 6 is worth 3× the organic App Store traffic of any other week this quarter.

2. **Reddit launch post lands first week of January.** Target: r/skiing (2.1M members), r/travel (11M members), r/snowboarding (450K). A single well-received post with real weekend scores is the primary growth vector. This requires the App Store listing to exist so the post has somewhere to send iOS users.

3. **Photos are real before the Reddit post.** ~346 venues show generic stock unrelated to the actual venue. Whistler's card shows a beach photo. That's the credibility hole that kills the post. `scripts/photos-fetch.mjs` exists. `UNSPLASH_KEY` is the only blocker. This needs to happen in the week between App Review result and the Reddit post.

4. **VPS redeploy lands today.** Two-weekend scoring is the product's core promise in January. Users in January are comparing weekend options (Christmas vs NYE vs Jan 2 weekend). A single-weekend view is a weakened product.

**What doesn't move the needle:** adding venues (catalog is excellent at 404), more affiliate streams, structured data, branch cleanup. Those are table stakes already met or genuinely low-leverage at <1K MAU.

---

## One Product Risk Nobody Is Talking About

**The photos problem will kill the Reddit post, and nobody has acted on it in 56 days.**

Every PM report since v183 has noted that ~346 of 404 venues show generic stock photos unrelated to their venue. Whistler shows a beach. Bora Bora shows a European mountain. The pipeline exists (`scripts/photos-fetch.mjs → photos-review.mjs → photos-apply.mjs`). The only blocker is `UNSPLASH_KEY`.

The Reddit launch is the primary growth lever for the 90-day projection. The post's credibility lives or dies on what a user sees when they tap "Whistler" or "Bora Bora" after clicking the link. Generic stock kills social proof instantly — the upvotes stop, the comments turn critical, and the organic App Store installs never materialize.

App Review → VPS redeploy → photos → Reddit post. That's the ship sequence. The photos step has been deferred for 56 days. It is now the critical path item between App Store approval and the Reddit launch.

**Get the Unsplash key into the environment and run the pipeline the same day App Review clears.**

---

*Report generated: 2026-12-13 by PM agent v240*
