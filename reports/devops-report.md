# DevOps Report — 2026-12-11 (YELLOW)

**Status: 🟡 YELLOW — App Review deadline T-2 days (Dec 13). Cursor PR #27 (fare numbers) landed cleanly. All venue integrity checks green. VPS Day 122 undeployed. 28 stale remote branches accumulating.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy (Jack, SSH). Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 10)

| Item | Dec 10 | Dec 11 (today) |
|------|--------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261210a` → `20261210b` by PR #26 | ✅ **`20261210b` — current, reflects PR #27 ship** |
| app.jsx lines / bytes | 14,423 lines / 766,404 bytes | ✅ **14,444 lines / 768,547 bytes (+21 lines from PR #27)** |
| Brace balance | 5746/5746 ✅ | ✅ **5824/5824** |
| Venue count (eval bracket walk) | 404 | ✅ **404 — unchanged** |
| AP_CONTINENT coverage | 2 missing (FOR, NAT) flagged | ✅ **ALL 165 venue APs covered — FOR/NAT both present — CLOSED** |
| AIRPORT_COORDS coverage | 88 missing (PM v237 P1) | ✅ **ALL 165 venue APs covered (83 added by PM v237 commit) — CLOSED** |
| BASE_PRICES coverage | 100% ✅ | ✅ **2,709 keys, 165/165 venue APs covered — CLOSED** |
| GEAR_ITEMS | 0 ✅ | ✅ **0** |
| VPS status | Day 121 | 🚨 **Day 122** |
| App Review deadline | T-3 (Dec 13) | 🚨 **T-2 (Dec 13 tomorrow)** |
| Stale remote branches | 25 | ⚠️ **28 (+3 cursor/* from yesterday's merges)** |

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| app.jsx lines | **14,444** |
| app.jsx bytes | **768,547 bytes (768 KB)** |
| Brace balance | **5824 open / 5824 close ✅** |
| Venue count | **404 (134 skiing / 270 beach) ✅** |
| `PEAKLY_BUILD` | **`20261210b`** — set by Cursor PR #26/27 on Dec 10. Not stale (last ship Dec 10, no new app.jsx deploy today). **Next ship must increment to `20261211a`.** |
| `CACHE_NAME` (sw.js) | **`peakly-20261210b`** ✅ — in lockstep with PEAKLY_BUILD |
| `app.jsx?v=` query string | **`?v=20261210b`** ✅ — in lockstep |
| Plausible analytics | ✅ Present, uncommented: `data-domain="j1mmychu.github.io/peakly"` |
| Sentry | ✅ **LIVE** — DSN `9416b032a46681d74645b056fcb08eb7` wired in `index.html:80` |

### Cache stamp sync check
```
sw.js CACHE_NAME:     peakly-20261210b ✅
app.jsx PEAKLY_BUILD: 20261210b ✅
index.html ?v=:       20261210b ✅
```
All three in lockstep. ✅

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `https://peakly-api.duckdns.org` (HTTPS ✅ — not the old HTTP IP)

| Check | Result |
|-------|--------|
| Protocol | ✅ HTTPS — no HTTP IP reference |
| Timeout | ✅ 4s `AbortController` on `fetchTravelpayoutsPrice` (app.jsx:6484–6485) |
| Fallback | ✅ Falls back to `~$X` estimate when proxy fails or returns non-success |
| VPS deployed | 🚨 **Day 122 — `server/proxy.js` changes committed but not SSH-deployed** |

**VPS undeployed fixes (Day 122, still inert on the server):**
- `forecast_days` 7→14 (two-weekend scoring blocked without this)
- `capacitor://localhost` CORS (iOS native calls blocked)
- `DELETE` in `Access-Control-Allow-Methods` (alert deletion silently fails)
- Rate limiter reads last X-Forwarded-For entry (first entry is spoofable)
- Marine `forecast_days` 7→10

**Fix (Jack, SSH, ~5 min):**
```bash
ssh root@198.199.80.21
cd /opt/peakly-proxy
# /opt/peakly-proxy is NOT a git clone — copy files manually:
# From your local machine:
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```
Verify: `forecast_days` field in health response = 14, `apns: configured` or `unconfigured`.

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo forecast_days | **14** ✅ (app.jsx:5618 — client requests 14 days) |
| Marine forecast_days | **10** ✅ (app.jsx:5662) |
| Proxy-first with fallback | ✅ `_tryProxyWx()` tries VPS, falls back direct to Open-Meteo in <4s |
| Rate limit protection | ⚠️ **VPS cache not deployed** — direct Open-Meteo used as fallback, unprotected against spike |
| Batch throttle | ✅ 50 venues per 2s batch in weather fetch loop |

**Rate limit math:** 404 venues → 808 Open-Meteo calls (weather + marine for each beach) batched at 50/2s = ~32s for a cold load. Free tier limit is not documented per-second but concurrent parallel calls from multiple users multiply this. The VPS shared cache (not deployed) is the fix.

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts server token | ✅ **NOT in client** — only `TP_MARKER = "710303"` (affiliate tracking ID, public by design) |
| Supabase anon key | ✅ **Expected public** — `eyJhbGci...` is the anon key, public-safe per Supabase architecture, RLS-gated. Acknowledged in CLAUDE.md. |
| Supabase service-role key | ✅ Not present |
| `.gitignore` | ✅ Covers `.env`, `*.pem`, `*.key`, `*.p8`, `*.p12`, `*.mobileprovision` |
| Recent commits for secrets | ✅ No secrets found in log since Dec 10 |
| Sentry DSN in `index.html` | ✅ **This is a Sentry client DSN** — intentionally public (Sentry client DSNs are designed to be public, they only accept inbound events, cannot read data). No action needed. |
| Exposed server token | ✅ None found |

**No security P0s.** The Supabase anon key and TP_MARKER appearances are both expected and correct.

---

## 5. PERFORMANCE ANALYSIS

### JavaScript bundle at load time (dev path via index.html)
| Resource | Size |
|----------|------|
| React 18.3.1 (cdnjs) | ~40 KB gzipped |
| ReactDOM 18.3.1 (cdnjs) | ~130 KB gzipped |
| Babel Standalone 7.24.7 | ~350 KB gzipped |
| app.jsx (source, transpiled in-browser) | **768 KB raw → ~300 KB gzipped** |
| Supabase JS (lazy, on-demand only) | ~80 KB gzipped |
| **Total initial parse wall (dev/Babel path)** | **~820 KB gzipped + in-browser transpile** |

**Production path (`dist/app.min.js` via deploy.yml):** Babel stripped, esbuild pre-compiled. Actual bundle ~439 KB minified (per CLAUDE.md). The 3–5s Babel parse wall only affects dev.

### Biggest single bottleneck
**Weather fetch cold-load on first visit: ~32 seconds** to price all 404 venues via direct Open-Meteo (VPS cache bypassed). Most users never wait this long — the UI renders with score 50 estimates immediately — but `flightsLoading` shimmer on individual cards can flicker for 30+ seconds on a slow connection. The 5s fare cap (Cursor PR #26) correctly masks this for fares. Weather scores are unmasked.

### Image lazy loading
```
<img> tags in app.jsx: 9
  Using loading="lazy": 0  ← P2
  Using decoding="async": 9 ✅
  Using fetchPriority: 7 ✅
```
All grid card images scroll into view — none are above-fold on mobile. `loading="lazy"` on the 3 card-render `<img>` tags (ListingCard, FeaturedCard, CompactCard) would defer off-screen image decoding and reduce initial render cost.

**Fix (P2, ~5 min):**
```jsx
// app.jsx:7882, 8059, 8142 — add loading="lazy" to below-fold card images
// Before:
<img src={cardPhoto(listing.photo)} alt={listing.title} decoding="async" fetchPriority={priority ? "high" : "auto"}
// After (non-priority only):
<img src={cardPhoto(listing.photo)} alt={listing.title} decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
```

### CDN dependency versions
| Library | Version | Age | Status |
|---------|---------|-----|--------|
| React | 18.3.1 | Released Mar 2024 | ✅ Current stable |
| ReactDOM | 18.3.1 | Released Mar 2024 | ✅ Current stable |
| Babel Standalone | 7.24.7 | Released Apr 2024 | ✅ Fine (dev-only in production) |
| Supabase JS | 2.106.2 | 2026 | ✅ Recent |

No CDN version updates needed.

---

## 6. COST ESTIMATE

| MAU | Infrastructure | Notes |
|-----|---------------|-------|
| Current (<100) | **$6/mo** | DO $6 droplet + Pages free + Supabase free + Open-Meteo free |
| 1K MAU | **$6/mo** | Free tiers hold. Open-Meteo rate ceiling not hit with VPS cache deployed. |
| 10K MAU | **$18–24/mo** | DO upgrade to $12 (1GB→2GB RAM), Supabase Pro $25/mo or stay on free, Open-Meteo commercial plan $29/mo or add aggressive caching |
| 100K MAU | **$120–180/mo** | DO $48 (4GB RAM or cluster), Supabase Pro $25, Open-Meteo commercial $29, Plausible Business $19, Sentry Team $26 |

**Cost optimization available now:** Zero. Current stack is optimal for sub-1K MAU. The VPS redeploy (Open #19) unlocks shared weather cache which is the Reddit-spike protection that keeps costs at $6/mo through the first traffic event.

---

## 7. STALE REMOTE BRANCHES

```
Total remote branches: 28
  claude/*: 15  ← all exploratory, all stale
  cursor/*: 9   ← some recent (open PRs), some merged stale
  others:   4   (fix-appjsx-final, restore-appjsx, test-small, master)
```

**15 stale `claude/*` branches** that have no open PR and are not `main`. These are dead weight.

**Cleanup command (Jack, one-paste):**
```bash
# Preview first:
git branch -r | grep "origin/claude/" | sed 's|origin/||' | head -20

# Delete all claude/* remote branches:
git branch -r | grep "origin/claude/" | sed 's|origin/||' | xargs -I{} git push origin --delete {}
```

**Merged cursor/* branches** (safe to delete):
```bash
# After confirming PRs #24, #25, #26, #27 are merged:
git branch -r | grep "origin/cursor/" | sed 's|origin/||' | xargs -I{} git push origin --delete {}
```

Estimated time: 2 min. Reduces branch noise and makes the GitHub branches tab useful again.

---

## Issues by Priority

### 🚨 P0 — App Review Deadline: T-2 (Dec 13)

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e`, Guideline 2.1. Reply window closes Dec 13. Auto-close → re-queue → January → structural miss on ski peak season.

**Exact action:** Paste `docs/APP_REVIEW_NOTES_SHORT.txt` into App Store Connect reply field. Done. No code changes required.

Time to fix: **5 minutes of Jack's time**. This is not a code problem.

---

### 🔴 P1 — VPS Day 122 (pre-traffic gate)

Same finding since Day 1. proxy.js changes committed, never deployed. Two-weekend scoring dead. iOS CORS blocked. Alert deletion broken. Rate limiter spoofable.

**Fix:** SSH to 198.199.80.21, `scp server/proxy.js` → `/opt/peakly-proxy/proxy.js`, `pm2 restart`. See Section 2 for exact commands. ~5 min of Jack's time.

---

### 🟡 P2 — Stale remote branches (28 total, 15 dead claude/*)

**Fix:** See Section 7. `git push origin --delete` loop. 2 min.

### 🟡 P2 — No `loading="lazy"` on card images

**Fix:** See Section 5. Add `loading="lazy"` to 3 non-priority `<img>` tags. 5 min. Next deploy automatically picks it up.

### 🟡 P2 — APNS still broken (Day 122, known, parked)

DER-vs-P1363 JWT signature + HTTP/1.1 `fetch` against HTTP/2-only APNs. Uncommitted fix exists in prior session's working tree (see CLAUDE.md Open #21). Do not wire push until this is fixed.

---

## What Breaks First at Scale

**Open-Meteo direct calls on a cold VPS restart.** Here's the math: 404 venues → 808 upstream Open-Meteo calls per full app load (weather + marine). At 50 venues/batch every 2s, one user triggers ~32s of sequential fetches. With 10 concurrent users on a cold cache, that's potentially 8,080 upstream calls within 60 seconds — well above Open-Meteo's undocumented free-tier rate ceiling (empirically ~100-200 req/min). The VPS shared in-memory cache (N simultaneous users → 1 upstream call per unique coord) prevents this, but it starts cold after every `pm2 restart`. The VPS disk cache fix (Open #23, ~30 lines in `server/proxy.js`) survives restarts and is the actual prevention. Bundle both fixes in the same SSH session as the VPS redeploy. Without this, the first Reddit post that drives 50+ concurrent users will hit rate limits within seconds, breaking weather scores for all of them simultaneously.

---

## Action Items for Jack

| Action | Time | Blocks |
|--------|------|--------|
| **Reply to App Review** (paste `APP_REVIEW_NOTES_SHORT.txt`) | 5 min | App Store approval |
| **VPS redeploy** (SSH + scp + pm2 restart) | 5 min | Two-weekend scoring, iOS, alert deletion |
| **Delete stale branches** (see Section 7) | 2 min | Nothing, hygiene |
