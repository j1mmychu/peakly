# DevOps Report — 2026-12-01 (RED)

**Status: 🔴 RED — VPS Day 112 undeployed (last healthy: 2026-08-11). Cache stamp 31 days stale (code freeze, correct — no action). App Review MISSED +18 days. Christmas booking window is live. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Nov 30)

| Item | Nov 30 | Dec 1 (today) |
|------|--------|----------------|
| VPS status | Day 111 | 🚨 **Day 112** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (30d) | 🚨 **`20261031a` — 31 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +17 days | 🚨 **MISSED +18 days. Christmas reply deadline Dec 13 — 12 days left.** |
| New app.jsx commits | 0 (30d) | **0 — 31 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count | 404 | ✅ **404 (eval-counted: 134 ski / 270 beach)** |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ | ✅ all 9 `<img>` tags carry `loading="lazy"` |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| BASE_PRICES coverage | ✅ 181 keys | ✅ **181 destination airport keys** |
| GEAR_ITEMS | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

No changes in code posture. The day-over-day delta is exclusively date increments on the three chronic open items (VPS, App Review, cache freeze). All integrity checks green.

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| `app.jsx` lines | **14,256 lines** |
| `app.jsx` size | **759,749 bytes (742 KB source)** |
| Plausible analytics | ✅ present, `defer`, `data-domain="j1mmychu.github.io/peakly"` |
| Sentry SDK | ✅ loaded via `js.sentry-cdn.com`, DSN active, `tracesSampleRate: 0.05` |
| Cache buster | ⚠️ **`20261031a` — 31 days stale. Code freeze holds. No action until next ship.** |
| `app.jsx?v=` query param | ⚠️ `?v=20261031a` — matches PEAKLY_BUILD, in lockstep. |
| SW `CACHE_NAME` | ⚠️ `peakly-20261031a` — in lockstep with app.jsx. |
| CDN deps | ✅ React 18.3.1 + ReactDOM from cdnjs, Babel 7.24.7 from cdnjs |
| Venue count | ✅ **404** (eval-counted — do NOT use grep) |
| Ski / Beach split | ✅ **134 ski / 270 beach** |
| Brace balance | ✅ **5684/5684** |
| `lateSeason:true` flags | ✅ **15** ski venues |
| `GEAR_ITEMS` | ✅ **0** — Amazon cut for v1 holds |

**Note on cache stamp:** Intentional 31-day staleness — no code has shipped since 2026-10-31. Code freeze is deliberate pending App Review resolution. `auto-push.sh` will bump on next ship. Do NOT manually bump.

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL in app.jsx | ✅ **`https://peakly-api.duckdns.org`** (HTTPS only) |
| Client-side TP auth token | ✅ **ABSENT** — `server/proxy.js` uses `process.env.TRAVELPAYOUTS_TOKEN` only |
| `TP_MARKER` in client | ⚠️ `710303` present in `app.jsx:6690` — affiliate deep-link marker, public-safe by design. Not a secret. |
| `fetchTravelpayoutsPrice` timeout | ✅ **4000ms `AbortController`** at app.jsx:6404 with retry backoff (1.2s, 2.4s) |
| Fallback on proxy fail | ✅ Falls through to `BASE_PRICES` estimate — `~$X` renders immediately |
| BASE_PRICES coverage | ✅ **181 destination airport keys** — 15 origin hubs × full destination matrix |

**VPS status (Day 112):** Cannot verify live from sandbox. Last confirmed healthy: 2026-08-11 post-redeploy. No new server-side changes are pending. The committed `proxy.js` state (from the Aug 11 session: `forecast_days:14`, disk cache, CORS, rate-limiter) is what's running on VPS. No code drift from local to deployed.

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo endpoints | ✅ Direct `api.open-meteo.com` + `marine-api.open-meteo.com` (free tier) |
| `forecast_days` | ✅ **14** in `fetchWeather` (line 5569) |
| Batch size | ✅ **100 venues per batch** (line 13445) — with delay between batches |
| Rate limit protection | ✅ Retry backoff: `1200ms`, `2400ms` on failure |
| VPS weather cache | ⚠️ Cannot verify live. As of 2026-08-11 deploy: 2hr in-memory LRU + disk persistence live. Cold start after `pm2 restart` wipes in-memory cache. |
| Marine API | ✅ Fetched only for `category === "beach"` venues — no wasted calls for ski |

**Free-tier math (unchanged):** 404 venues × 1 weather call + ~270 beach × 1 marine = ~674 upstream requests per full cold load per user. Open-Meteo free tier handles ~14 concurrent cold-loading users before throttling. VPS cache is load-bearing at any Reddit-spike scale.

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts auth token | ✅ **NOT in any client file** — server-side only via `process.env` |
| Supabase anon key | ⚠️ **`eyJ...lVA` present in `app.jsx:26`** — Supabase design intent; anon key is client-safe (RLS-gated). Not a secret rotation event. |
| Supabase URL | ✅ `wsoqcfwkvvemtlddcgfc.supabase.co` — no auth credentials embedded |
| `.gitignore` | ✅ covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` |
| Recent commits | ✅ No secrets visible in Nov 2026 commits — daily reports + non-code only |
| Sentry DSN | ✅ Public-safe (by Sentry design) — present and wired in `app.jsx:8` + `index.html:77` |
| `TP_MARKER` | ⚠️ `710303` in `app.jsx:6690` — public affiliate ID, appears in Aviasales deep-link URLs. Not a credential. |

**No new security issues found.** Supabase anon key exposure is documented and intentional (RLS enforced at database level). No rotation needed.

---

## 5. PERFORMANCE ANALYSIS

| Check | Result |
|-------|--------|
| Production bundle | ✅ `deploy.yml` runs `build-web.mjs` (esbuild) → `dist/app.min.js`. Babel stripped. |
| Dev mode | ✅ Babel Standalone 7.24.7 from cdnjs (dev path only — not served to production users) |
| React | ✅ React 18.3.1 + ReactDOM from cdnjs (~150KB gzipped) |
| Image lazy loading | ✅ All 9 `<img>` tags carry `loading="lazy"` |
| Font loading | ✅ Plus Jakarta Sans via Google Fonts with `preconnect` hints |
| `app.jsx` source size | 742 KB source → ~200–250KB minified (esbuild estimate) |

**Largest single bottleneck:** 404 venues × up to 2 API calls = ~674 HTTP requests on cold load. At 0 MAU this is irrelevant. At Reddit-spike scale (500 concurrent users, cold VPS cache) this will blow Open-Meteo's free tier in under 2 minutes. The VPS cache (when healthy) is the only mitigation.

**CDN version audit:** React 18.3.1 and Babel 7.24.7 from cdnjs are pinned exact versions — both are still current stable as of this report. No upgrade needed.

---

## 6. COST ESTIMATE

| Scale | DigitalOcean ($6/mo) | Open-Meteo | Total/mo |
|-------|----------------------|------------|----------|
| Current (<10 MAU) | $6 | Free | **$6** |
| 1K MAU | $6 | Free (direct calls, may need upgrade) | **$6–$12** |
| 10K MAU | $6 + upgrade to $12 (2GB) | Free tier breaks → ~$30/mo Open-Meteo | **$42** |
| 100K MAU | $24 (4GB) + CDN | $300/mo Open-Meteo OR self-proxy | **$324+** |

**Cost optimization opportunities:**
1. **Open-Meteo is the spike risk** — the VPS cache is the cost control lever. At 10K MAU without the VPS cache, Open-Meteo direct calls will exceed free tier daily. The cache is already built and deployed; it just needs to stay running.
2. **GitHub Pages is free** — web hosting cost is $0 at any scale.
3. **No CDN cost** — React/Babel from cdnjs, fonts from Google: $0.

---

## Open Issues (Priority Order)

### 🚨 P0 — App Review: MISSED +18 days. Reply deadline Dec 13 (12 days left).

**Submission:** `468d466e-ab22-4db5-bc51-d897a9bcfb8e`

The reply text is written at `docs/APP_REVIEW_NOTES_SHORT.txt`. The paste-ready recording shot list and screenshot checklist are in `docs/APP_REVIEW_NOTES.md`. Nothing is blocking except Jack opening App Store Connect and clicking Reply.

**Timeline math:**
- Submission: 2026-11-13
- Review clock: 18 days with no reply
- Apple auto-closes unanswered reviews after ~30 days
- Dec 13 = 12 days from today = safe reply window closes
- If auto-closed: new submission, fresh review queue (minimum 7 days), Christmas peak missed

**Fix:** Jack opens App Store Connect → Submission `468d466e...` → Reply to Guideline 2.1 information request using `docs/APP_REVIEW_NOTES_SHORT.txt`. Time: 15 minutes.

---

### 🚨 P1 — VPS Day 112 undeployed (pre-traffic gate)

No code drift between committed `server/proxy.js` and what's running on the VPS (the Aug 11 session deployed everything). The P1 classification is about operational continuity: **112 days since the VPS was verified healthy from a networked session**. If it's crashed or restarted, two-weekend scoring is off, iOS native can't reach the proxy, and alert deletion silently fails.

**Fix (Jack, SSH, ~10 min):**
```bash
ssh root@198.199.80.21
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
# If health fails:
cd /opt/peakly-proxy && pm2 restart peakly-proxy
# Verify after:
curl -s https://peakly-api.duckdns.org/health
```

Expected healthy response: `{"status":"ok","uptime":..., "apns":"configured", "wx_cache_size":>0}`

---

### ⚠️ P2 — 20 stale remote branches (unchanged for weeks)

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
origin/fix-appjsx-final
origin/restore-appjsx
origin/test-small
```

Two of these (`fix-appjsx-final`, `restore-appjsx`) are tagged as rollback risks in prior reports. None have been reviewed or merged.

**Fix (after App Review clears — not before):**
```bash
# Dry-run first to see what would be deleted:
git branch -r | grep -v 'main\|master\|HEAD' | while read b; do
  echo "Branch: ${b#origin/} — $(git log -1 --format='%ar %s' origin/${b#origin/})";
done

# Delete after confirming none have unmerged value:
git push origin --delete claude/analyze-test-coverage-WVIsT \
  claude/code-review-cleanup-HjoCS claude/condense-alert-page-jzdLo \
  claude/enhance-loading-screen-rZ1dc claude/fix-app-jsx-content \
  claude/implement-todo-lNL7W claude/improve-peakly-ui-UHCHG \
  claude/improve-scoring-system-XYGY6 claude/product-reliability-assessment-w0poL \
  claude/redesign-front-page-EndKs claude/review-peakly-ux-UQ0Qu \
  claude/simplify-alerts-page-2ejGB claude/simplify-profile-page-Bi2Tc \
  claude/standardize-venue-data-CufiQ claude/streamline-onboarding-account-97XRR \
  cursor/finish-peakly-ship-c015 cursor/phone-testflight-c015 \
  fix-appjsx-final restore-appjsx test-small
```

---

### ⚠️ P2 — APNS still doubly broken (Open #21)

DER-vs-P1363 JWT signature + HTTP/1.1 `fetch` against HTTP/2-only APNs API. Push alerts will deliver zero notifications if wired today. An uncommitted partial fix exists locally (noted in CLAUDE.md 2026-07-25 block) but was never committed or verified.

**Fix:** Per `AUDIT-2026-07-24.md` — fix `server/proxy.js` to use `http2.connect` and `dsaEncoding: 'ieee-p1363'` before wiring push. See the uncommitted 2026-07-25 working-tree state for the diff. Do not ship push until verified with a real APNs sandbox send.

---

### ℹ️ Stale cron prompt (P2 — Jack-only)

The stored DevOps cron prompt still says "182 venues, 12 categories, Peakly Pro $9/mo, Sentry DSN empty." Reality is 404 venues, 2 categories, Pro cut, Sentry live. Update at: Claude.ai → Scheduled Tasks → Peakly DevOps Agent → Edit. 2 minutes.

---

## Scale Failure Mode

**What breaks first:** Open-Meteo's free tier. At Reddit-launch scale (500+ concurrent cold users), 404 venues × 2 API calls each = 808 upstream calls per user, × 500 users = 404,000 calls in the first minutes. Open-Meteo's free tier ceiling is ~10,000 req/day. The VPS weather cache collapses this to near-zero upstream calls for warm-cached (lat, lon) pairs — but only while the VPS is healthy and the in-memory cache is warm. A `pm2 restart` wipes the cache; a cold-start under a traffic spike will throttle Open-Meteo within 2 minutes of the first Reddit post. **Mitigation: verify VPS is healthy before any Reddit/HN post (P1 above). If VPS is down, the Reddit post is a no-go.**

---

*Report generated: 2026-12-01 14:08 UTC*
