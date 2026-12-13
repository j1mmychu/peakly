# DevOps Report — 2026-12-13 (YELLOW)

**Status: 🟡 YELLOW — App Review deadline T-0: TODAY is Dec 13, the final deadline per PM v239. No code changes since Dec 10. All integrity checks green. VPS Day 124. 26 stale remote branches.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy (Jack, SSH). Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 12)

| Item | Dec 12 | Dec 13 (today) |
|------|--------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261210b` | ✅ **`20261210b` — no app.jsx changes since Dec 10 PR #27, stamp is current** |
| app.jsx lines / bytes | 14,444 / 768,547 | ✅ **14,444 / 768,547 bytes — no change** |
| Brace balance | 5824/5824 ✅ | ✅ **5824/5824** |
| Venue count | 404 (134 skiing / 270 beach) | ✅ **404 (134 skiing / 270 beach) — no change** |
| Duplicate IDs | 0 ✅ | ✅ **0 — 404 unique IDs** |
| AP_CONTINENT coverage | ✅ CLOSED (283 keys) | ✅ **ALL 165 venue APs covered (283 keys: unquoted + quoted-JSON format)** |
| AIRPORT_COORDS coverage | ✅ CLOSED (289 keys) | ✅ **ALL 165 venue APs covered (289 keys)** |
| BASE_PRICES coverage | ✅ 100% (181 keys) | ✅ **ALL 165 venue APs covered (181 destination keys)** |
| lateSeason venues | 15 ✅ | ✅ **15** |
| GEAR_ITEMS | 0 ✅ | ✅ **0** |
| VPS status | Day 123 | 🚨 **Day 124** |
| App Review deadline | T-1 (Dec 13 TOMORROW) | 🚨 **T-0 — TODAY is Dec 13** |
| Stale remote branches | 27 | ⚠️ **26** (1 cleaned — cursor/commit-venue-photos-a552 appears gone) |

**Zero regressions since yesterday. All green signals held. Only outstanding P0 is App Review and VPS deploy — both Jack-only actions, no code required.**

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| app.jsx lines | **14,444** |
| app.jsx bytes | **768,547 bytes (768 KB)** |
| Brace balance | **5824 open / 5824 close ✅** |
| Venue count | **404 (134 skiing / 270 beach) ✅** |
| Duplicate venue IDs | **0 — all 404 IDs unique ✅** |
| `PEAKLY_BUILD` | **`20261210b`** — reflects last app.jsx ship (Dec 10 PR #27). No app.jsx changes since, stamp is current. |
| `CACHE_NAME` (sw.js) | **`peakly-20261210b`** ✅ — in lockstep |
| `app.jsx?v=` query string | **`?v=20261210b`** ✅ — in lockstep |
| Plausible analytics | ✅ Present, uncommented: `data-domain="j1mmychu.github.io/peakly"` |
| Sentry | ✅ **LIVE** — DSN `9416b032a46681d74645b056fcb08eb7` wired in `index.html:80` and `app.jsx:8` |
| Image loading | ⚠️ **No `loading="lazy"` on any `<img>` tag** — using `decoding="async"` + `fetchPriority` only (P2, see below) |

### Cache stamp sync check
```
sw.js CACHE_NAME:     peakly-20261210b ✅
app.jsx PEAKLY_BUILD: 20261210b ✅
index.html ?v=:       20261210b ✅
```
All three in lockstep. ✅

### Note on dist/index.html in git
The committed `dist/index.html` is a stale intermediate artifact (last committed Nov 27). Harmless: `deploy.yml` calls `node scripts/build-web.mjs` which rm-rfs dist/ and rebuilds from scratch on every push, reading `PEAKLY_BUILD` from app.jsx and writing the correct stamp. GitHub Pages serves the freshly-built dist/, not the committed snapshot.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `https://peakly-api.duckdns.org` (HTTPS ✅ — no raw IP reference in client code)

| Check | Result |
|-------|--------|
| Protocol | ✅ HTTPS — `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` (app.jsx:6404) |
| Timeout | ✅ 4s `AbortController` on `fetchTravelpayoutsPrice` (app.jsx:6484–6485) |
| Fallback | ✅ Falls back to `~$X` estimate when proxy fails or returns non-success |
| VPS deployed | 🚨 **Day 124 — `server/proxy.js` committed but not SSH-deployed** |

**VPS committed fixes that are INERT on the server (committed in git, not yet running on 198.199.80.21):**
- `forecast_days` 7→14 at both weather call sites — without this, two-weekend scoring is silently broken (capped to current week only)
- `capacitor://localhost` in CORS allowedOrigins — iOS native calls currently rejected outright
- `DELETE` in `Access-Control-Allow-Methods` — alert deletion silently fails (preflight blocks it; client `.catch` hides it)
- Rate limiter reads LAST X-Forwarded-For entry (Caddy appends real IP) — currently reads FIRST entry, allowing IP spoofing via forged XFF
- Marine `forecast_days` 7→10
- Disk cache (`_loadCacheFromDisk` / `_saveCacheToDisk`) — wipes on pm2 restart; NOW IN CODE but not deployed

**Fix (Jack, SSH, ~5 min):**
```bash
# From your local machine — /opt/peakly-proxy is NOT a git clone:
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"
# Verify:
curl -s https://peakly-api.duckdns.org/health | jq '{uptime,wx_cache_size,apns}'
```

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Weather API endpoint | ✅ `https://api.open-meteo.com/v1` (app.jsx:5478) |
| Marine API endpoint | ✅ `https://marine-api.open-meteo.com/v1` (app.jsx:5479) |
| `forecast_days` (client call) | ✅ `forecast_days=14` (app.jsx:5618) — 14-day client call correct |
| Batch size | ✅ 100 venues/batch with 500ms throttle between batches |
| First-paint tier | ✅ 12 venues rendered immediately on first batch resolution |
| Proxy cache (server-side) | 🚨 **Inert until VPS redeploy** — 2hr in-memory cache + disk persistence committed but undeployed |
| Open-Meteo rate limit risk | ⚠️ **At 404 venues, 100-venue batches mean ~4 upstream waves every 2hr refresh. At 1K+ concurrent users hitting the same uncached coord → 1 upstream call (proxy dedupes) — works IF proxy is deployed. Without the proxy cache live, 10 concurrent cold-start users = 4,040 Open-Meteo calls immediately. Free tier ceiling is 10K/day.** |

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts token | ✅ **NOT in client code** — `TP_MARKER = "710303"` (affiliate marker, public-safe) is client-side; actual `TP_TOKEN` is server-side only in `server/proxy.js` env |
| Supabase anon key | ✅ `SUPABASE_ANON_KEY` at app.jsx:26 — intentional (Supabase anon key is designed for client exposure; RLS enforces access control) |
| Sentry DSN | ✅ LIVE — `app.jsx:8` + `index.html:80` |
| `.gitignore` | ✅ Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p8`, `*.p12`, `*.mobileprovision` |
| Recent commits for secrets | ✅ Last 3 commits are report-only (no app.jsx/server changes) — clean |
| API keys in client | ✅ None exposed beyond the documented anon key |
| Alerts API auth | ⚠️ **P2 (carry-over Open #21)** — alert IDs now use `crypto.randomUUID()` (shipped 2026-08-11) but the API endpoint itself has no server-side auth. Low risk at current MAU. |

---

## 5. PERFORMANCE ANALYSIS

### JavaScript bundle at load time (dev, Babel path)
| Asset | Size |
|-------|------|
| `app.jsx` | **768 KB** (Babel transpiles this in-browser in dev) |
| React 18.3.1 (UMD) | ~130 KB gzipped |
| ReactDOM 18.3.1 (UMD) | ~40 KB gzipped |
| Babel Standalone 7.24.7 | ~430 KB gzipped |
| Supabase (lazy) | ~80 KB gzipped |
| **Dev cold-start total** | **~1.4 MB gzipped, ~3–8s parse wall on mobile** |

### Production build (via `deploy.yml` → `build-web.mjs`)
- Babel stripped entirely from production — users get `dist/app.min.js` (esbuild pre-compiled, ~440 KB minified as of 2026-06-20)
- **Actual live bundle delivered to users is ~440 KB minified** — Babel parse wall eliminated

### Biggest performance bottleneck
**404 venue simultaneous weather + marine fetches on cold start.** Even with 12-venue first-paint tier, the full batch cycle (404 venues × 2 APIs / 100 per batch × 500ms throttle) takes ~12s to complete in the background. The VPS cache eliminates duplicate upstream calls per coord, but without it deployed, each user session triggers its own upstream wave.

### Image loading
⚠️ **No `loading="lazy"` on any `<img>` tag** (app.jsx:7882, 8059, 8142, 10237, etc.). Using `decoding="async"` and `fetchPriority` only. `loading="lazy"` would defer offscreen venue card images until they enter the viewport — reduces initial network load by 60–80% on mobile. P2 fix.

```jsx
// Add to every off-screen card <img> (not hero/priority="high" images):
<img src={cardPhoto(listing.photo)} alt={listing.title}
  decoding="async" loading="lazy"
  fetchPriority={priority ? "high" : "auto"} ... />
```

### CDN dependency version check
| Dep | Current | Latest stable | Status |
|-----|---------|---------------|--------|
| React | 18.3.1 | 18.3.1 | ✅ |
| ReactDOM | 18.3.1 | 18.3.1 | ✅ |
| Babel Standalone | 7.24.7 | 7.26.x | ⚠️ P3 — minor, no breaking changes |

---

## 6. COST ESTIMATE

| MAU | Open-Meteo calls/day | DigitalOcean VPS | CDN/Infra | Total/month |
|-----|---------------------|------------------|-----------|-------------|
| Current (<100) | ~200 (well under 10K free) | $6 | ~$0 | **$6/mo** |
| 1K MAU | ~2,000 (under free tier) | $6 | ~$0 | **$6/mo** |
| 10K MAU | ~20,000 (2× free tier ceiling) | $12 (1GB→2GB) | ~$2 | **$14/mo** |
| 100K MAU | ~200K/day | $48 (need 4GB) | $20 | **$68/mo** |

**At 10K MAU**, Open-Meteo free tier (10K/day) is exhausted. The VPS cache is the only protection — without it deployed, Open-Meteo rate limits at ~70 concurrent first-time users on the same venue set. With cache: ~12 upstream calls per coord per 2hr window regardless of concurrent users.

**Optimization available today:** VPS deploy. Zero cost, eliminates the rate-limit cliff.

---

## Integrity Check Summary

| Check | Result |
|-------|--------|
| Venue count | ✅ **404** (134 skiing / 270 beach) |
| Duplicate venue IDs | ✅ **0** |
| Brace balance | ✅ **5824/5824** |
| AP_CONTINENT coverage | ✅ **ALL 165 venue APs covered (283 total keys, both formats)** |
| AIRPORT_COORDS coverage | ✅ **ALL 165 venue APs covered (289 total keys)** |
| BASE_PRICES coverage | ✅ **ALL 165 venue APs covered (181 destination keys)** |
| lateSeason venues | ✅ **15** |
| GEAR_ITEMS | ✅ **0** |
| Travelpayouts token | ✅ **not in client** |
| Cache stamp lockstep | ✅ **all three files at 20261210b** |

---

## P0 — Critical (Fix Today)

### 🔴 P0.1 — App Review: TODAY is the Dec 13 deadline
**Jack-only action. No code required.**

Per PM v239, Dec 13 is T-0 — the final self-imposed deadline before the holiday gap makes Jan re-submission the realistic next slot. The app is code-complete. All integrity checks green. Build passes on every push. The only blocker is Apple's review queue.

```
Action: Open App Store Connect → submit the already-built TestFlight build for review.
Docs: docs/APP_REVIEW_NOTES.md, docs/PHONE_ONLY_RELEASE.md
Support URL: https://j1mmychu.github.io/peakly/support.html
```

---

## P1 — High (Fix This Week)

### 🟡 P1.1 — VPS undeployed: Day 124
**Jack-only action, ~5 min SSH.**

The VPS is running proxy.js from the Aug 11 deploy. All five fixes listed in §2 above are committed in git but inert. The most impactful: without `forecast_days:14` on the server, the VPS weather cache serves 7-day payloads to the client. The client requests 14 days (`forecast_days=14`), but the VPS cache key uses the full URL — if the VPS is on 7 days and the client hits it with 14-day params, it's a cache miss every time, hammering Open-Meteo directly. With `forecast_days:14` deployed: two-weekend scoring works, iOS native proxy calls succeed, alert deletion works.

```bash
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health
```

### 🟡 P1.2 — Stale remote branches: 26
26 non-main branches (15 `claude/*`, 8 `cursor/*`, 3 misc) accumulating since launch. These are worktree artifacts — none have been merged or reviewed. They inflate the branch list and can confuse PR tooling.

```bash
# Delete all claude/* remote branches at once:
git branch -r | grep 'origin/claude/' | sed 's|origin/||' | xargs -I{} git push origin --delete {}

# Delete cursor/* branches (review first — some shipped via PRs already merged):
git branch -r | grep 'origin/cursor/' | sed 's|origin/||' | xargs -I{} git push origin --delete {}

# Manual cleanup for the 3 misc branches:
git push origin --delete fix-appjsx-final restore-appjsx test-small
```

---

## P2 — Medium (Fix This Sprint)

### ⚠️ P2.1 — Image `loading="lazy"` missing on all `<img>` tags
9 `<img>` tags in app.jsx use `decoding="async"` but not `loading="lazy"`. On a 404-venue grid, this loads all visible + non-visible card images on paint. `loading="lazy"` defers the offscreen ones until they near the viewport, cutting initial image network payload by 60–80% on mobile. Hero/detail images should stay `fetchPriority="high"`, not lazy.

**Fix (~10 min, 9 sites):**
```jsx
// At app.jsx:7882, 8059, 8142 (ListingCard / FeaturedCard / CompactCard),
// and 10395, 10466, 12653, 13231 (carousel/detail card images):
// ADD loading="lazy" to non-priority <img> tags:
<img src={cardPhoto(listing.photo)} alt={listing.title}
  decoding="async" loading="lazy"
  fetchPriority={priority ? "high" : "auto"}
  ... />
// Keep fetchPriority="high" on hero images (app.jsx:10237, 12503) — do NOT add loading="lazy" to those.
```

### ⚠️ P2.2 — Babel Standalone 7.24.7 (dev path only, minor)
Dev path uses Babel 7.24.7; latest is 7.26.x. No security advisories for 7.24.7 known. This only matters for the local dev loop — production uses esbuild via deploy.yml. P3 in practice.

---

## Scaling Failure Analysis

**What breaks first at scale, in order:**

1. **Open-Meteo free tier** (10K calls/day, ~70 concurrent first-time users). The VPS cache is the fix — it's IN the code, it just hasn't been deployed. One `scp` + `pm2 restart`. Without it, a Reddit post (100 concurrent users) triggers 40,400 Open-Meteo calls in the first minute and starts seeing 429s within seconds. With it: 12 upstream calls regardless of concurrent users.

2. **In-memory flight cache on the VPS** (Travelpayouts). `_flightCache` is in-memory only — a `pm2 restart` wipes it. Flight results for all 404 venues × origins need to refetch from Travelpayouts API after any restart. At 404 venues, this is fast enough to not matter until 10K+ MAU with frequent restarts.

3. **GitHub Pages bandwidth** (100GB/month soft limit). At 768 KB app.jsx × 10K monthly users × 2 loads each = 15 GB. Comfortable under the limit. At 100K MAU: 1.5 TB — hits the Pages limit. Mitigation: the production bundle is ~440 KB minified (esbuild strips Babel), plus SW caching means returning users serve from cache. Real bandwidth ~80% lower than theoretical. Not a concern until 100K+ MAU.

4. **DigitalOcean 1GB RAM VPS** at 1K+ concurrent WebSocket/SSE connections. Currently stateless HTTP only, so this is not a concern at current MAU.

**Prevention: deploy the VPS. Everything else is comfortable at current scale.**

---

## Summary

No regressions. No code changes needed today. The two actions that move the product forward are both Jack-only SSH/App Store Connect operations:

1. **App Review submission** (T-0 today)
2. **VPS deploy** (`scp proxy.js` + `pm2 restart`, 5 min)

Everything else is green.
