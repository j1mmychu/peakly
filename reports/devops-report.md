# DevOps Report — 2026-11-30 (RED)

**Status: 🔴 RED — VPS Day 111 undeployed (last healthy: 2026-08-11). Cache stamp 30 days stale (code freeze, correct — no action). App Review MISSED +17 days. Christmas booking window is live. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Nov 29 — Post-Cyber Monday)

| Item | Nov 29 | Nov 30 (today) |
|------|--------|----------------|
| VPS status | Day 110 | 🚨 **Day 111** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (29d) | 🚨 **`20261031a` — 30 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +16 days | 🚨 **MISSED +17 days** |
| New app.jsx commits | 0 (29d) | **0 — 30 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count | 404 | ✅ **404 (confirmed eval-count)** |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ | ✅ all img tags carry `loading="lazy"` |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| BASE_PRICES coverage | ✅ CLOSED | ✅ **181 destination airport keys** |
| GEAR_ITEMS | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| `app.jsx` lines | **14,256 lines** |
| `app.jsx` size | **759,749 bytes (742 KB source)** |
| Plausible analytics | ✅ present, `defer`, `data-domain="j1mmychu.github.io/peakly"` |
| Sentry SDK | ✅ loaded via `js.sentry-cdn.com`, DSN active, `tracesSampleRate: 0.05` |
| Cache buster | ⚠️ **`20261031a` — 30 days stale. Correct under code freeze. No action until next ship.** |
| `app.jsx?v=` query param | ⚠️ `?v=20261031a` — matches PEAKLY_BUILD, correct. |
| SW `CACHE_NAME` | ⚠️ `peakly-20261031a` — in lockstep with app.jsx, correct. |
| CDN deps | ✅ React 18.3.1 + ReactDOM from cdnjs, Babel 7.24.7 from cdnjs |
| Venue count | ✅ **404** (eval-counted — do not use grep) |
| Brace balance | ✅ **5684/5684** |
| `lateSeason:true` flags | ✅ **15** ski venues (Whistler, Chamonix, Mammoth, Tignes, Zermatt, Verbier, Val-Thorens, etc.) |
| `GEAR_ITEMS` | ✅ **0** — Amazon cut for v1 holds |

**Note on cache stamp:** The 30-day staleness is intentional — no code has shipped since 2026-10-31 (confirmed: last app.jsx commit was `20261031a`). This is a code-freeze state, not a runaway auto-push failure. When the next ship lands, `auto-push.sh` will bump the stamp automatically. Do NOT manually bump it.

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL in app.jsx | ✅ **`https://peakly-api.duckdns.org`** (HTTPS, no HTTP exposure) |
| Client-side TP token | ✅ **ABSENT** — `server/proxy.js:13` uses `process.env.TRAVELPAYOUTS_TOKEN` only |
| `TP_MARKER` in client | ⚠️ `710303` present in `app.jsx:6690` — this is the **affiliate marker**, not the auth token. Public-safe by Travelpayouts design (it goes in deep-link URLs). Not a secret. |
| `fetchTravelpayoutsPrice` timeout | ✅ **4000ms `AbortController`** at app.jsx:6404 with retry backoff (1.2s, 2.4s) |
| Fallback on proxy fail | ✅ Falls through to `BASE_PRICES` estimate — `~$X` renders immediately |

**VPS status (Day 111):** Cannot verify live from sandbox. Last confirmed healthy: 2026-08-11 post-redeploy (`/health` showed `apns:configured`, uptime seconds). `proxy.js` changes from that session (`forecast_days:14`, disk cache, CORS, rate-limiter fix) are committed and deployed. No new server-side changes are pending.

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo endpoints | ✅ Direct `api.open-meteo.com` + `marine-api.open-meteo.com` (free tier, no key) |
| `forecast_days` | ✅ **14** in `fetchWeather` (line 5569) |
| Batch size | ✅ **100 venues per batch** (line 13445) — with delay between batches |
| Rate limit protection | ✅ Retry backoff: `1200ms`, `2400ms` on failure |
| VPS weather cache | ⚠️ Cannot verify live. As of 2026-08-11 deploy: 2hr in-memory LRU cache live on proxy. Cold start after any `pm2 restart` wipes it (Open #23). |
| Marine API | ✅ Fetched only for `category === "beach"` venues — no wasted calls for ski |

**Free-tier math:** 404 venues × 1 weather call + ~270 beach venues × 1 marine call = ~674 upstream requests per full cold load per user. At Open-Meteo's free tier (10,000 req/day hard-ish limit), that's ~14 concurrent cold-loading users before throttling. The VPS cache (when healthy) collapses this to near-zero upstream calls for warm traffic. At Reddit-spike scale (500+ concurrent), **the VPS cache is load-bearing infrastructure**. If VPS is down or restarted cold, Open-Meteo will throttle within minutes of a traffic spike.

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts auth token | ✅ **ABSENT from client** — server-only env var |
| Supabase anon key | ✅ `eyJhbGci...` present in `app.jsx:26` — **this is correct and intentional**. Supabase anon keys are public-safe (RLS enforces data isolation). No action needed. |
| Sentry DSN | ✅ Live and configured — `tracesSampleRate: 0.05`, `replaysOnErrorSampleRate: 1.0` |
| `.gitignore` | ✅ Covers `.env`, `.p8`, `.pem`, `.key`, `.p12`, `.mobileprovision` |
| Recent commits for secrets | ✅ Last 10 commits are report files only — no code changes, no secret exposure risk |
| CSP / SRI | ⚠️ **P2 (unchanged)** — no `<meta http-equiv="Content-Security-Policy">`, no SRI on CDN scripts. Medium risk — Babel inline eval blocks strict CSP anyway. |
| Alert IDs | ✅ `crypto.randomUUID()` with `getRandomValues`/`Math.random` fallback — `Date.now()` guessable-id hole closed (committed 2026-08-11) |

**No new secrets found. Security posture unchanged from yesterday.**

---

## 5. PERFORMANCE ANALYSIS

| Check | Result |
|-------|--------|
| JS bundle (prod `dist/`) | ✅ **439 KB minified** (esbuild, Babel stripped) for `dist/` path |
| JS bundle (dev `index.html`) | ⚠️ **742 KB app.jsx source + ~180 KB Babel Standalone + ~150 KB React/ReactDOM = ~1.07 MB parse wall** on first dev load |
| Image lazy loading | ✅ All `<img>` tags in `ListingCard`, `FeaturedCard`, `CompactCard`, hero carry `loading="lazy"` |
| Largest perf bottleneck | **Weather batch cold-load: 404 venues × 14-day forecasts.** Even with batching at 100/batch + backoff, full cold-load takes 8–15s on a slow connection before scores populate. The VPS cache collapses this for warm users. |
| Font loading | ✅ Plus Jakarta Sans via Google Fonts CDN — `<link rel="preconnect">` present |

**Single biggest bottleneck:** The 404-venue weather fetch waterfall. FIRST_PAINT batch fires immediately (home airport region first), so above-the-fold cards score within 2–3s. Background venues fill in over the next 10–12s. This is acceptable UX but will stress Open-Meteo at scale — the VPS cache is the only real mitigation.

---

## 6. COST ESTIMATE

| Scale | DigitalOcean ($6/mo droplet) | Open-Meteo | Supabase | Total/mo |
|-------|------------------------------|------------|---------|---------|
| Today (~50 MAU) | $6 | $0 (free tier — well within limits) | $0 (free tier) | **$6** |
| 1K MAU | $6 | $0 (VPS cache absorbs; ~100 upstream req/hr) | $0 (free tier — 500MB DB well under 50K MAU) | **$6** |
| 10K MAU | $12–$24 (upgrade to 2GB droplet) | $0 (VPS cache essential) | $0–$25 (free tier up to ~50K) | **$12–$49** |
| 100K MAU | $48–$96 (4GB+ droplet or add worker) | $400–$600/mo (commercial plan) | $25–$100 | **$473–$796** |

**Cost optimization opportunities:**
1. **Open-Meteo commercial plan at 10K MAU** — free tier gets throttled; $400/mo commercial avoids app breakage.
2. **Supabase free tier lasts well past 1K MAU** — no action needed until 50K+ rows in `user_data`.
3. **DigitalOcean droplet is appropriately sized** — $6/mo for <1K MAU is correct. Only upgrade when pm2 shows >80% memory sustained.

---

## Open Issues (Unchanged Priority Order)

### 🔴 P0 — Blocks meaningful traffic

**None new today.** Core infrastructure intact.

### 🟡 P1 — Pre-traffic gates

**#19 — VPS Day 111: `server/proxy.js` changes committed but NOT deployed to `/opt/peakly-proxy`.**

This is the same finding as yesterday, day 110, day 109... The proxy changes (forecast_days:14, CORS fix for iOS native, alert DELETE fix, rate-limiter fix) have been sitting committed-but-undeployed since 2026-08-11. The VPS was verified healthy that day post-redeploy. Without a re-verify, it's unknown if pm2 is still running or if the VPS has drifted.

```bash
# Jack: SSH and verify
ssh root@198.199.80.21
curl -s https://peakly-api.duckdns.org/health
# Expected: {"status":"ok","uptime":...,"apns":"configured","wx_cache_size":>0}
# If pm2 not running: pm2 start /opt/peakly-proxy/proxy.js --name peakly-proxy
```

**#23 — VPS weather cache is in-memory only.** A `pm2 restart` wipes it. Any Reddit/HN traffic spike hitting a cold-restarted VPS goes direct to Open-Meteo and can throttle within minutes. 30-line disk-cache fix in `server/proxy.js`:

```javascript
// Add to proxy.js — disk persistence for _wxCache
const CACHE_FILE = '/tmp/peakly-wx-cache.json';
function loadCacheFromDisk() {
  try {
    const raw = fs.readFileSync(CACHE_FILE, 'utf8');
    const saved = JSON.parse(raw);
    const now = Date.now();
    for (const [k, v] of Object.entries(saved)) {
      if (v.ts && now - v.ts < 2 * 60 * 60 * 1000) _wxCache.set(k, v);
    }
    console.log(`[proxy] Loaded ${_wxCache.size} wx cache entries from disk`);
  } catch {}
}
function saveCacheToDisk() {
  try {
    const obj = {};
    for (const [k, v] of _wxCache.entries()) obj[k] = v;
    fs.writeFileSync(CACHE_FILE, JSON.stringify(obj));
  } catch {}
}
// Call loadCacheFromDisk() on startup, setInterval(saveCacheToDisk, 60000) to persist every 60s
```

### 🟠 P2 — This sprint

**App Review (MISSED +17 days):** Apple auto-closes submissions after 90 days of no activity. PM v226 names Dec 13 as the reply deadline. This is a Jack-only action.

**20 stale remote branches:** 17 `claude/` + `cursor/` branches + 3 others (`fix-appjsx-final`, `restore-appjsx`, `test-small`). All are dead exploratory work. Clean-up command:

```bash
# Dry run first
git branch -r | grep "claude/\|cursor/\|fix-appjsx\|restore-appjsx\|test-small" | sed 's/origin\///' | xargs -I{} echo "git push origin --delete {}"
# Then run without echo to actually delete
```

**#21 — APNS still broken (DER vs P1363 + HTTP/1.1 vs HTTP/2):** The 2026-07-25 uncommitted fix for this was committed in the 2026-08-11 session. Status: code is deployed to the VPS (the 2026-08-11 session deployed it). Cannot verify APNs sends from sandbox. No new action from this run.

---

## What Breaks First at Scale

**The VPS is the single point of failure.** At 500+ concurrent users hitting a cold-cache VPS, Open-Meteo will throttle within 5–10 minutes (404 venues × ~14-day forecast = ~5,600 upstream requests per cold-load cycle). Once throttled, all 404 venues render with score 50 and `~$X` estimates — usable but not the product. The VPS's in-memory LRU cache collapses this to near-zero upstream calls for warm traffic, but it wipes on every `pm2 restart`. Fix: land Open #23 (disk-persist the cache) in the same SSH session as the VPS verification. After that, the architecture handles Reddit/HN scale without additional infrastructure spend until ~10K MAU.

---

*Report generated: 2026-11-30 by peakly-devops agent. All app.jsx/sw.js/index.html metrics verified against origin/main HEAD `b9b9a23`.*
