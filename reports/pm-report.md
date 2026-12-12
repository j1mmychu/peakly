# Peakly PM Report v239 — 2026-12-12 (LAUNCH DAY +55, App Review: **T-0. Reply today or the submission auto-closes.**)

**Status: 🔴 RED — The Dec 13 deadline is tomorrow. Sending the App Review reply is the only job that matters today. No code change I make changes this. Jack: open App Store Connect, paste `docs/APP_REVIEW_NOTES_SHORT.txt`, send.**

> **Stale prompt notice — Day 67:** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v238 → v239)

| Commit | What | Right call? |
|--------|------|-------------|
| `3f6471a` | DevOps report Dec 12 — YELLOW, T-1 App Review, all integrity checks green. | ✅ Routine. |
| `ee4e821` | PM report v238 (Dec 11) — AIRPORT_COORDS CLOSED, App Review T-1 framing. | ✅ Correct. |
| `a7ca115` | Content report Dec 11 — 91/100, 5 new venues queued. | ✅ Routine. |

**24-hour assessment:** Zero code changes since PR #27 on Dec 10. This is correct. No app.jsx should touch this repo until App Review clears. The right call is to hold.

---

## Overnight Activity Assessment

Three things:

1. **App Review submission `468d466e` is at T-0.** The deadline is Dec 13. The reply window is today. Miss it and Apple auto-closes the submission — full re-queue means January at earliest, missing the entire Christmas ski peak window. The reply is written, paste-ready in `docs/APP_REVIEW_NOTES_SHORT.txt`. Screen recording shot list is in `docs/APP_REVIEW_NOTES.md`. **This is a 10-minute action requiring no code, no build, no git.**

2. **All signals are green.** DevOps confirms: 404 venues / 0 dups / 5824/5824 braces / AIRPORT_COORDS + AP_CONTINENT + BASE_PRICES all 100% / PEAKLY_BUILD current at `20261210b` / Sentry live. The app is in the best shape it's ever been in. The only blocker is a human sending an email.

3. **5 venues queued by Content (Davos, Livigno, Koh Lanta, Barbados, La Plagne).** DEFER. Not touching the venue catalog until App Review result is in hand. This is not a close call.

---

## Bug Triage

### 🔴 P0 — App Review reply: today is the last day

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` — Guideline 2.1, information needed.

**Files:**
- `docs/APP_REVIEW_NOTES_SHORT.txt` — paste-ready reply, <4000 chars
- `docs/APP_REVIEW_NOTES.md` — full shot list + screenshot checklist
- `support.html` — live support page

**Timeline math:**
- Reply today (Dec 12) → review Dec 18–22 → Christmas approval possible (slim but real)
- Miss Dec 13 → auto-close → re-queue → January → ski peak window missed entirely

**This is the only P0. No commit resolves this.**

### 🟡 P1 — VPS Day 123 undeployed

`server/proxy.js` changes committed Oct 2, not live on the server:
- `forecast_days:14` — two-weekend scoring blocked
- `capacitor://localhost` CORS — iOS native calls fail
- `DELETE` in CORS methods — alert deletion silently fails
- Last X-Forwarded-For fix — rate limiter bypassable

**Not blocking App Review. Do this AFTER the reply is sent, same session.**

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health
```

Verify: uptime resets, `forecast_days:14` in health response.

### ⚠️ Housekeeping — 27 stale remote branches

DevOps flagged 27 stale `claude/` and `cursor/` branches. No urgency. Post-App Review cleanup:

```bash
git branch -r | grep -E 'origin/(claude|cursor)/' | sed 's|origin/||' | xargs git push origin --delete
```

Review first — don't delete a branch with unmerged work you want. But these are mostly worktree artifacts and can go.

### ✅ CLOSED — AIRPORT_COORDS
All 165 venue APs covered in both AP_CONTINENT and AIRPORT_COORDS. Never re-open.

### ✅ CLOSED — BASE_PRICES
100% coverage. 183 destination keys. Never re-open.

### ✅ CLOSED — Sentry
DSN `9416b032a46681d74645b056fcb08eb7` wired in both `index.html:80` and `app.jsx:8`. Live.

---

## Priority List

### 1. SHIP — App Review reply (Jack-only, today)

No code. No build. 10 minutes. If this doesn't happen today, the ski season launch window is gone.

### 2. SHIP — VPS redeploy (Jack-only, today, 5 minutes after the reply)

SSH, `scp`, `pm2 restart`. Two-weekend scoring comes back, iOS CORS unblocks, alert deletion works. It has been Day 123. The window is today while Jack has App Store Connect open.

### 3. DEFER — 5 queued venues (Davos, Livigno, Koh Lanta, Barbados, La Plagne)

After App Review clears. Not before. App Store Guideline 4.2 risk (minimum functionality) is real on a Capacitor app — shipping a venue wave mid-review adds noise Apple doesn't need to see. The catalog is excellent at 404. These can wait a week.

---

## Explicit Product Decisions

| Decision | Verdict | Reasoning |
|----------|---------|-----------|
| Add 5 queued venues before App Review | **DEFER** | No code ships until Apple responds. Period. |
| Clean up 27 stale branches | **DEFER** | Post-App Review housekeeping, not today. |
| Add fare trip-length sanity check (tighten 2–16 to 2–5 nights) | **DEFER** | No live data yet to validate the concern. Flag for first post-launch analytics review. |

---

## Features REJECTED This Week

| Feature | Rejected Because |
|---------|-----------------|
| Any new venue category | Surfing was cut with deliberation. No category comes back without a real product call and a scoring-algorithm review. |
| Peakly Pro revival | Cut for v1. No revenue gap at <1K MAU justifies the scope. |
| JSON-LD structured data | SEO is 91%. Not the lever that moves the 90-day projection from 5K to 8K — the lever is App Store approval and a Reddit post. |
| Hotels in deal score | Deferred to v2 since May. Still deferred. Flights + conditions is the promise; adding hotels adds complexity and breaks the simplicity moat. |

---

## Success Criteria

**90-day projection (through mid-March 2027): 5K–8K users**

What has to be true for 8K, not 5K:

1. **App Review clears before Christmas (probability: ~40% if reply sent today, ~5% if missed).** The ski peak window is Dec 23 – Jan 6. App Store installs during this window are worth 3× what they'd be in February.

2. **Reddit launch post lands in the first week of January.** Target: r/skiing (2.1M members) and r/travel (11M members). A single well-received post with real weekend scores is the growth vector.

3. **Photos are real.** Of 404 venues, ~346 show generic stock. The Reddit post will link directly to venue cards. If Whistler's card shows a beach, the post dies. This is the quality gate for the Reddit launch.

4. **Two-weekend scoring is live.** VPS redeploy unlocks this. A user browsing in January should see BOTH upcoming weekends scored side-by-side. That's the product promise. Right now it's blocked by a 5-minute SSH action.

**What doesn't move the needle:** adding venues, more affiliate streams, structured data, branch cleanup. Those are table stakes already met or genuinely low-leverage at <1K MAU.

---

## One Product Risk Nobody Is Talking About

**The App Review reply has already been delayed 27 days past the original Nov 15 deadline.**

Every agent report has flagged "App Review T-N days" as the P0. The reply exists. It's written. It's in `docs/APP_REVIEW_NOTES_SHORT.txt`. And yet here we are on Day 55 of launch with an un-sent reply to a Guideline 2.1 information request.

The risk isn't that the submission gets rejected. The risk is that the submission auto-closes from inactivity and Apple treats it as an abandoned app — which affects the queue priority on the next submission. First impressions with App Review matter. An abandoned Guideline 2.1 response followed by a re-submission looks like the developer doesn't know how the process works.

**This is a credibility risk, not just a timing risk. Send the reply today.**

---

*Report generated: 2026-12-12 by PM agent v239*
