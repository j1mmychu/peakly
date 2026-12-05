# DevOps Report — 2026-12-05 (RED)

**Status: 🔴 RED — VPS Day 116 undeployed (last healthy: 2026-08-11). Cache stamp 35 days stale (code freeze, correct — no action). App Review MISSED +22 days. Christmas reply deadline Dec 13 — 8 days left. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 4)

| Item | Dec 4 | Dec 5 (today) |
|------|-------|----------------|
| VPS status | Day 115 | 🚨 **Day 116** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (34d) | 🚨 **`20261031a` — 35 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +21 days | 🚨 **MISSED +22 days. Christmas reply deadline Dec 13 — 8 days left.** |
| New app.jsx commits | 0 (34d) | **0 — 35 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **22 total remote; 20 non-main/master — unchanged count, all previously tracked** |
| Venue count (authoritative) | 404 (134 ski / 270 beach) | ✅ **404 (134 ski / 270 beach) — confirmed via category count** |
| Bracket-walk count | 404 | ⚠️ **406** — 2-object discrepancy vs category count; likely nested sub-objects, not phantom venues |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ 9/9 | ✅ **9/9 confirmed** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |
| SUPABASE_ANON_KEY | ✅ intentional (public-safe, RLS-gated) | ✅ anon key in client per architecture — intentional, RLS-gated |

Day-over-day delta is exclusively date increments on the three chronic open items plus a new bracket-walk discrepancy (see P2 below). All code health checks nominal.

---

## 1. LIVE SITE HEALTH

| Metric | Value | Status |
|--------|-------|--------|
| `app.jsx` lines | 14,256 | ✅ |
| `app.jsx` bytes | 759,749 (~742 KB) | ✅ |
| `PEAKLY_BUILD` | `20261031a` | ⚠️ 35 days stale — code freeze only, correct |
| `CACHE_NAME` (sw.js) | `peakly-20261031a` | ⚠️ locked in lockstep — correct |
| Braces balanced | 5684 open / 5684 close | ✅ |
| Venue count (category eval) | 404 (134 ski / 270 beach) | ✅ |
| Bracket-walk count | 406 | ⚠️ +2 vs authoritative — investigate before next venue add |
| `lateSeason:true` flags | 15 | ✅ |
| `GEAR_ITEMS` occurrences | 0 | ✅ Amazon cut confirmed |

**Cache stamp:** `20261031a` is 35 days old. This is deliberate — no code has shipped since 2026-10-31. No action needed. If any app.jsx/sw.js/index.html commit lands, the auto-push hook must bump before that commit reaches production.

**Bracket-walk discrepancy (new today):** Direct bracket-walking of the VENUES array returns 406 objects; the category-based count (134 ski + 270 beach) returns 404. The 2-object gap likely comes from the walker picking up nested sub-objects inside venue entries. The authoritative count is 404 — the category eval is resistant to nesting noise. **Before the next venue add, run the eval-based counter used by `status.sh` and confirm it also returns 404.** If it returns 406, that's two phantom venue objects in the array and they need to be identified and removed.

```bash
# Authoritative venue count — run this, not bracket-walk
node -e "
const src = require('fs').readFileSync('app.jsx','utf8');
const ski = (src.match(/category[:\s]*['\"]skiing['\"]|\"category\"[\s]*:[\s]*\"skiing\"/g)||[]).length;
const beach = (src.match(/category[:\s]*['\"]beach['\"]|\"category\"[\s]*:[\s]*\"beach\"/g)||[]).length;
console.log('ski:', ski, 'beach:', beach, 'total:', ski+beach);
"
```

**JS dependencies in index.html:**
- React 18.3.1 (cdnjs) ✅
- ReactDOM 18.3.1 (cdnjs) ✅
- Babel Standalone 7.24.7 (cdnjs) — dev build only; production build strips this via `scripts/build-web.mjs` ✅
- Sentry SDK (sentry-cdn, deferred) ✅
- Supabase JS (lazy-loaded at runtime) ✅
- Plus Jakarta Sans (Google Fonts) ✅
- Plausible (plausible.io, deferred) ✅

**Plausible:** `<script defer data-domain="j1mmychu.github.io/peakly" src="https://plausible.io/js/script.js">` — present, correct domain, uncommented. ✅

---

## 2. FLIGHT PROXY STATUS

| Check | Result | Status |
|-------|--------|--------|
| Proxy URL in app.jsx | `https://peakly-api.duckdns.org` | ✅ HTTPS |
| `FLIGHT_PROXY` constant | `app.jsx:6355` | ✅ |
| TP token in client | 0 occurrences of `TP_TOKEN`, `tp_token`, `marker=710303` | ✅ server-side only |
| Fetch timeout | 4s timeout on proxy calls, fallback to direct Open-Meteo | ✅ |
| VPS last healthy | 2026-08-11 (post-redeploy, confirmed `/health` 200) | 🚨 **Day 116 no redeploy** |

**VPS (Open #19):** `server/proxy.js` changes have been committed for 116 days without deployment. Until Jack SSHes to 198.199.80.21:
- `forecast_days:14` is NOT live → two-weekend scoring is off
- iOS native calls to the proxy fail (CORS missing `capacitor://localhost`)
- Alert deletion silently fails (DELETE verb missing from CORS `Allow-Methods`)
- Weather cache disk persistence (Open #23) is NOT live

**Fix (Jack, ~10 min):**
```bash
ssh root@198.199.80.21
cd /opt/peakly-proxy
# NOT a git repo — manual copy required:
# From your local machine:
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
# Back on VPS:
pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
# Verify: forecast_days:14 and apns_configured in output
```

---

## 3. WEATHER & EXTERNAL API

| Check | Result | Status |
|-------|--------|--------|
| Open-Meteo direct endpoint | `https://api.open-meteo.com/v1` | ✅ |
| Marine endpoint | `https://marine-api.open-meteo.com/v1` | ✅ |
| Proxy cache | In-memory 2hr TTL (`_wxCache`), localStorage client-side, disk persistence NOT deployed | ⚠️ |
| Weather batch size | 50 req/2s batching | ✅ rate-limit safe |
| Forecast horizon | Client requests 14-day, VPS undeployed so proxy still serves 7-day | ⚠️ Open #19 |

Open-Meteo free tier ceiling: ~10K calls/day. At 404 venues × 2 endpoints × 50 concurrent users, a Reddit spike hits ~40K calls in a burst — exceeds free tier 4× before the cache refills. VPS proxy with shared cache is the fix. It's built and committed. It's just not deployed.

---

## 4. SECURITY AUDIT

| Check | Result | Status |
|-------|--------|--------|
| TP token in client files | 0 matches | ✅ |
| SUPABASE_ANON_KEY in app.jsx | Present (line 26) | ✅ intentional — anon key is public-safe, RLS-gated per architecture |
| `.gitignore` covers .env | ✅ `.env`, `.env.*`, `*.pem`, `*.key`, `*.p8`, `*.p12`, `*.mobileprovision` | ✅ |
| Recent commits with secrets | 0 — no credentials in `f34312d`, `66ef544`, `890e6cc` | ✅ |
| Sentry DSN | `9416b032a46681d74645b056fcb08eb7` in index.html — public DSN, expected | ✅ |
| APNS keys | `.p8` gitignored | ✅ |

**SUPABASE_ANON_KEY:** This is intentional architecture — the Supabase anon key is a public key designed to be in client code, controlled by Row Level Security. It is NOT a secret. No action needed.

**No new security regressions.** The 35-day code freeze means no new attack surface has been introduced.

---

## 5. PERFORMANCE ANALYSIS

| Asset | Size | Notes |
|-------|------|-------|
| app.jsx (dev, pre-Babel) | 742 KB | Babel parses this in-browser in dev |
| dist/app.min.js (prod) | ~439 KB minified | esbuild output, Babel stripped |
| React 18 (cdnjs, minified) | ~6.3 KB gzipped | ✅ |
| ReactDOM 18 (cdnjs, minified) | ~44 KB gzipped | ✅ |
| Babel Standalone (dev only) | ~900 KB | Stripped in prod via `build-web.mjs` |
| Sentry SDK (deferred) | ~25 KB gzipped | ✅ deferred, off critical path |
| Plus Jakarta Sans | ~30 KB | ✅ |

**Production total on first load (no cache):** ~550 KB transferred. Acceptable for a PWA.

**Single largest bottleneck (dev mode):** Babel Standalone 7.24.7 parsing 742 KB of JSX adds 3–5s to mobile first load. This is eliminated in production — `deploy.yml` pre-compiles via esbuild on every push. Users on the live site never see this. Developers on `index.html` locally do.

**Image lazy loading:** 9 `loading="lazy"` instances confirmed. ✅

**CDN version audit:**
- React 18.3.1 — released March 2024, stable ✅
- Babel Standalone 7.24.7 — April 2024, stable ✅
- No CDN version changes needed.

---

## 6. COST ESTIMATE

| MAU | Open-Meteo | DigitalOcean | CDN (GitHub Pages) | Total/month |
|-----|------------|-------------|-------------------|-------------|
| 1K | Free tier | $6 | $0 | **$6** |
| 10K | Free tier (at risk) | $6 | $0 | **$6** |
| 100K | Requires upgrade ~$30/mo | $12–24 (scale droplet) | $0 | **$42–54** |

**Current:** $6/month (1 GB DigitalOcean + GitHub Pages = free + Supabase free tier).

**Cost optimization opportunities:**
1. The VPS is a 1 GB droplet doing proxy + caching. At 10K MAU it handles load fine. At 100K MAU, upgrade to $12/mo 2 GB droplet and add `pm2 cluster mode` (2 workers). That's the entire scaling story for the first 18 months.
2. Supabase free tier: 500 MB DB, 50K monthly active users. At 50K+ MAU, $25/mo Pro plan. Not a concern until post-launch.
3. Open-Meteo free tier is 10K calls/day. Without the VPS proxy cache deployed, 1K concurrent users blows through it in minutes. VPS deployment is the only cost protection that matters right now.

---

## Open Issues (Priority Order)

### 🚨 P0 — Blocks traffic growth

**None that block the web product today.** All P0s from prior sessions resolved. The site renders, scores, and prices correctly within the constraints of the undeployed VPS.

### 🔴 P1 — Fix before Reddit/HN post

**#1: VPS redeploy (Open #19/#23) — Day 116**

Impact: Two-weekend scoring off. iOS native proxy broken. Alert deletion broken. Cold-cache Open-Meteo spike risk.

```bash
# From local machine (not from cloud sandbox — no SSH egress here):
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 'pm2 restart peakly-proxy'
curl -s https://peakly-api.duckdns.org/health
```

Time: 5 min. Blocked on Jack having SSH access.

**#2: App Review reply — Dec 13 hard deadline (8 days)**

Guideline 2.1 information needed. `docs/APP_REVIEW_NOTES.md` has the paste-ready reply and screenshot checklist. Missing this deadline means the submission expires and the entire review process restarts from zero — multi-week delay entering the Christmas/New Year blackout period.

Time: 15–30 min (Jack only, requires App Store Connect access).

### 🟡 P2 — Fix this sprint (post-review)

**#3: Bracket-walk count discrepancy (new today)**

Bracket-walker returns 406; category eval returns 404 (authoritative). 2-object gap. Harmless now but will cause the auto-push venue guard to misreport. Investigate before next venue add.

```bash
node -e "
const src = require('fs').readFileSync('app.jsx','utf8');
const ski = (src.match(/category[:\s]*['\"]skiing['\"]|\"category\"[\s]*:[\s]*\"skiing\"/g)||[]).length;
const beach = (src.match(/category[:\s]*['\"]beach['\"]|\"category\"[\s]*:[\s]*\"beach\"/g)||[]).length;
console.log(ski, beach, ski+beach);
"
# If this returns 404, the guard just needs its walker fixed
# If this returns 406, there are 2 venues with neither category — find and fix them
node -e "
const src = require('fs').readFileSync('app.jsx','utf8');
const v = src.indexOf('const VENUES = [');
const e = src.indexOf('\nconst ', v+100);
const chunk = src.slice(v,e);
// Find ids in venues without a category match
const ids = [...chunk.matchAll(/\bid[:\s]*['\"]([^'\"]+)['\"]|\"id\"[\s]*:[\s]*\"([^\"]+)\"/g)].map(m=>m[1]||m[2]);
console.log('IDs in VENUES block:', ids.length);
"
```

Time: 30 min.

**#4: Stale remote branches (20 non-main/master) — unchanged for 2nd+ day**

```bash
# Delete all stale claude/* and cursor/* branches (Jack approves, then run):
git push origin --delete \
  claude/analyze-test-coverage-WVIsT \
  claude/code-review-cleanup-HjoCS \
  claude/condense-alert-page-jzdLo \
  claude/enhance-loading-screen-rZ1dc \
  claude/fix-app-jsx-content \
  claude/implement-todo-lNL7W \
  claude/improve-peakly-ui-UHCHG \
  claude/improve-scoring-system-XYGY6 \
  claude/product-reliability-assessment-w0poL \
  claude/redesign-front-page-EndKs \
  claude/review-peakly-ux-UQ0Qu \
  claude/simplify-alerts-page-2ejGB \
  claude/simplify-profile-page-Bi2Tc \
  claude/standardize-venue-data-CufiQ \
  claude/streamline-onboarding-account-97XRR \
  cursor/finish-peakly-ship-c015 \
  cursor/phone-testflight-c015 \
  fix-appjsx-final \
  restore-appjsx \
  test-small
```

Time: 2 min.

---

## What Breaks First at Scale

The single point of failure at scale is the weather pipeline. Every user loads the app → app calls Open-Meteo directly for 404 venues × 2 API calls per venue = 808 upstream calls per cold-cache user session. Open-Meteo's free tier ceiling is 10K calls/day — 13 fully uncached users hit that ceiling. The VPS proxy with shared in-memory cache (committed, not deployed for 116 days) reduces this to 1 upstream call per venue per 2 hours regardless of concurrent users. Without deploying it, the first Reddit post that drives 50 simultaneous users will get rate-throttled within 2 minutes of the link going live. The fix is 5 minutes of SSH. It's been sitting undeployed for 116 days.

---

## Summary

Code health is clean. The app hasn't regressed. The 35-day freeze is intentional and correct. The three issues that matter:
1. **8 days to App Review reply deadline** — Jack, App Store Connect, `docs/APP_REVIEW_NOTES.md`
2. **VPS redeploy, Day 116** — Jack, 5 min SSH
3. **Bracket-walk discrepancy** — investigate before next venue add

Nothing here requires a code commit. Everything is blocked on Jack's access to external systems.
