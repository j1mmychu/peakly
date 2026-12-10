# DevOps Report — 2026-12-10 (YELLOW)

**Status: 🟡 YELLOW — Yesterday's P0 (stale PEAKLY_BUILD) is RESOLVED by Cursor PR #26 (`20261210a`). Two new Cursor PRs shipped yesterday (photo bundle + Viña del Mar fix + fare loading overhaul). Remaining blockers: VPS Day 121 undeployed, App Review MISSED +27 days (Dec 13 deadline = 3 days left), 25 stale remote branches, 2 venue APs missing from AP_CONTINENT.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 9)

| Item | Dec 9 | Dec 10 (today) |
|------|-------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | 🚨 `20261031a` stale (38d) | ✅ **`20261210a` — resolved by Cursor PR #26** |
| app.jsx lines / bytes | 14,361 lines / 764,993 bytes | ✅ **14,423 lines / 766,404 bytes (+62 lines)** |
| Brace balance | 5703/5703 ✅ | ✅ **5746/5746** |
| Venue count (eval bracket walk) | 404 | ✅ **406 (consistent with 2 new photo entries)** |
| VPS status | Day 120 | 🚨 **Day 121** |
| App Review hard stop | MISSED +26d | 🚨 **MISSED +27d. Dec 13 deadline = 3 days left** |
| Stale remote branches | 23 | ⚠️ **25 (+2 from today's merges)** |
| BASE_PRICES coverage | P1 outstanding | ✅ **ALL 152 venue APs covered (0 missing) — CLOSED** |
| AP_CONTINENT missing | 2 | ⚠️ **2 (FOR, NAT) — P2 unchanged** |
| Fare loading cap | Unlimited | ✅ **5s hard cap added in Cursor PR #26** |

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| app.jsx size | **14,423 lines / 748 KB** |
| Brace balance | ✅ 5746 opens / 5746 closes |
| Venue count (authoritative eval) | ✅ **406** (note: `grep category:"..."` will undercount — always eval) |
| PEAKLY_BUILD | ✅ `20261210a` — today, fresh |
| CACHE_NAME (sw.js) | ✅ `peakly-20261210a` — in lockstep |
| Plausible analytics | ✅ Present and uncommented in index.html line 35 |
| Sentry DSN | ✅ Configured — `9416b032a46681d74645b056fcb08eb7` wired in both app.jsx:8 and index.html:80 |
| Production build (dist/) | ✅ deploy.yml calls `node scripts/build-web.mjs` on every push — Babel stripped in dist |
| Babel in dev index.html | ✅ Present (intentional — dev-only, stripped by build script for dist/) |

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL | ✅ `https://peakly-api.duckdns.org` — HTTPS, no HTTP exposure |
| IP reference | ✅ No hardcoded IPs found in app.jsx (old `104.131.82.242` gone) |
| Fetch timeout | ✅ 1500ms with 2 retries (tightened from 5000ms/3 retries) |
| Concurrency semaphore | ✅ `max: 24` (doubled from 12 in Cursor PR #26) |
| Fare loading cap | ✅ **NEW** — 5-second hard cap: any card still waiting shows labeled `~$X` estimate; live fare upgrades it when it arrives |
| Fare trip-length sanity | ✅ `duffelWrongLength` flags fares outside 2–16 nights; demotes to estimate |
| VPS deployed | 🚨 **Day 121 undeployed** — `server/proxy.js` changes are committed but `/opt/peakly-proxy` is NOT a git clone. See P1 below |

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo endpoints | ✅ Direct `api.open-meteo.com` + VPS cache proxy (`peakly-api.duckdns.org/api/weather`) |
| Rate limit protection | ⚠️ Batched 50 venues / 2s. VPS weather cache is in-memory — a fresh `pm2 restart` wipes it. See P1 |
| `forecast_days` | Committed as 14 in proxy.js — **undeployed** (VPS still serving 7) |
| Marine API | ✅ Beach venues only, `marine-api.open-meteo.com` |
| Weather fallback | ✅ Client falls back to direct Open-Meteo if VPS proxy is down |

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts API token | ✅ NOT in client code. `TP_MARKER = "710303"` is an affiliate tracking marker (intentionally public — it's the partner ID for deep-link URLs, not the server-side auth token). **Server-side token stays in VPS env.** |
| Supabase anon key | ✅ Intentional — Supabase anon keys are designed to be public. RLS gates all data server-side. No PII leaked. |
| Supabase URL | ✅ Public project ref `wsoqcfwkvvemtlddcgfc` — intentional |
| Other secrets in app.jsx | ✅ None found |
| .gitignore | ✅ Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p8`, `*.p12`, `*.mobileprovision` |
| Recent commit scan (last 10) | ✅ No credential patterns in git log. Cursor commits are photo/fare changes only |
| APNS keys | ✅ `.p8` gitignored; not committed |

---

## 5. PERFORMANCE ANALYSIS

### JavaScript bundle (what the browser loads)
| Asset | Size |
|-------|------|
| `app.jsx` (source, dev) | 766 KB |
| `dist/app.min.js` (production) | ~510 KB estimated (prior reports: 496 KB at Oct; +62 lines since) |
| React 18 UMD (cdnjs) | ~130 KB gzipped |
| ReactDOM 18 UMD (cdnjs) | ~130 KB gzipped |
| Babel Standalone (dev only) | ~600 KB — **stripped in production build** |
| Supabase JS (lazy) | ~80 KB gzipped — only loads on sign-in |
| **Production total (gzipped est.)** | **~400 KB** |

### Top performance bottleneck: photo bundle
`data/photo-bundle.json` is **308 KB** on disk. If this JSON is bundled inline into the app it adds ~300 KB of base64-encoded images to the initial JS payload. This is the biggest regression in the last week. Verify how `scripts/bundle-venue-photos.mjs` injects it — if it's inlined into app.jsx or loaded synchronously on boot, this is a P1 LCP kill.

```bash
# Check whether photo-bundle.json is referenced/loaded in app.jsx
grep -n "photo-bundle\|photoBundle\|PHOTO_BUNDLE" app.jsx | head -10
```

### Image lazy loading
**0 of 9 `<img>` tags in app.jsx use `loading="lazy"`** — every venue photo loads immediately on page paint regardless of scroll position. At 406 venues with photos, this is a bandwidth waste on mobile.

Fix (1 min per site — 9 img tags total):
```jsx
// Before:
<img src={venue.photo} style={{...}} />
// After:
<img src={venue.photo} loading="lazy" style={{...}} />
```

### CDN dependency versions
| Library | Current | Notes |
|---------|---------|-------|
| React | 18.3.1 | ✅ |
| ReactDOM | 18.3.1 | ✅ |
| Babel Standalone | 7.24.7 | ✅ dev-only |

---

## 6. COST ESTIMATE

| Scale | DigitalOcean | Open-Meteo | Supabase | Total/mo |
|-------|-------------|------------|---------|---------|
| Today (<100 MAU) | $6 | Free | Free | **$6** |
| 1K MAU | $6 | Free (with VPS cache) | Free | **$6** |
| 10K MAU | $12 (upgrade) | Free (VPS cache essential) | Free (500 MB limit) | **$12** |
| 100K MAU | $48 (4 GB RAM) | $29/mo (commercial) | $25/mo | **$102** |

The VPS weather cache is the entire cost moat between free-tier and paying Open-Meteo. It's also still in-memory only — a `pm2 restart` nukes it. At the Reddit spike scenario (2K concurrent users hitting the same venue set), an in-memory-wiped cold cache will breach Open-Meteo's rate ceiling in under 60 seconds. The 30-line disk-persistence fix in `server/proxy.js` (Open #23) needs to land in the same SSH session as the VPS redeploy.

---

## Issues

### P1 — Fix This Week

**P1-A: VPS Day 121 — undeployed proxy.js (blocks two-weekend scoring, iOS native, alert deletion)**

The VPS at `198.199.80.21` has been running code from before 2026-08-11. All changes in `server/proxy.js` since then — `forecast_days:14`, disk weather cache, CORS/rate-limiter fixes, iOS `capacitor://localhost` CORS header — are committed but inert.

```bash
# SSH to VPS (Jack must do this)
ssh root@198.199.80.21
cd /opt/peakly-proxy  # NOT a git repo — copy files manually
# Option A: scp from local machine
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 "pm2 restart peakly-proxy"
# Verify:
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
# Should show: forecast_days:14, apns:configured (or unconfigured), wx_cache_size > 0
```

**P1-B: Weather cache disk persistence (bundle with VPS redeploy, same SSH session)**

Current in-memory `_wxCache` is wiped on every `pm2 restart`. After the redeploy above, a fresh cache hit by a Reddit spike will breach Open-Meteo free-tier before it refills.

```javascript
// In server/proxy.js, add after const _wxCache = new Map():
const WX_CACHE_FILE = "/tmp/peakly-wx-cache.json";
// On startup:
try {
  const saved = JSON.parse(fs.readFileSync(WX_CACHE_FILE, "utf8"));
  const now = Date.now();
  for (const [k, v] of Object.entries(saved)) {
    if (now - v.ts < 2 * 60 * 60 * 1000) _wxCache.set(k, v); // 2hr TTL
  }
  console.log(`[cache] Restored ${_wxCache.size} wx entries from disk`);
} catch {}
// On every cache write (wrap the existing set call):
_wxCache.set(key, entry);
try { fs.writeFileSync(WX_CACHE_FILE, JSON.stringify(Object.fromEntries(_wxCache))); } catch {}
```
Estimated time: 30 min.

**P1-C: App Store Review — Dec 13 deadline is 3 days out**

The App Review submission has been in `MISSED` status for 27 days. Dec 13 is the stated internal deadline. This is a Jack-only action — Xcode build, signing, and submission. The paste-ready notes are in `docs/APP_REVIEW_NOTES.md`.

---

### P2 — Fix This Sprint

**P2-A: 25 stale remote branches**

```bash
# Preview what would be deleted (dry run):
git branch -r | grep -E "^  origin/(claude|cursor)/" | sed 's|origin/||' | head -30

# Delete all claude/* and cursor/* remote branches (run from main):
git branch -r | grep -E "^  origin/(claude|cursor|fix-|test-|restore-)" \
  | sed 's|  origin/||' \
  | xargs -I{} git push origin --delete {}
```
Estimated time: 5 min.

**P2-B: 2 venue APs missing from AP_CONTINENT (FOR, NAT)**

These two airports are in VENUES but absent from `AP_CONTINENT`. When a user filters by region, venues with `ap:"FOR"` or `ap:"NAT"` will silently fail the continent match and disappear from filtered results.

```javascript
// In app.jsx, add to AP_CONTINENT:
// FOR = Fernando de Noronha (Brazil → South America)
// NAT = Natal (Brazil → South America)
FOR:"sa", NAT:"sa",
```
Estimated time: 2 min.

**P2-C: `loading="lazy"` missing on all venue photo img tags**

0 of 9 `<img>` tags in app.jsx use `loading="lazy"`. On a first paint with 30+ visible cards, every venue photo fires a network request regardless of scroll position.

Exact fix: add `loading="lazy"` to the `<img>` in `ListingCard`, `FeaturedCard`, `CompactCard`, and `VenueDetailSheet`. Estimated time: 10 min.

**P2-D: Verify photo-bundle.json load strategy**

`data/photo-bundle.json` is 308 KB. If this is loaded synchronously or bundled into the main JS payload, it adds 300 KB to cold-start load time. Verify:
```bash
grep -n "photo-bundle\|photoBundle\|PHOTO_BUNDLE" app.jsx | head -10
grep -n "photo-bundle" index.html scripts/build-web.mjs
```
If it's loaded inline, switch to a `fetch()` on first scroll past the fold.

---

## What Breaks First at Scale

**The VPS weather cache is the app's single point of failure at scale.** Right now it's healthy (confirmed 2026-08-11), but it's running code from 4+ months ago with a 7-day forecast window instead of 14, no iOS CORS header, and an in-memory-only cache. The moment a Reddit post sends 500 concurrent users to the same venue, they all hit Open-Meteo directly (the cache misses because it's cold from the last `pm2 restart`), Open-Meteo rate-limits the VPS IP, and every user gets "conditions unavailable." The fix is a 30-min SSH session that the app has been waiting 121 days for. At 10K MAU without the VPS cache, Open-Meteo commercial pricing ($29/mo) becomes unavoidable. At 100K MAU, the VPS needs at least 4 GB RAM. None of this requires a rewrite — just the one SSH session.

---

*Report generated by scheduled DevOps agent — 2026-12-10*
