# DevOps Report — 2026-12-12 (YELLOW)

**Status: 🟡 YELLOW — App Review deadline T-1 (Dec 13 TOMORROW). No code ships since PR #27 on Dec 10. All integrity checks green. VPS Day 123. 27 stale remote branches.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy (Jack, SSH). Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 11)

| Item | Dec 11 | Dec 12 (today) |
|------|--------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261210b` | ✅ **`20261210b` — no app.jsx changes since Dec 10 PR #27, stamp is current** |
| app.jsx lines / bytes | 14,444 / 768,547 bytes | ✅ **14,444 / 768,547 bytes — no change** |
| Brace balance | 5824/5824 ✅ | ✅ **5824/5824** |
| Venue count | 404 (134 skiing / 270 beach) | ✅ **404 — no change** |
| Duplicate IDs | 0 ✅ | ✅ **0 — 404 unique IDs** |
| AP_CONTINENT coverage | ✅ CLOSED | ✅ **ALL 165 venue APs covered (283 total keys: both unquoted + quoted-JSON format)** |
| AIRPORT_COORDS coverage | ✅ CLOSED | ✅ **ALL 165 venue APs covered (289 total keys)** |
| BASE_PRICES coverage | ✅ 100% | ✅ **183 destination keys, all 165 venue APs covered** |
| lateSeason venues | 15 ✅ | ✅ **15 (10 compact-format + 5 JSON-format: whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch + snowbird, zermatt, verbier, val-thorens, engelberg)** |
| GEAR_ITEMS | 0 ✅ | ✅ **0** |
| VPS status | Day 122 | 🚨 **Day 123** |
| App Review deadline | T-2 (Dec 13) | 🚨 **T-1 (Dec 13 TOMORROW)** |
| Stale remote branches | 28 | ⚠️ **27** (1 less — cursor/commit-venue-photos-a552 may have been cleaned) |

**Zero regressions since yesterday. All green signals held. Only outstanding P0 is App Review — a Jack-only action, no code required.**

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| app.jsx lines | **14,444** |
| app.jsx bytes | **768,547 bytes (768 KB)** |
| Brace balance | **5824 open / 5824 close ✅** |
| Venue count | **404 (134 skiing / 270 beach) ✅** |
| Duplicate venue IDs | **0 — all 404 IDs unique ✅** |
| `PEAKLY_BUILD` | **`20261210b`** — reflects last app.jsx ship (Dec 10 PR #27). No app.jsx changes today, stamp is correct. |
| `CACHE_NAME` (sw.js) | **`peakly-20261210b`** ✅ — in lockstep |
| `app.jsx?v=` query string | **`?v=20261210b`** ✅ — in lockstep |
| Plausible analytics | ✅ Present, uncommented: `data-domain="j1mmychu.github.io/peakly"` |
| Sentry | ✅ **LIVE** — DSN `9416b032a46681d74645b056fcb08eb7` wired in `index.html:80` and `app.jsx:8` |

### Cache stamp sync check
```
sw.js CACHE_NAME:     peakly-20261210b ✅
app.jsx PEAKLY_BUILD: 20261210b ✅
index.html ?v=:       20261210b ✅
```
All three in lockstep. ✅

### Note on dist/index.html in git
The committed `dist/index.html` references `v=20261031a` (last committed Nov 27 — `ae54156`). This is harmless: `deploy.yml` calls `node scripts/build-web.mjs` which rm-rfs dist/ and rebuilds it from scratch on every push, reading `PEAKLY_BUILD` from `app.jsx` and writing the correct stamp into the new `dist/index.html`. GitHub Pages serves the freshly-built dist/, not the committed snapshot. The committed version is a stale intermediate artifact — it does not affect the live site.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `https://peakly-api.duckdns.org` (HTTPS ✅ — no raw IP reference in client code)

| Check | Result |
|-------|--------|
| Protocol | ✅ HTTPS — `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` (app.jsx:6404) |
| Timeout | ✅ 4s `AbortController` on `fetchTravelpayoutsPrice` (app.jsx:6484–6485) |
| Fallback | ✅ Falls back to `~$X` estimate when proxy fails or returns non-success |
| VPS deployed | 🚨 **Day 123 — `server/proxy.js` committed but not SSH-deployed** |

**VPS undeployed fixes (Day 123, inert on the server since Aug 11 redeploy):**
- `forecast_days` 7→14 (two-weekend scoring silently broken without this)
- `capacitor://localhost` CORS (iOS native calls rejected outright)
- `DELETE` in `Access-Control-Allow-Methods` (alert deletion silently fails — preflight blocks it)
- Rate limiter reads last X-Forwarded-For entry (reading `[0]` lets anyone spoof the IP and balloon `_rateMap`)
- Marine `forecast_days` 7→10

**Fix (Jack, SSH, ~5 min):**
```bash
# From your local machine — /opt/peakly-proxy is NOT a git clone:
scp server/proxy.js root@198.199.80.21:/opt/peakly-proxy/proxy.js
ssh root@198.199.80.21 'pm2 restart peakly-proxy'
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```
Verify: response includes `"forecast_days": 14`.

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo batch size | ✅ 50 venues per 2s batch (rate-limit safe at 1 concurrent user) |
| Venue count | ✅ 404 venues → 808 upstream calls per cold full load (weather + marine) |
| Proxy cache bypass | ⚠️ VPS cache deployed (healthy since Aug 11) but cold after any `pm2 restart` — see Open #23 |
| Free-tier ceiling | ✅ Under ceiling at current <100 MAU, at risk post-launch without warm VPS cache |

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts server token | ✅ **NOT in client** — `TP_MARKER = "710303"` is a public affiliate tag, not a token |
| Supabase anon key | ✅ **Expected public** — Supabase architecture makes the anon key public-safe; RLS gates actual data access. Acknowledged in CLAUDE.md. |
| Supabase service-role key | ✅ Not present anywhere in client code |
| Sentry DSN | ✅ **Intentionally public** — client DSNs only accept inbound events, cannot read data |
| `.gitignore` | ✅ Covers `.env`, `*.pem`, `*.key`, `*.p8`, `*.p12`, `*.mobileprovision` |
| Recent commits for secrets | ✅ No secrets found in log since Dec 10 |
| Travelpayouts token in proxy | ✅ `process.env.TRAVELPAYOUTS_TOKEN` only — server-side, not in any client file |

**No security P0s or P1s.** All credential hygiene correct.

---

## 5. PERFORMANCE ANALYSIS

### JavaScript bundle at load time
| Resource | Size |
|----------|------|
| React 18.3.1 (cdnjs) | ~40 KB gzipped |
| ReactDOM 18.3.1 (cdnjs) | ~130 KB gzipped |
| Babel Standalone 7.24.7 | ~350 KB gzipped (**dev path only** — stripped in production build) |
| app.jsx (source, transpiled in-browser) | **768 KB raw → ~300 KB gzipped (dev path)** |
| **Production path (dist/app.min.js)** | **~439 KB minified, Babel stripped. No in-browser transpile.** ✅ |

**Largest bottleneck: direct Open-Meteo cold load.** 404 venues → 808 upstream calls, 50/batch every 2s = ~32s until all cards have live scores. Users get score-50 estimates immediately (UI renders fine), but card shimmer flickers for up to 30s on slow connections. The 5s fare cap (PR #26) correctly masks fare loading. VPS weather cache prevents this for warm-cache hits.

### Image lazy loading (P2, unresolved from Dec 10)
```
<img> tags in app.jsx: 9 total
  loading="lazy": 0  ← P2 — same as yesterday
  decoding="async": 9 ✅
```

**Fix (P2, 5 min):**
```jsx
// 3 non-priority card <img> tags in ListingCard / FeaturedCard / CompactCard
// Before:
<img src={...} alt={...} decoding="async" fetchPriority={priority ? "high" : "auto"} ...>
// After:
<img src={...} alt={...} decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} ...>
```
**Ship this next time app.jsx is touched anyway** — no standalone commit needed.

### CDN dependency versions
| Library | Version | Status |
|---------|---------|--------|
| React | 18.3.1 | ✅ Current stable |
| ReactDOM | 18.3.1 | ✅ Current stable |
| Babel Standalone | 7.24.7 | ✅ Dev-only in production |
| Supabase JS | 2.106.2 | ✅ Recent |

No CDN version updates needed.

---

## 6. COST ESTIMATE

| MAU | Infrastructure | Notes |
|-----|---------------|-------|
| Current (<100) | **$6/mo** | DO $6 droplet + Pages free + Supabase free + Open-Meteo free |
| 1K MAU | **$6/mo** | Free tiers hold with VPS cache deployed |
| 10K MAU | **$18–24/mo** | DO $12 upgrade, Supabase Pro $25/mo or stay free, Open-Meteo commercial $29/mo |
| 100K MAU | **$120–180/mo** | DO $48 (4GB), Supabase Pro $25, Open-Meteo $29, Plausible Business $19, Sentry Team $26 |

**Cost optimization available now:** Zero. Stack is optimal for sub-1K MAU. VPS redeploy (Open #19) unlocks shared weather cache = Reddit-spike protection at $0 extra cost.

---

## 7. STALE REMOTE BRANCHES

```
Total remote branches (non-main): 27
  claude/*: 15  — all exploratory/abandoned, all stale
  cursor/*: 8   — most merged, stale
  others:   4   (fix-appjsx-final, restore-appjsx, test-small, master)
```

**Cleanup command (Jack, one-paste, ~2 min):**
```bash
# Delete all claude/* remote branches:
git branch -r | grep "origin/claude/" | sed 's|origin/||' | xargs -I{} git push origin --delete {}

# Delete merged cursor/* branches (verify PRs #24-#27 all merged first):
git branch -r | grep "origin/cursor/" | sed 's|origin/||' | xargs -I{} git push origin --delete {}
```

---

## Issues by Priority

### 🚨 P0 — App Review Deadline: T-1 (Dec 13 TOMORROW)

Submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e`, Guideline 2.1. Reply due Dec 13.

**This is not a code problem.** Paste `docs/APP_REVIEW_NOTES_SHORT.txt` into App Store Connect → reply field on that submission. Attach the screen recording per `docs/APP_REVIEW_NOTES.md` shot list.

Time to fix: **10 minutes of Jack's time.** Zero commits required.

If this window closes without a reply, Apple auto-closes the submission. Re-queue in January. That's a full ski-peak-season miss.

---

### 🔴 P1 — VPS Day 123 (pre-traffic gate)

Same finding since Day 1. proxy.js changes committed Aug 11. Never deployed. Two-weekend scoring dead. iOS CORS blocked. Alert deletion broken. Rate limiter spoofable.

**Fix:** SSH → scp → pm2 restart. See Section 2 for exact commands. ~5 min.

---

### 🟡 P2 — Stale remote branches (27 total, 15 dead claude/*)

**Fix:** See Section 7. `git push origin --delete` loop. 2 min.

### 🟡 P2 — No `loading="lazy"` on card images

**Fix:** Add `loading="lazy"` to 3 non-priority `<img>` tags on next app.jsx touch. 5 min.

### 🟡 P2 — APNS still broken (Day 123, parked in known-skipped)

DER-vs-P1363 JWT signature + HTTP/1.1 `fetch` against HTTP/2-only APNs. Do not wire push until fixed. Uncommitted fix exists per CLAUDE.md Open #21 (prior session's working tree).

### 🟡 P2 — Supabase delete-account SQL not deployed

`server/sql/delete-account.sql` committed. Needs one-time paste into Supabase SQL editor to activate. App Store Guideline 5.1.1(v). Client shows graceful fallback until deployed.

---

## What Breaks First at Scale

**Open-Meteo cold-cache burst on first Reddit post.** The math: 404 venues × 2 endpoints = 808 upstream Open-Meteo calls per full app load. At 50/batch every 2s, one cold cache takes ~32s to warm. Twenty concurrent users on a cold cache (plausible during a Reddit post) = up to 16,160 upstream calls within 60 seconds — far above Open-Meteo's undocumented free-tier ceiling (~100–200 req/min). The VPS shared in-memory cache (N simultaneous users → 1 upstream call per unique coord) prevents this, but it starts cold after every `pm2 restart` and that's exactly what the VPS redeploy (Open #19) will trigger. The disk-persistence fix (Open #23, ~30 lines in `server/proxy.js`) survives restarts and is the actual fix. Bundle both in the same SSH session. Without this, the first meaningful traffic event that follows a VPS restart will hit Open-Meteo rate limits within seconds, breaking weather scores for all concurrent users simultaneously and silently.

---

## Action Items for Jack

| Action | Time | Blocks |
|--------|------|--------|
| **Reply to App Review** (paste `docs/APP_REVIEW_NOTES_SHORT.txt` + attach recording) | 10 min | App Store approval — DEADLINE TOMORROW |
| **VPS redeploy** (SSH + scp + pm2 restart) | 5 min | Two-weekend scoring, iOS native, alert deletion |
| **Delete stale branches** | 2 min | Nothing, hygiene |
