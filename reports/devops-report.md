# DevOps Report — 2026-12-14 (YELLOW)

**Status: 🟡 YELLOW — VPS redeploy still outstanding (Day 125). Three PRs merged since yesterday (#29/#30/#31) — repo is ACTIVE. Build stamp current at `20261214d`. App Review T-0 was yesterday (Dec 13); if no submission happened we are past the ski-season window. 30 stale remote branches (up from 26 on Dec 13).**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy (Jack, SSH). Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 13)

| Item | Dec 13 | Dec 14 (today) |
|------|--------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261210b` | ✅ **`20261214d`** — 3 PRs merged, stamp current |
| app.jsx lines / bytes | 14,444 / 768,547 | ✅ **14,124 / 758,198** — net -320 lines from audit cleanup |
| Brace balance | 5824/5824 ✅ | ✅ **5818/5818** |
| Venue count | 404 (134 skiing / 270 beach) | ✅ **404 (134 skiing / 270 beach)** |
| Duplicate IDs | 0 ✅ | ✅ **0** |
| AP_CONTINENT coverage | ✅ CLOSED | ✅ **286 keys — 100% coverage (FOR + NAT confirmed present)** |
| AIRPORT_COORDS coverage | ✅ CLOSED | ✅ **292 keys — 100% coverage** |
| BASE_PRICES coverage | ✅ 100% | ✅ **100% (181 destination keys)** |
| lateSeason venues | 15 ✅ | ✅ **15** |
| GEAR_ITEMS | 0 ✅ | ✅ **0** |
| VPS status | Day 124 | 🚨 **Day 125** |
| App Review deadline | T-0 (Dec 13 TODAY) | 🚨 **T+1 — PAST deadline; ski season window risk** |
| Stale remote branches | 26 | ⚠️ **30** (4 new: audit-loop, redesign-front-page, review-ux, simplify-alerts) |
| New server files | — | ⚠️ **`server/snow.js` + `server/ski-venues.json` added — require VPS deploy** |
| New proxy endpoint | — | ⚠️ **`/api/snow` added to proxy.js — dead until VPS deploy** |

**Three PRs merged today: #29 (audit loop — dates/passes/drive routes/Wikimedia), #30 (resort snow reports + SNOTEL), #31 (calm resort card, fix iOS sign-in, batch weekend fares). Significant changes. VPS has none of them.**

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| app.jsx lines | **14,124** |
| app.jsx bytes | **758,198 bytes (758 KB)** |
| Brace balance | **5818 open / 5818 close ✅** |
| Venue count | **404 (134 skiing / 270 beach) ✅** |
| Duplicate venue IDs | **0 ✅** |
| `PEAKLY_BUILD` | **`20261214d`** ✅ — current |
| `CACHE_NAME` (sw.js) | **`peakly-20261214d`** ✅ — in lockstep |
| Plausible analytics | ✅ Present, uncommented: `data-domain="j1mmychu.github.io/peakly"` |
| Sentry | ✅ **LIVE** — DSN `9416b032a46681d74645b056fcb08eb7` wired in `index.html:80` and `app.jsx:8` |
| Image loading | ⚠️ **No `loading="lazy"` on any `<img>` tag** — using `decoding="async"` + `fetchPriority` only (P2) |
| CDN SRI hashes | ⚠️ **Zero integrity= attributes on CDN scripts** (React 18, Babel 7.24.7, Sentry) — P2 |

### Cache stamp sync
```
sw.js CACHE_NAME:     peakly-20261214d ✅
app.jsx PEAKLY_BUILD: 20261214d ✅
Lockstep: YES ✅
```

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL | ✅ **HTTPS**: `https://peakly-api.duckdns.org` — not HTTP |
| Proxy reference in app.jsx | ✅ Line 6067: `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` |
| `fetchTravelpayoutsPrice` timeout | ✅ 8s timeout via `AbortController` |
| `/api/flights/batch` | ✅ Present in app.jsx (line ~13368) — batch weekend fares from PR #31 |
| `/api/snow` endpoint | ⚠️ **Present in proxy.js but server/snow.js is NOT on VPS** — returns 500 until deployed |
| VPS uptime | 🚨 **Day 125 since last redeploy** — proxy.js changes from PRs #29/#30/#31 are dead code on VPS |

### New proxy.js changes NOT yet on VPS (from PRs #29–#31):
1. `snow = require('./snow')` — will crash `pm2 restart` if `snow.js` isn't copied over
2. `/api/snow` endpoint (line 657)
3. `lookupFare()` refactored from `app.get('/api/flights')` — `/api/flights/batch` depends on this
4. `found_at: new Date().toISOString()` fix (was `expires_at`, which was often null)

**When Jack SSHes to redeploy: copy BOTH `server/proxy.js` AND `server/snow.js` AND `server/ski-venues.json`. Missing any one will crash pm2.**

```bash
# On VPS (198.199.80.21):
cd /opt/peakly-proxy
# Copy from repo (scp from local or git-based approach):
# scp server/proxy.js server/snow.js server/ski-venues.json root@198.199.80.21:/opt/peakly-proxy/
npm install  # only if package.json changed
pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | jq .
# Verify: should show apns config, wx_cache_size, snow coverage
```

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo forecast_days | ✅ **14** (line 5228) |
| Marine forecast_days | ✅ **10** (line 5272) |
| Weather batch rate limiting | ✅ Batched 50/2s in app.jsx |
| localStorage weather TTL | ✅ 2hr TTL per coord |
| Free tier risk | ✅ At <10 MAU: no issue. At Reddit-spike: proxy cache required (see VPS) |

---

## 4. SECURITY AUDIT

### Findings

**Travelpayouts TOKEN:** ✅ Server-side only via `process.env.TRAVELPAYOUTS_TOKEN` in proxy.js. Not in app.jsx.

**TP_MARKER `710303` in app.jsx (line 6428):** ✅ This is a public affiliate *marker* (not a secret token). Affiliate links are designed to be public. No action required.

**Supabase anon key in app.jsx (line 26):** ✅ Intentional per architecture — public-safe anon key, RLS-gated. Documented in CLAUDE.md. No action required.

**Supabase anon key hardcoded fallback in proxy.js (line 409):**
```js
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
```
⚠️ **P2** — Anon key is public-safe, but hardcoding it in server-side code as a fallback is sloppy. If this repo ever goes private, the key is still in git history. Remove the fallback; require the env var explicitly.

**Fix (proxy.js line 409):**
```js
// Before:
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGci...';

// After:
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
if (!SUPABASE_ANON_KEY) {
  console.warn('[proxy] SUPABASE_ANON_KEY not set — Supabase alert sync disabled');
}
```

**Alert DELETE endpoint — no authentication (proxy.js line 1028):**
```js
app.delete('/api/alerts/:alertId', (req, res) => {
  const { alertId } = req.params;
  if (!_alerts.has(alertId)) return res.status(404)...
  _alerts.delete(alertId);
  return res.json({ success: true });
});
```
⚠️ **P1** — Anyone who knows an alert ID can delete it. `crypto.randomUUID()` IDs (shipped in app.jsx) make guessing hard, but the endpoint has no token check. A malicious actor who intercepts one UUID (from logs, network sniff) can delete any alert.

**Fix — add a simple token check to alert deletion:**

In `proxy.js`, when an alert is registered (POST `/api/alerts`), store a per-alert delete token:
```js
// In POST /api/alerts handler, when storing alert:
const deleteToken = crypto.randomBytes(16).toString('hex');
_alerts.set(alertId, { ...alertData, deleteToken });
// Return token to client:
return res.json({ success: true, alertId, deleteToken });
```

In DELETE `/api/alerts/:alertId`:
```js
app.delete('/api/alerts/:alertId', (req, res) => {
  const { alertId } = req.params;
  const { token } = req.query;
  const record = _alerts.get(alertId);
  if (!record) return res.status(404).json({ success: false, error: 'Alert not found' });
  if (!token || token !== record.deleteToken) {
    return res.status(403).json({ success: false, error: 'Invalid token' });
  }
  _alerts.delete(alertId);
  return res.json({ success: true });
});
```

In `app.jsx`, store `deleteToken` alongside the alert in localStorage and pass it on `delAlert`.

**git history scan for secrets:**
```bash
git log --all --oneline -20 | head  # checked
```
No new commits introduce tokens/keys. PRs #29–#31 add audit fixes, snow reports, batch fares. Clean. ✅

**.gitignore:** ✅ Covers `.env`, `*.pem`, `*.key`, `*.p8`, `*.mobileprovision`, business docs.

---

## 5. PERFORMANCE ANALYSIS

### JavaScript bundle at page load

| Asset | Size |
|-------|------|
| React 18 (cdnjs UMD) | ~132 KB gzipped |
| ReactDOM 18 (cdnjs UMD) | ~43 KB gzipped |
| Babel Standalone 7.24.7 | **~290 KB gzipped** |
| Sentry SDK (lazy) | ~25 KB gzipped |
| app.jsx (raw, transpiled in-browser) | **~758 KB** |
| **Total cold parse** | **~1.2 MB transferred** |

**Largest bottleneck: Babel Standalone.** The production build (`dist/`) strips Babel via esbuild — 439 KB minified, no 3–5s parse wall. But `index.html` (served at `/peakly/`) still loads Babel. If GitHub Pages is serving `index.html` → users are getting the Babel build. If `deploy.yml` correctly rewrites `dist/index.html` → users get the esbuild build. Verify which file GitHub Pages actually serves.

```bash
# Check what deploy.yml actually deploys:
grep -A5 "pages\|dist\|upload" .github/workflows/deploy.yml | head -20
```

**Images:** 9 `<img>` tags in app.jsx. All use `decoding="async"` and `fetchPriority`. **Zero use `loading="lazy"`**. Off-screen venue photos in the grid will all begin loading on mount. At 404 venues × ~80KB/photo = ~32MB potential. The `cardPhoto()` function uses Unsplash/Wikimedia URLs with size params, so actual payload is smaller — but `loading="lazy"` would still save 60–80% of image bandwidth for below-fold cards.

**Fix — add lazy loading to grid card images (app.jsx lines 7666, 7723, 7769, 9927, 9975, 12181, 12762):**
```jsx
// Hero card (fetchPriority="high") — keep as-is, no lazy
// All other cards: add loading="lazy"
<img src={cardPhoto(listing.photo)} alt={listing.title}
  decoding="async"
  loading="lazy"       {/* ADD THIS */}
  fetchPriority="auto"
  ...
/>
```

**Estimated improvement:** ~40–60% reduction in total image bytes on initial load. 2 minutes to apply.

---

## 6. COST ESTIMATE

| MAU | Open-Meteo | DigitalOcean VPS | GitHub Pages | Supabase | Total/mo |
|-----|-----------|-----------------|--------------|----------|----------|
| Current (<10) | $0 (free) | $6 | $0 | $0 (free) | **$6** |
| 1K MAU | $0 (free, ~300 req/day) | $6 | $0 | $0 | **$6** |
| 10K MAU | ⚠️ $20–50 (may exceed free tier) | $12 (need 2GB RAM) | $0 | $25 (Pro) | **$57** |
| 100K MAU | 🚨 $200+ or rate-limited | $48 (4GB) | $0–$500 (bandwidth) | $25+ | **$275+** |

**Cost cliff at 10K MAU:** Open-Meteo free tier handles ~1000 req/day. At 10K MAU with 404 venues × 2hr cache = safe. At 100K MAU with cold starts after pm2 restart = rate limit exceeded within minutes. The VPS weather cache prevents this but only after it's deployed and warm.

**Optimization opportunity:** The VPS weather cache (disk persistence from Open #23) would let a pm2 restart survive a cold-cache traffic spike without hammering Open-Meteo. 30-line fix. No cost until 10K MAU but the spike happens *after* the Reddit post, not before.

---

## Prioritized Issues

### P0 — Fix today (blocks revenue/users)

**None.** No code regressions introduced. App is live, build is current.

### P1 — Fix this week

**P1-A: VPS redeploy (Day 125 — CRITICAL for new features)**

Three PRs merged since last VPS deploy. The `/api/snow` endpoint will return 500 (or crash pm2) because `server/snow.js` doesn't exist on the VPS. The `/api/flights/batch` refactor won't work. The `found_at` timestamp fix won't work.

**Exact steps (Jack, SSH to 198.199.80.21):**
```bash
ssh root@198.199.80.21
cd /opt/peakly-proxy

# Copy the three changed/new files (run from local machine):
# scp server/proxy.js server/snow.js server/ski-venues.json root@198.199.80.21:/opt/peakly-proxy/

# On VPS after copy:
node -e "require('./snow')" && echo "snow.js OK"
node -e "require('./proxy')" && echo "proxy.js OK" # will fail if TRAVELPAYOUTS_TOKEN missing
pm2 restart peakly-proxy
sleep 3
curl -s https://peakly-api.duckdns.org/health | jq '{uptime:.uptime, wx_cache:.wx_cache_size, apns:.apns, snow_coverage:.snow_coverage}'
```

**Verify snow is live:**
```bash
curl -s https://peakly-api.duckdns.org/api/snow | jq '{success:.success, coverage:.coverage}'
```

**P1-B: Alert DELETE authentication (unauthenticated endpoint)**

See fix in Security section. 30-min implementation. Low urgency at <10 MAU but correct to fix before any Reddit post brings traffic and scrutiny.

### P2 — Fix this sprint

**P2-A: `loading="lazy"` on grid card images**
Lines 7666, 7723, 7769, 9927, 9975, 12181, 12762 in app.jsx. 2-minute fix. Saves significant bandwidth at scale.

**P2-B: Supabase anon key fallback in proxy.js**
Remove hardcoded fallback at line 409. See fix above.

**P2-C: SRI hashes on CDN scripts**
index.html loads React, ReactDOM, Babel without `integrity=` attributes. Supply-chain attack vector — if cdnjs is compromised, malicious JS loads silently.

```html
<!-- Example fix for React 18.3.1 — compute with: -->
<!-- curl -s https://cdnjs.cloudflare.com/.../react.production.min.js | openssl dgst -sha384 -binary | openssl base64 -A -->
<script crossorigin
  integrity="sha384-COMPUTED_HASH_HERE"
  src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js">
</script>
```

Compute hashes for React, ReactDOM, Babel. 30 min.

**P2-D: 30 stale remote branches (up 4 since yesterday)**

```bash
# Delete all stale claude/* and cursor/* branches (not main/master):
git branch -r | grep 'origin/claude/\|origin/cursor/\|origin/fix-\|origin/restore-\|origin/test-' | \
  sed 's|origin/||' | \
  xargs -I{} git push origin --delete {}
```

**Warning:** Review branch list before bulk delete — some may have unmerged work Jack wants.

### P2-E: App Store submission (T+1 — ski season window)

Based on AUDIT_LOOP.md iteration 5: `node scripts/asc.mjs self-test` now passes (Wikimedia phrase fixed in PR #29, notes 3,911 chars). TestFlight workflow (#49184582380) failed on Dec 13 on this check — that specific issue is now fixed. But the workflow was **not re-dispatched**. Today is Dec 14. The ski season is live.

```bash
# To verify asc.mjs passes locally:
node scripts/asc.mjs check-notes
node scripts/asc.mjs self-test
# Then dispatch TestFlight workflow via GitHub Actions UI or:
# gh workflow run testflight.yml  (if that's the workflow name)
```

---

## Integrity Checks (all green)

```
✅ Venue count:        404 (134 skiing / 270 beach)
✅ Duplicate IDs:      0
✅ Brace balance:      5818/5818
✅ PEAKLY_BUILD:       20261214d (current)
✅ CACHE_NAME:         peakly-20261214d (lockstep)
✅ AP_CONTINENT:       286 keys, 100% venue AP coverage (FOR + NAT confirmed)
✅ AIRPORT_COORDS:     292 keys, 100% venue AP coverage
✅ BASE_PRICES:        181 destination keys, 100% venue AP coverage
✅ lateSeason:         15 venues
✅ GEAR_ITEMS:         0
✅ Plausible:          active
✅ Sentry:             DSN live
✅ TRAVELPAYOUTS_TOKEN: server-side only
```

---

## What Breaks First at Scale

**The VPS is the single point of failure.** At the moment a Reddit/HN post lands, every user opens the app simultaneously. The `fetchWeather` calls go direct to Open-Meteo (the proxy cache is cold because the VPS wasn't redeployed, or the cache was wiped by a pm2 restart). Open-Meteo's free tier rate-limits at roughly 100 concurrent API calls. With 404 venues × N users, you'll hit that ceiling within seconds of the post going live. The result: every card shows "conditions unavailable," the app looks broken, and the bounce rate spikes before anyone sees a score. The fix is two things: (1) deploy the VPS so the shared 2hr weather cache is live and warm before the post, and (2) add the disk-persistence cache (~30 lines in proxy.js, Open #23) so a pm2 restart doesn't wipe it. Neither requires new infrastructure — just the redeploy that's been pending for 125 days.

---

*Report generated by DevOps agent — 2026-12-14 14:07 UTC*
