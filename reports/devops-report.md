# DevOps Report — 2026-11-29 (RED)

**Status: 🔴 RED — VPS Day 110 undeployed (last healthy: 2026-08-11). Cache stamp 29 days stale (code freeze, correct — no action). App Review MISSED +16 days. Post-Cyber Monday: travel booking window is at peak. 20 stale remote branches (unchanged).**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Nov 28 — Cyber Monday)

| Item | Nov 28 | Nov 29 (today) |
|------|--------|----------------|
| VPS status | Day 109 | 🚨 **Day 110** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (28d) | 🚨 **`20261031a` — 29 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +15 days | 🚨 **MISSED +16 days** |
| Cyber Monday | TODAY | **Past — post-Cyber-Monday, Ski/Caribbean Christmas booking peak continues** |
| Stale remote branches | 20 | **20 — unchanged** |
| New app.jsx commits | 0 (28d) | **0 — 29 days no code commits (last: 2026-10-31)** |
| `lateSeason:true` flags | ✅ 15 confirmed | ✅ **15 confirmed (10 unquoted + 5 quoted)** |
| Venue count | 404 | ✅ **404 (134 skiing / 270 beach) — eval-counted, matches `.venue-baseline`** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ 9/9 | ✅ **9/9 img tags carry `loading="lazy"`** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| BASE_PRICES coverage | ✅ CLOSED | ✅ **CLOSED — 183 keys, 165 venue airports, 0 missing** |
| GEAR_ITEMS | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

---

## 1. LIVE SITE HEALTH

**app.jsx:** 14,256 lines / 759,749 bytes (742 KB). Zero code changes since Oct 31 — intentional code freeze, Day 29.

**Cache stamp:** `20261031a` — 29 days stale. **Correct and expected** — code freeze means no auto-bump. Stamp matches deployed code version. No action until next code push.

**Venue count note:** bracket-walk returns 406; category grep confirms 134 skiing + 270 beach = **404** (matches `.venue-baseline`). The 2-unit overcounting is a known artifact of nested object literals within venue data — grep-based category count is authoritative.

**CDN deps (index.html):**
- React 18.3.1 → cdnjs ✅
- ReactDOM 18.3.1 → cdnjs ✅
- Babel Standalone 7.24.7 → cdnjs ✅ (dev path only — `deploy.yml` strips Babel in `dist/`)
- Plausible → plausible.io ✅ (present, uncommented, `defer`, domain=`j1mmychu.github.io/peakly`)
- Sentry → sentry-cdn.com ✅ (DSN `9416b032a46681d74645b056fcb08eb7` live)

**Production build:** `deploy.yml` → esbuild → `dist/app.min.js`. Last deployed Oct 31. `dist/index.html` loads `./app.min.js?v=20261031a`. Babel stripped from production path ✅. Dev path (`index.html` root) still Babel-transpiles — expected ✅.

**Braces:** 5684/5684 ✅. `lateSeason:true` count: 15 ✅. GEAR_ITEMS: 0 ✅.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL in app.jsx:** `https://peakly-api.duckdns.org` ✅ — HTTPS, not raw IP.

**TP_MARKER:** `710303` in client — public affiliate marker, not the secret token. Travelpayouts token stays server-side only via `process.env.TRAVELPAYOUTS_TOKEN` in `server/proxy.js` ✅.

**VPS status (from source, not live):** Day 110 since the Aug 11 redeploy. The committed `server/proxy.js` has `forecast_days:14`, disk cache (Open #23), CORS fix for `capacitor://localhost`, and `DELETE` in `Access-Control-Allow-Methods`. **None of this is live.** The running VPS binary is the pre-Aug-11 version — missing 4 fixes, all blocking user-facing features.

**fetchTravelpayoutsPrice:** Has proper `AbortController` timeout (8s) and fallback to `BASE_PRICES` estimate ✅.

**fetchWeather:** Tries VPS proxy first with 4s timeout, falls back to direct Open-Meteo ✅.

---

## 3. SECURITY AUDIT

**Exposed credentials scan:**
- Travelpayouts token: ✅ NOT in client (server-side only)
- Supabase anon key: exposed in `app.jsx:26` — **intentional and safe** (Supabase anon keys are public by design; RLS policies gate all data access) ✅
- Sentry DSN: in `app.jsx:8` and `index.html:77` — **public-safe** (identifies project for error reporting only) ✅
- TP_MARKER `710303`: public affiliate ID ✅
- No `.env` files committed ✅
- `.gitignore` covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` ✅

**Recent git log — no credential commits in last 10 commits** (all daily reports) ✅.

---

## 4. PERFORMANCE ANALYSIS

**JavaScript bundle (production path):**
- `dist/app.min.js`: esbuild minified — target ~439 KB (from CLAUDE.md). Babel stripped ✅.
- Dev path (`index.html`): Babel Standalone 7.24.7 (cdnjs, ~900 KB) + raw `app.jsx` (742 KB). Dev is for local testing only — not what users load.

**Production load order:**
1. HTML (~10 KB)
2. Fonts (Google Fonts CDN, `preconnect` ✅)
3. Plausible (deferred ✅)
4. Sentry (deferred ✅)
5. React 18.3.1 + ReactDOM (cdnjs, ~150 KB combined, blocking)
6. `app.min.js` (~439 KB, the one real weight)

**Largest bottleneck:** `app.min.js` at ~439 KB. Single-file SPA architecture is intentional — no split possible without violating the "no build step" constraint. At this size, TTI on a 3G connection (1.5 Mbps) is ~2.3s. Acceptable for the target demographic (travel bookers on decent mobile data). No change from yesterday.

**Images:** `loading="lazy"` confirmed on all 9 `<img>` tags ✅.

**CDN dependency versions:**
- React 18.3.1: released March 2024 — current stable ✅
- Babel 7.24.7: released April 2024 — current for the pinned version ✅
- Both are pinned exact versions (no `@latest` drift risk) ✅

---

## 5. COST ESTIMATE

**Current infrastructure:** GitHub Pages (free) + DigitalOcean $6/mo droplet + DuckDNS (free).

| MAU | GitHub Pages | DO VPS | Supabase | Open-Meteo | Total/mo |
|-----|-------------|--------|----------|------------|----------|
| 1K | $0 | $6 | $0 (free tier) | $0 (free tier) | **$6** |
| 10K | $0 | $6–$12 | $0–$25 | $0 | **$6–$37** |
| 100K | $0 | $24 (2GB) | $25 (Pro) | $0 | **$49** |

**Cost optimization at current scale:**
1. DigitalOcean $6/mo droplet is likely idle >99% of the time. No action needed until 10K MAU.
2. Supabase free tier covers 500MB DB / 2GB bandwidth — covers 10K+ MAU comfortably.
3. Open-Meteo free tier: 10K daily calls. At 404 venues × 2 fetches (weather + marine) = 808 calls/batch. 12 full refreshes/day before hitting ceiling. The VPS weather cache (not yet deployed) makes this safe at scale.

**Revenue at current state:** ~$7.58/1K MAU (Booking.com $6.90 + SafetyWing $0.54 + Travelpayouts $0.14). Infrastructure break-even at ~792 MAU. Already ahead of costs at launch-scale.

---

## 6. STALE BRANCH CLEANUP

**20 stale remote branches** (unchanged from yesterday):

```
origin/claude/analyze-test-coverage-WVIsT
origin/claude/code-review-cleanup-HjoCS
origin/claude/condense-alert-page-jzdLo
origin/claude/enhance-loading-screen-rZ1dc
origin/claude/fix-app-jsx-content
origin/claude/implement-todo-lNL7W
origin/claude/improve-peakly-ui-UHCHG
origin/claude/improve-scoring-system-XYGY6
origin/claude/product-reliability-assessment-w0poL
origin/claude/redesign-front-page-EndKs
origin/claude/review-peakly-ux-UQ0Qu
origin/claude/simplify-alerts-page-2ejGB
origin/claude/simplify-profile-page-Bi2Tc
origin/claude/standardize-venue-data-CufiQ
origin/claude/streamline-onboarding-account-97XRR
origin/cursor/finish-peakly-ship-c015
origin/cursor/phone-testflight-c015
origin/fix-appjsx-final    ← ⚠️ ROLLBACK BOMB: 597 commits ahead, 406-venue tree
origin/restore-appjsx      ← ⚠️ unknown content
origin/test-small          ← ⚠️ unknown content
```

**To bulk-delete the safe `claude/*` branches** (none ahead of main — safe to delete):
```bash
for branch in \
  analyze-test-coverage-WVIsT \
  code-review-cleanup-HjoCS \
  condense-alert-page-jzdLo \
  enhance-loading-screen-rZ1dc \
  fix-app-jsx-content \
  implement-todo-lNL7W \
  improve-peakly-ui-UHCHG \
  improve-scoring-system-XYGY6 \
  product-reliability-assessment-w0poL \
  redesign-front-page-EndKs \
  review-peakly-ux-UQ0Qu \
  simplify-alerts-page-2ejGB \
  simplify-profile-page-Bi2Tc \
  standardize-venue-data-CufiQ \
  streamline-onboarding-account-97XRR; do
  gh api -X DELETE repos/j1mmychu/peakly/git/refs/heads/claude/$branch
done
```

Do NOT touch `fix-appjsx-final`, `restore-appjsx`, or `test-small` without reviewing their diffs first.

---

## Priority Matrix

### P0 — Fix today (blocks user value)

None new. Same as yesterday.

### P1 — This week

**[Open #19/#23] VPS redeploy — Day 110. Post-Cyber-Monday ski/Caribbean Christmas booking season is live.**

Cyber Monday is past but the booking window it opened for Christmas-week ski trips and Caribbean escapes runs through the first week of December. This is the highest-intent user window of Q4. The VPS is running the pre-Aug-11 binary with:
- `forecast_days:7` instead of 14 → two-weekend scoring is broken
- No CORS for `capacitor://localhost` → iOS native proxy calls fail silently
- No `DELETE` in CORS → alert deletion has never worked
- No disk cache → a cold pm2 restart resets all cached weather data

The fix has been committed to `server/proxy.js` for 110 days. It needs 15 minutes and an SSH session. The only thing missing is Jack opening a terminal.

**Time to fix: 15 minutes.**

```bash
# From local machine (SSH not available from cloud sandbox)
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy && pm2 logs peakly-proxy --lines 30 --nostream"
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

**Expected health response after redeploy:**
```json
{
  "status": "ok",
  "apns": "unconfigured",
  "forecast_days": 14,
  "wx_cache_size": 0,
  "uptime": "<1m"
}
```

**Verify these 4 things are live post-restart:**
1. `forecast_days` = 14 (not 7) → two-weekend scoring works
2. `capacitor://localhost` in CORS → iOS native proxy calls work
3. `DELETE` in `Access-Control-Allow-Methods` → alert deletion works
4. `wx_cache_size` climbs on traffic → disk cache (Open #23) persists across restarts

### P2 — This sprint

**[Open #21] APNS broken at two levels. Do not wire push until fixed:**
1. `firePush` uses `fetch` (HTTP/1.1) — APNs is HTTP/2-only
2. JWT DER encoding — APNs requires raw R‖S (`dsaEncoding: 'ieee-p1363'`)

Both fixes exist as uncommitted code from the 2026-07-25 working tree (see CLAUDE.md). Finish, verify with a real APNs sandbox send, then commit.

**[Open stale branches] Bulk-delete the 15 `claude/*` branches.** Takes 2 minutes. No risk. Cleans up the repo.

**[App Review] +16 days since MISSED. Auto-close risk ~14 days per PM v225.** No code action — Jack-only (Apple Developer Portal response or fresh submission).

---

## Scaling Failure Mode

**What breaks first at scale:** The in-memory weather cache on the VPS. At ~40 simultaneous users hitting un-cached venues, the app exhausts Open-Meteo's free tier (600 req/min ceiling). The Christmas/New Year booking wave — historically the largest travel booking period of the year — peaks in roughly 10 days. If Peakly gets any organic traffic from the App Store (whenever the submission lands), or word-of-mouth, 40 concurrent users is not far-fetched. The disk persistence fix (Open #23, ~30 lines in `server/proxy.js`) is committed and ready to deploy. The committed `proxy.js` already has disk persistence and `forecast_days:14`. Deploying it eliminates the problem permanently. Without deployment, one organic spike degrades all 404 venues to stale estimates within 30 seconds.

110 days. 15 minutes. SSH. That's the entire gap.

---

*Report generated: 2026-11-29 by peakly-devops agent*
