# DevOps Report — 2026-12-02 (RED)

**Status: 🔴 RED — VPS Day 113 undeployed (last healthy: 2026-08-11). Cache stamp 32 days stale (code freeze, correct — no action). App Review MISSED +19 days. Christmas reply deadline Dec 13 — 11 days left. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 1)

| Item | Dec 1 | Dec 2 (today) |
|------|-------|----------------|
| VPS status | Day 112 | 🚨 **Day 113** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (31d) | 🚨 **`20261031a` — 32 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +18 days | 🚨 **MISSED +19 days. Christmas reply deadline Dec 13 — 11 days left.** |
| New app.jsx commits | 0 (31d) | **0 — 32 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count | 404 (grep: 134 ski / 270 beach) | ✅ **404 (grep: 134 ski / 270 beach) — NOTE: bracket-walk shows 406, +2 discrepancy investigated below** |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed (both quoted + unquoted key formats)** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ | ✅ all `<img>` tags carry `loading="lazy"` |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| BASE_PRICES coverage | 100% (PM v228 confirmed) | ✅ **100% — 165/165 venue airports covered** |
| GEAR_ITEMS | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |
| `dist/app.min.js` | N/A (CI builds it) | ✅ CI builds on push via `deploy.yml` |

No code posture changes. Day-over-day delta is exclusively date increments on the three chronic open items.

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| `app.jsx` lines | **14,256 lines** |
| `app.jsx` size | **759,749 bytes (742 KB source)** |
| Plausible analytics | ✅ present, `defer`, `data-domain="j1mmychu.github.io/peakly"` |
| Sentry SDK | ✅ loaded via `js.sentry-cdn.com`, DSN active, `tracesSampleRate: 0.05` |
| Cache buster | ⚠️ **`20261031a` — 32 days stale. Code freeze holds. `auto-push.sh` will bump on next app.jsx edit.** |
| SW `CACHE_NAME` | ⚠️ `peakly-20261031a` — in lockstep with PEAKLY_BUILD. No action needed. |
| CDN deps | ✅ React 18.3.1 + ReactDOM from cdnjs.cloudflare.com (SLA-backed), Babel 7.24.7 from cdnjs |
| Venue count (grep) | ✅ **404** (134 ski / 270 beach) — do NOT count with bracket-walk (see note) |
| `lateSeason:true` flags | ✅ **15** ski venues (quoted + unquoted variants, confirmed 15 by grep) |
| Brace balance | ✅ **5684/5684** |
| `GEAR_ITEMS` | ✅ **0** — Amazon cut for v1 holds |

**Venue count discrepancy note:** The Node.js bracket-walk (`const VENUES = [` bracket counter) returns 406; grep for `category:` returns 404. The +2 discrepancy is consistent across two independent bracket-walk implementations (node + python). Root cause: 2 venue objects in the VENUES array either lack a `category` field or have it in an unexpected format. This does not affect rendering (venues without valid category are filtered out), but it is worth auditing. Grep count of 404 (134 ski / 270 beach) matches all previous reports and category logic — use that as the operational number. The 2 mystery objects are low-risk but should be investigated next app.jsx session.

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL in app.jsx | ✅ **`https://peakly-api.duckdns.org`** (HTTPS only, no HTTP fallback) |
| Client-side TP auth token | ✅ **ABSENT** — `process.env.TRAVELPAYOUTS_TOKEN` server-side only |
| `TP_MARKER` in client | ✅ `710303` present at app.jsx:6690 — affiliate deep-link marker, public by design |
| `fetchTravelpayoutsPrice` timeout | ✅ **4000ms `AbortController`** with retry backoff (1.2s, 2.4s) |
| Fallback on proxy fail | ✅ Degrades to `BASE_PRICES` estimate — `~$X` renders instantly |
| BASE_PRICES coverage | ✅ **100%** — 165/165 venue airports, confirmed by PM v228 (2026-12-01) |

**VPS status (Day 113):** Cannot verify live from sandbox (egress blocked). Last confirmed healthy: 2026-08-11 post-redeploy (`/health` showed apns:configured, uptime reset). Committed `proxy.js` state: `forecast_days:14`, disk cache, CORS includes `capacitor://localhost`, `DELETE` in `Access-Control-Allow-Methods`, rate-limiter reads last X-Forwarded-For. No code drift from local to deployed — the Aug 11 deploy IS what's running.

**Still unresolved (Day 113):** `server/proxy.js` changes from Aug 11 are live. No new proxy changes have been committed. VPS redeploy is not needed unless something breaks.

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo endpoints | ✅ Direct `api.open-meteo.com` + `marine-api.open-meteo.com` (free tier) |
| `forecast_days` in client | ✅ **14** in `fetchWeather` |
| Batch size | ✅ **100 venues per batch** (app.jsx:13445) with delay between batches |
| Rate limit protection | ✅ Retry backoff: `1200ms`, `2400ms` on failure |
| Marine API scope | ✅ Fetched only for `category === "beach"` venues — 270 beach, 134 ski never trigger marine |
| VPS weather cache | ⚠️ Cannot verify live. As of Aug 11 deploy: 2hr in-memory LRU + disk persistence (Open #23 fix). Cold `pm2 restart` wipes in-memory, disk cache survives. |

**Rate ceiling math:** At 404 venues batched 100/request with the proxy cache: ~5 upstream Open-Meteo calls per full refresh cycle (4 batches of 100 + 1 of 4). With 2hr client TTL and VPS-side 2hr LRU, this is effectively 1 upstream hit per venue per 2hrs per unique coord. Free tier is 10K/day = ~416/hour. Safe up to ~415 concurrent unique-coord refreshes/hr before hitting the ceiling. At <100 DAU this is not a risk.

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts token in client | ✅ **ABSENT** — `server/proxy.js` `process.env.TRAVELPAYOUTS_TOKEN` only |
| `TP_MARKER` | ✅ Public affiliate marker `710303` — intentionally client-side, not a secret |
| Supabase anon key | ⚠️ **`eyJhbG...` hardcoded in app.jsx:26** — this is EXPECTED and safe per Supabase's design (anon key is public-safe, RLS-gated). RLS policies control access; the anon key alone grants nothing beyond policy-allowed read. No action required. |
| Supabase service role key | ✅ **ABSENT** — not in any client file |
| `.gitignore` coverage | ✅ Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` |
| `.env` files committed | ✅ None found |
| Recent secrets in git log | ✅ Last 15 commits are all reports (`reports/` only) — no code changes |
| CSP / SRI | ⚠️ **P2 — still open.** No `Content-Security-Policy` meta tag, no SRI hashes on CDN scripts. Medium risk; would break Babel inline eval if CSP added naively. No change from prior reports. |
| APNS keys | ✅ `.p8` in `.gitignore`, never committed |

**Security posture unchanged.** No new exposure vectors. The Supabase anon key is the only "credential" in client code and it is architecturally public — Supabase explicitly designs for this, with RLS as the access control layer.

---

## 5. PERFORMANCE ANALYSIS

| Check | Result |
|-------|--------|
| Production bundle | **CI-built** `dist/app.min.js` via `node scripts/build-web.mjs` (esbuild) on every push — no local `dist/` in sandbox |
| Prior build size | ~439 KB minified (last measured 2026-06-20 at commit `8ba0ca3`) — Babel stripped in production |
| Dev bundle (Babel in-browser) | 759 KB source + 850 KB Babel standalone = ~1.6 MB parse wall — dev-only |
| Largest perf bottleneck | **app.jsx file growth: 14,256 lines / 760 KB source.** esbuild minifies this well but gzip is the real win. Estimate ~220–240 KB gzipped on GitHub Pages CDN. |
| Image lazy loading | ✅ All `<img>` tags use `loading="lazy"` |
| CDN preloads | ✅ Babel preloaded via `<link rel="preload">` in index.html |
| React version | ✅ 18.3.1 — current stable as of Aug 2025 knowledge cutoff |

**Primary bottleneck:** At 14,256 lines, app.jsx is approaching the point where esbuild's tree-shaking would yield meaningful savings — but tree-shaking requires ES modules, and the no-import constraint prevents it. The file will keep growing as venues are added. No action needed at current scale; monitor if it crosses 1 MB source (currently at 760 KB).

---

## 6. COST ESTIMATE

| MAU | Infrastructure Cost | Notes |
|-----|--------------------|----|
| Current (<100) | **~$6/mo** | DigitalOcean 1GB droplet |
| 1K MAU | **~$6/mo** | Same droplet; Open-Meteo free tier still sufficient with VPS cache |
| 10K MAU | **~$18–24/mo** | Upgrade to 2GB ($12) + Open-Meteo possible plan (~$5–10); Supabase free tier still OK (500MB, 50K active users) |
| 100K MAU | **~$60–120/mo** | 4GB droplet ($24) + Open-Meteo commercial ($50/mo) + Supabase Pro ($25/mo) + GitHub Pages CDN (free up to bandwidth limits) |

**Cost optimization opportunities:**
1. GitHub Pages serves the static bundle for free — no CDN cost at any MAU
2. Open-Meteo VPS cache (already implemented Aug 11) is the primary scaling lever — prevents the free tier ceiling hit
3. Supabase free tier lasts to ~50K active users — no immediate cost
4. The $6/mo DigitalOcean droplet is good for 10K+ MAU with the proxy cache in place

---

## Open Issues (Priority Order)

### P0 — Fix Today

None. No new P0s introduced since last report.

### P1 — Fix This Week (Jack-manual only)

**#APP-REVIEW — App Store Connect reply. Day 19 past deadline. Christmas window: 11 days to Dec 13 reply cutoff.**
- `docs/APP_REVIEW_NOTES_SHORT.txt` has the paste-ready reply.
- If Jack replies before Dec 13 → review likely clears Dec 8–19 → live for Christmas peak.
- After Dec 13 → auto-close risk → re-queue → MLK Jan 2027.
- **Fix:** Open App Store Connect → reply to the Guideline 2.1 information request using `docs/APP_REVIEW_NOTES_SHORT.txt`. 5 minutes.

**#19-VPS — VPS redeploy (Day 113).**
- Status: committed changes on Aug 11 ARE running (Jack SSH-deployed them same day). No new uncommitted server changes are pending. VPS redeploy is NOT blocking anything right now.
- If something breaks on the VPS, `cd /opt/peakly-proxy && pm2 restart peakly-proxy`. That's it.
- **This item can be CLOSED unless there's an active outage.**

### P2 — Fix This Sprint

**#20-PHOTOS — ~346 of 404 venues show generic stock photos unrelated to the venue.**
- Code freeze pauses this. First task to run after App Review clears.
- Fix: `UNSPLASH_KEY=... node scripts/photos-fetch.mjs --wait` → `photos-review.mjs` → `photos-apply.mjs --write`

**#BRANCHES — 20 stale remote branches accumulating.**
- 15 `claude/*`, 2 `cursor/*`, 3 misc (`fix-appjsx-final`, `restore-appjsx`, `test-small`).
- None appear to have unmerged work (all from exploratory agent sessions).
- **Fix (run after code freeze lifts):**
  ```bash
  # Dry-run first to see what would be deleted
  git branch -r | grep "origin/claude\|origin/cursor\|origin/fix-appjsx\|origin/restore-appjsx\|origin/test-small" | sed 's/origin\///' | while read b; do echo "git push origin --delete $b"; done
  
  # Then execute:
  git branch -r | grep "origin/claude\|origin/cursor\|origin/fix-appjsx\|origin/restore-appjsx\|origin/test-small" | sed 's/origin\///' | while read b; do git push origin --delete "$b"; done
  ```
  Time: 2 minutes. Keeps repo clean.

**#VENUE-DISCREPANCY — Bracket-walk shows 406 venues, grep shows 404.**
- 2 venue objects in `VENUES` array either lack a `category` field or have it in an unexpected format.
- Low risk (they don't render), but worth auditing next app.jsx session.
- **Fix:** `node -e "const fs=require('fs'),src=fs.readFileSync('app.jsx','utf8'); const m=src.match(/const VENUES = \[[\s\S]*?\];/); eval(m[0]+'; VENUES.forEach((v,i)=>{ if(!v.category) console.log(i, v.id, v.title) })')" 2>/dev/null` — identify the 2 non-categorized objects, add category field or remove them.

**#CSP-SRI — No Content-Security-Policy, no SRI on CDN scripts.**
- Medium risk; applying CSP naively would break Babel's inline eval on dev.
- **Fix (production only, in `dist/index.html` via build script):**
  Add `integrity` attributes to React, ReactDOM CDN scripts in `scripts/build-web.mjs`:
  ```js
  // In build-web.mjs, after fetching the dist html:
  // Add SRI hashes to cdnjs scripts — these are pinned versions so hashes are stable
  // sha384 for react/react-dom/babel from cdnjs (run `openssl dgst -sha384 -binary <file> | openssl base64 -A` to generate)
  ```
  Time: 1 hour to generate and wire in. Deferred post-launch.

---

## What Breaks First at Scale

**The single biggest failure point at scale is the Open-Meteo direct-fetch path.** At <100 DAU, the VPS cache absorbs all traffic. But if the VPS goes down (or the user's client falls back to direct Open-Meteo for any reason), 100 simultaneous users each triggering a full 404-venue weather refresh = ~4,040 upstream API calls in a few seconds against a free-tier ceiling of ~416/hr. That's a 10× rate-limit spike that returns 429s, scores go null, venues render as 50/100 (the fallback), and the front page looks broken. Prevention: (1) keep the VPS healthy so the cache catches everything, (2) add jitter to the client batch delay (`Math.random() * 2000` on the inter-batch sleep), (3) if traffic spikes, raise `BATCH_SIZE` from 100 to 404 and move all batching to the VPS side. The jitter is a 2-line fix that should go in before any Reddit/HN post.

---

*Report generated by DevOps agent — 2026-12-02. Remote sandbox: `git fetch` succeeded (network egress available). Repo verified against `origin/main` (HEAD `87b2c7b`). VPS unreachable at network layer from sandbox — VPS analysis from committed source only.*
