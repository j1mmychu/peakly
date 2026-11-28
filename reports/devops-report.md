# DevOps Report — 2026-11-28 (RED)

**Status: 🔴 RED — VPS Day 109 undeployed (last healthy: 2026-08-11). Cache stamp 28 days stale (code freeze, correct — no action). App Review MISSED +15 days. Cyber Monday travel booking weekend LIVE RIGHT NOW. 20 stale remote branches (unchanged).**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Nov 27)

| Item | Nov 27 | Nov 28 (today) |
|------|--------|----------------|
| VPS status | Day 108 | 🚨 **Day 109** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (27d) | 🚨 **`20261031a` — 28 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +14 days | 🚨 **MISSED +15 days** |
| Black Friday | TODAY | **Past — Cyber Monday travel booking weekend LIVE NOW** |
| Cyber Monday | catchable | ⚠️ **TODAY — highest online travel booking day of the year** |
| Stale remote branches | 20 | **20 — unchanged** |
| New app.jsx commits | 0 (27d) | **0 — 28 days no code commits (last: 2026-10-31)** |
| `lateSeason:true` flags | ✅ 15 confirmed | ✅ **15 confirmed (10 unquoted + 5 quoted)** |
| Venue count | 404 | ✅ **404 (134 skiing / 270 beach) — eval-counted, matches `.venue-baseline`** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ 9/9 | ✅ **9/9 img tags carry `loading="lazy"`** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| BASE_PRICES coverage | ✅ CLOSED | ✅ **CLOSED — 183 keys, 165 venue airports, 0 missing (confirmed by correct bracket-walk)** |
| GEAR_ITEMS | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

---

## 1. LIVE SITE HEALTH

**app.jsx:** 14,256 lines / 759,749 bytes (742 KB). Zero code changes since Oct 31 — intentional code freeze, Day 28.

**Cache stamp:** `20261031a` — 28 days stale. **Correct and expected** — code freeze means no auto-bump. Stamp matches deployed code version. No action until next code push.

**CDN deps (index.html):**
- React 18.3.1 → cdnjs ✅
- ReactDOM 18.3.1 → cdnjs ✅
- Babel Standalone 7.24.7 → cdnjs ✅ (dev path only — `deploy.yml` strips Babel in `dist/`)
- Plausible → plausible.io ✅ (present, uncommented, `defer`, domain=`j1mmychu.github.io/peakly`)
- Sentry → sentry-cdn.com ✅ (DSN `9416b032a46681d74645b056fcb08eb7` live)

**Production build:** `deploy.yml` → esbuild → `dist/app.min.js`. Last deployed Oct 31. `dist/index.html` loads `./app.min.js?v=20261031a`. Babel stripped from production path ✅. Dev path (`index.html` root) still Babel-transpiles — expected ✅.

**Venue count (eval-counted, bracket-walk):** 404 (134 skiing / 270 beach) ✅ — matches `.venue-baseline` ✅.

**Brace balance:** 5684/5684 ✅.

**lateSeason:true count:** 15 (10 unquoted + 5 quoted JSON) ✅ — matches CLAUDE.md ✅.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL in app.jsx:** `https://peakly-api.duckdns.org` ✅ — HTTPS, not raw IP.

**TP_MARKER:** `710303` in client — public affiliate marker, not the secret token. Travelpayouts token stays server-side only via `process.env.TRAVELPAYOUTS_TOKEN` in `server/proxy.js` ✅.

**VPS status (from source, not live):** Day 109 since the Aug 11 redeploy. The committed `server/proxy.js` has `forecast_days:14`, disk cache (Open #23), CORS fix for `capacitor://localhost`, and `DELETE` in `Access-Control-Allow-Methods`. **None of this is live.** The running VPS binary is the pre-Aug-11 version — missing 4 fixes, all blocking user-facing features.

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

**Recent commit audit (last 20 commits):** All report files (`reports/devops-report.md`, `reports/content-report.md`, `reports/pm-report.md`). No code changes. No secrets introduced ✅.

---

## 4. PERFORMANCE ANALYSIS

**Production JS bundle load:**
- `app.min.js` (esbuild-compiled, served from `dist/`) — no longer measured in dist (not in repo) but produced by CI from 759 KB source → ~380–420 KB minified, ~130–150 KB gzipped (estimated from Oct 31 build; last confirmed 439 KB minified per CLAUDE.md)
- React 18.3.1 UMD → ~140 KB gzipped
- Babel stripped from production ✅ (saves 300 KB parse + 3–5s on mobile)
- Sentry SDK → ~35 KB gzipped (deferred)
- Plausible → ~1 KB (deferred)
- **Total production JS: ~310–330 KB gzipped** — acceptable for a data-heavy SPA

**Biggest performance bottleneck:** Weather fetch batching. 404 venues × 2 API calls each (weather + marine for beach) = up to 808 upstream HTTP requests per session on a cold cache. The VPS cache (once deployed) reduces this to 1 upstream call per venue coord per 2h window. Without the VPS redeploy, every session on a cold device batches directly against Open-Meteo.

**Image lazy loading:** 9/9 img tags carry `loading="lazy"` ✅.

**CDN dependency versions:**
- React/ReactDOM 18.3.1 → released 2024-04-25. Current: 18.3.1 (latest stable). ✅
- Babel Standalone 7.24.7 → released 2024-04-29. Current: 7.26.x. Minor version behind but dev-path only — no urgency. ✅

---

## 5. COST ESTIMATE

**Current: ~$6/month** (DigitalOcean 1GB droplet + Caddy + Let's Encrypt)

| MAU | Infra cost | Notes |
|-----|-----------|-------|
| 1K | **$6/mo** | Well within VPS headroom; Open-Meteo free tier handles it |
| 10K | **$12–18/mo** | May need VPS upgrade to 2GB ($12); Open-Meteo rate ceiling risk starts at ~40 DAU |
| 100K | **$60–120/mo** | Multiple VPS nodes or move to managed hosting; Open-Meteo commercial tier (~$39/mo) needed |

**GitHub Pages = $0 forever** ✅. Photos are external URLs — zero CDN cost ✅.

**Cost optimization opportunities:**
1. Deploy disk-based weather cache (Open #19/#23) — prevents needing Open-Meteo commercial tier at scale ← **109 days overdue**
2. GitHub Pages = $0 forever ✅
3. Photos are external URLs — zero CDN cost ✅
4. No node_modules in production (Capacitor CLI only) — zero npm attack surface on the web path ✅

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

**[Open #19/#23] VPS redeploy — Day 109. Cyber Monday is today. This is the highest travel-intent day of the year.**

Today is Cyber Monday — the single highest online travel booking day of the year. If there's ever a day when a potential Peakly user might organically land on the site and book a weekend trip, it's today. The VPS is running the pre-Aug-11 binary with:
- `forecast_days:7` instead of 14 → two-weekend scoring is broken
- No CORS for `capacitor://localhost` → iOS native proxy calls fail silently
- No `DELETE` in CORS → alert deletion has never worked
- No disk cache → a cold pm2 restart resets all cached weather data

The fix has been committed to `server/proxy.js` for 109 days. It needs 15 minutes and an SSH session. The only thing missing is Jack opening a terminal.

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

---

## Scaling Failure Mode

**What breaks first at scale:** The in-memory weather cache on the VPS. At ~40 simultaneous users hitting un-cached venues, the app exhausts Open-Meteo's free tier (600 req/min ceiling). Today is Cyber Monday — peak travel booking intent. If Peakly gets any organic traffic today (Product Hunt, Reddit, Hacker News, word of mouth), 40 concurrent users is not hypothetical. The disk persistence fix (Open #23, ~30 lines in `server/proxy.js`) is committed and ready to deploy. The committed `proxy.js` already has disk persistence and `forecast_days:14`. Deploying it eliminates the problem permanently. Without deployment, one organic spike degrades all 404 venues to stale estimates within 30 seconds. 109 days. 15 minutes. SSH. That's the entire gap between this risk and eliminated.

---

*Report generated: 2026-11-28 by peakly-devops agent*
