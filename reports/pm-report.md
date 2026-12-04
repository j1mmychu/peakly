# Peakly PM Report v231 — 2026-12-04 (LAUNCH DAY +47, Christmas Window: T-9 days to reply deadline)

**Status: 🔴 RED — App Review MISSED +21 days. Christmas window reply deadline: Dec 13 (9 days). Auto-close risk: ~9 days. VPS Day 115 undeployed. Code freeze Day 34.**

> **Stale prompt notice — Day 59 (still unchanged):** Stored cron prompt says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality: **404 venues (134 skiing / 270 beach), 2 categories, Pro cut, Sentry live, BASE_PRICES 100%.** Jack: 2-minute fix in the Claude.ai interface. This notice stays in every report until it's fixed.

---

## Shipped Since Last Report (v230 → v231)

| Commit | What | Right call? |
|--------|------|-------------|
| `890e6cc` | DevOps report Dec 4 — RED, VPS Day 115, App Review +21d, 20 stale branches unchanged | ✅ routine |
| `66ef544` | Content report Dec 4 — 98/100, 404 clean, FLL gap day 2, 5 new venue proposals (blocked by freeze) | ✅ routine |

**Zero app code commits for 34 consecutive days.** Code freeze holds. Correct until App Review resolves.

**Overnight (Dec 3 → Dec 4):**
- Data health holds at 98/100. Catalog clean: 404 venues, 0 dup IDs, 165/165 AP coverage, 15 lateSeason flags, 181 BASE_PRICES origin airports.
- FLL gap is now Day 2 as a named P1. Still blocked by freeze.
- Content proposed 5 more venues today: Fort Lauderdale + Ka'anapali (Maui) + Bridger Bowl (MT ski) + Isla Mujeres (MX beach) + Timberline Lodge (OR ski). Isla Mujeres is a good addition — no Yucatan beach currently served north of Playa del Carmen, significant FLL departure traffic.
- 20 stale branches: unchanged. Dec 13 hard deadline stands.
- Venue backlog now ~80 (75 prior + 5 today). Grows by ~5/day.

---

## Overnight Activity Assessment

**9 days to Dec 13.** The window is narrowing from one side only. No technical blockers remain.

The backlog math is becoming a problem: at ~5 venues/day during a frozen code base, the queue will be ~95 venues by Dec 13 and ~120 by Dec 20. The right answer is not to extend the freeze — it's to validate the backlog now so the first post-freeze batch can ship in one clean, tested commit rather than a 100-venue panic paste. **Run `validate-venues.mjs` this week.**

---

## Bug Triage

### 🚨 P0-A — App Review: MISSED +21 days. Reply deadline Dec 13 (9 days).

Day 21 missed. **9 days left before auto-close risk.**

- **Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`
- **Reply text:** `docs/APP_REVIEW_NOTES_SHORT.txt` — <4000 chars, paste-ready
- **Action:** App Store Connect → resolution center → reply → done

**Updated scenarios:**
- Reply Dec 4–6 → review clears Dec 11–20 → strong Christmas window (best case remaining)
- Reply Dec 7–9 → review clears Dec 14–23 → possible Christmas, no margin for re-review
- Reply Dec 10–12 → review clears Dec 17–26 → tightest scenario, one re-review = miss
- Dec 13+ → auto-close → re-queue → miss ski season peak

This is not a technical problem. It's a one-paste action that has been open for 21 days.

### 🚨 P0-B — VPS Redeploy: Day 115.

No change. Breaks two-weekend scoring + iOS native proxy + alert deletion. 15-minute task. Same SSH session as the App Review reply.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy && pm2 status"
curl -s https://peakly-api.duckdns.org/health | jq .
```

### 🚨 P0-C — `fix-appjsx-final` + `restore-appjsx` rollback bombs: Day 34.

Still live on GitHub. Delete while logged in for the App Review reply. 30 seconds.

### P1 — FLL (Fort Lauderdale): 0 beach venues. Day 2.

Top-5 US departure hub. Zero venues served from FLL in December. East Coast Caribbean traffic goes unserved with locally-priced fares. Ships as first post-freeze venue batch. Frozen until App Review clears.

### P1 — SXM + LGK airport data gaps.

Both missing from `AP_CONTINENT`/`AIRPORTS`. Ships alongside FLL batch. 4 lines. 

### P2 — ~80 unvalidated venues in backlog.

DEFER shipping. Run `validate-venues.mjs` this week during the freeze. Validate; don't commit. Ship in batches of 10–15 after freeze lifts.

### P2 — 20 stale remote branches. Hard deadline Dec 13.

Delete in the same GitHub session as the App Review reply. No extension.

### P2 — Cache stamp `20261031a`: 34 days stale.

DEFER. Auto-bumps on next app.jsx commit. No action during freeze.

---

## This Week's Top 3 Priorities

**#1 — App Review reply. 9 days. This week.**
Text is written (`docs/APP_REVIEW_NOTES_SHORT.txt`). One paste. No technical work.

**#2 — VPS Redeploy. Same SSH session. Day 115.**
15 minutes. Bundle with Open #23 disk cache. Unlocks two-weekend scoring, iOS proxy, alert deletion.

**#3 — Run validate-venues.mjs on the backlog.**
~80 venues staged in reports, unvalidated. Don't wait until Christmas. Run validation now, so the post-freeze batch is a clean commit, not a mass paste under time pressure.

---

## Explicit Product Decisions

**Decision 1: Content agent gets a "staged" directive added to its prompt this session.**

The content backlog is now ~80 venues. At 5/day, it will be 120+ by Christmas. `tasks/agents/content-data.md` needs a "staged venues" block listing what's already acknowledged so it stops re-proposing Playa del Carmen and Cortina. This is a 10-minute edit to the agent prompt. It prevents a 100-venue paste bomb in December. SHIP this prompt edit today.

**Decision 2: Venue backlog validation is a this-week task, not a post-freeze task.**

Validation via `validate-venues.mjs` doesn't touch app.jsx — it has zero risk during the freeze. The venues won't be committed until after App Review clears, but waiting to validate until then adds avoidable time pressure. Validate the ~80 backlog venues this week. First post-freeze commit ships a clean, pre-validated FLL/LGK batch.

**Decision 3: Isla Mujeres goes into the validated post-freeze batch.**

Ka'anapali Beach (OGG, Maui) is already served in the catalog — check for near-dup before committing. Isla Mujeres (CUN) is not currently served and is a materially different product from Cancún/Playa del Carmen (car-free island, 15-min ferry from CUN, strong December appeal). Add it to the validated batch. Ka'anapali: validate uniqueness against existing OGG venues first.

---

## Features REJECTED This Week

- **UI overhaul branches** (redesign-front-page, improve-peakly-ui, review-ux) — REJECTED. No live users to validate against. Zero change until App Review clears.
- **Scoring system overhaul** (`claude/improve-scoring-system-XYGY6`) — REJECTED. No behavioral data yet. Frozen product ships better than a re-scored one.
- **Alert page consolidation** (condense-alert-page, simplify-alerts-page) — REJECTED. APNS not live. Don't optimize gated features.
- **Test coverage expansion** (`claude/analyze-test-coverage-WVIsT`) — REJECTED. Single-file monolith with no test harness. This is infrastructure debt that doesn't block launch.
- **Standardize venue data** (`claude/standardize-venue-data-CufiQ`) — REJECTED. Data is clean at 98/100. Schema standardization is a maintenance task for post-100K, not pre-launch.

---

## Success Criteria

**90-day projection (Feb 2027): 5K–8K users. What gets you to 8K:**
- Reply this week → live before Christmas → first organic installs during peak ski + Caribbean traffic
- VPS deployed same day → iOS two-weekend scoring works → no 1-star reviews from day one
- FLL + LGK batch validated and queued → ships in first post-freeze commit, clean
- Christmas week Reddit/HN post (Dec 23–28) → double-peak → 2K+ organic installs in 72h
- VPS disk cache (Open #23) live before Reddit spike → survives traffic without Open-Meteo throttle

**What keeps you at 5K:**
- App Review reply slips past Dec 13 → auto-close → re-queue → miss Christmas + ski season peak
- VPS undeployed on first iOS users → two-weekend scoring broken → 1-star reviews
- 80-venue backlog pasted as one Christmas-eve commit → invariant guard catches a brace error at midnight
- Content agent re-proposes Playa del Carmen for the 4th time

---

## One Product Risk Nobody Is Talking About

**The app ships into peak ski season with no mechanism to explain venue scores to first-time users.**

`<ScoringExplainer>` shipped in June. It's a one-time dismissible card explaining the Fri–Mon window and best-2-days logic. But it assumes the user reads it before they dismiss it. First-time iOS users who tap "got it" in under 2 seconds will see a list of venues scored 72, 68, 85 — with no context for what those numbers mean or why their local ski mountain is ranked below an international resort. The score is the product's main claim to trust. Without even minimal inline explanation — a single line under the score label — the first impression is "another app with made-up ratings." The fix is one line of copy under each score chip, something like "Best 2 of this Fri–Mon." Two-word change. Zero risk. This is the cheapest trust-building item on the roadmap and it's not on anyone's priority list.
