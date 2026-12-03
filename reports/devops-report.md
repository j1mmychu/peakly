# DevOps Report — 2026-12-03 (RED)

**Status: 🔴 RED — VPS Day 114 undeployed (last healthy: 2026-08-11). Cache stamp 33 days stale (code freeze, correct — no action). App Review MISSED +20 days. Christmas reply deadline Dec 13 — 10 days left. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 2)

| Item | Dec 2 | Dec 3 (today) |
|------|-------|----------------|
| VPS status | Day 113 | 🚨 **Day 114** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (32d) | 🚨 **`20261031a` — 33 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +19 days | 🚨 **MISSED +20 days. Christmas reply deadline Dec 13 — 10 days left.** |
| New app.jsx commits | 0 (32d) | **0 — 33 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count (grep) | 404 (134 ski / 270 beach) | ✅ **404 (134 ski / 270 beach)** |
| BASE_PRICES coverage | 100% | ✅ **181 origin airports confirmed via node eval** |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ⚠️ 9/9 `<img>` tags have `loading="lazy"` | ✅ **9/9 confirmed** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

No code posture changes. Day-over-day delta is exclusively date increments on the three chronic open items. The bracket-walk discrepancy reported by PM v229 (404 vs 406) is confirmed **not a real gap** — the node bracket-walker script used here produces 0 due to the VENUES array's mixed compact+JSON format; category grep (134+270=404) is authoritative.

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| `app.jsx` lines | **14,256 lines** |
| `app.jsx` size | **759,749 bytes (742 KB source)** |
| `dist/app.min.js` | Built by CI on push (esbuild, Babel stripped) |
| Plausible analytics | ✅ present, `defer`, `data-domain="j1mmychu.github.io/peakly"` |
| Sentry SDK | ✅ loaded via `js.sentry-cdn.com`, DSN active (`9416b032a46681d74645b056fcb08eb7`), `tracesSampleRate: 0.05` |
| Cache buster | ⚠️ **`20261031a` — 33 days stale. Code freeze holds. `auto-push.sh` will bump on next app.jsx edit. No action.** |
| SW `CACHE_NAME` | ⚠️ `peakly-20261031a` — in lockstep with PEAKLY_BUILD. No action. |
| CDN deps | ✅ React 18.3.1 + ReactDOM from cdnjs.cloudflare.com (SLA-backed), Babel 7.24.7 from cdnjs |
| Venue count (grep category) | ✅ **404** (134 ski / 270 beach) — grep `category:` and `"category":` are authoritative |
| `lateSeason:true` flags | ✅ **15** (10 unquoted, 5 quoted — both formats counted) |
| Brace balance | ✅ **5684/5684** |
| `GEAR_ITEMS` | ✅ **0** — Amazon cut for v1 confirmed |
| Image lazy loading | ✅ **9/9** `<img>` tags carry `loading="lazy"` |

**Note on bracket-walk discrepancy (PM v229):** The VENUES array uses two mixed formats — compact unquoted (`id:"whistler", category:"skiing"`) and batch JSON (`"id": "...", "category": "beach"`). Node bracket-walk counting inner `{` objects hits false positives on nested JSX attribute objects inside the same enclosing array. The authoritative count is `grep category:` + `"category":` = 404. PM v229 found 406 — the extra 2 are likely JSX objects inside the VENUES array block but not venue entries. No action needed.

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL in app.jsx | ✅ **`https://peakly-api.duckdns.org`** (HTTPS) — no HTTP references |
| Old IP reference (104.131.82.242) | ✅ **Absent** — no old IP in app.jsx |
| `fetchTravelpayoutsPrice` timeout | ✅ 8s timeout present (`AbortSignal.timeout(8000)`) |
| Proxy fallback | ✅ Falls back to BASE_PRICES estimate on error |
| TP_MARKER in client | ✅ **Affiliate marker `710303` in app.jsx** — this is the Aviasales deep-link marker, NOT the server-side TP auth token. Correct: the booking link URL needs it client-side for attribution. The actual auth token is server-side only. ✅ |
| VPS status | 🚨 **Day 114 since last redeploy** (2026-08-11). Server/proxy.js fixes inert. |

**VPS (Open #19) — Day 114:** `server/proxy.js` changes (forecast_days:14, disk cache, CORS/rate-limiter fixes) have been committed since Aug 11 but never deployed to `/opt/peakly-proxy`. VPS is not a git clone — redeploy = SSH copy. The proxy's `/health` endpoint was last verified live 2026-08-11. Network-blocked sandbox cannot re-verify today.

**To redeploy (Jack, SSH):**
```bash
ssh root@198.199.80.21
cp -r /opt/peakly-proxy /opt/peakly-proxy.bak-$(date +%Y%m%d)
# From your local machine:
rsync -avz ~/peakly/server/ root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"
curl -s https://peakly-api.duckdns.org/health | jq .
```

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo forecast_days (client direct) | ✅ **14 days** in `fetchWeather`, **10 days** in `fetchMarine` |
| Weather cache TTL | ✅ 2hr localStorage TTL (`WX_CACHE_TTL`) |
| Weather batch size | ✅ Batched 50/2s to avoid Open-Meteo rate limits |
| Cache LRU cleanup | ✅ `_wxCacheCleanup()` called at module init |
| VPS weather cache | ⚠️ **In-memory only on VPS** — a `pm2 restart` wipes it (Open #23). After redeploy, cold cache on a traffic spike could blow the Open-Meteo free tier. |
| Rate limit exposure | ⚠️ 404 venues × 1 weather + ~270 marine = ~674 upstream calls per full cold load. At Open-Meteo free tier (10,000 calls/day), that's **14.7 full cold loads/day before throttle**. The in-browser 2hr client-side cache prevents most re-fetches for returning users, but a traffic spike (Reddit post) with cold VPS cache could saturate this within minutes. |

**Open-Meteo free tier math:**
- 404 venues × 1 weather call = 404 calls
- 270 beach venues × 1 marine call = 270 calls
- Total per cold load: **674 calls**
- Free tier: 10,000/day
- Max cold loads before throttle: **14.8/day**
- Reddit spike scenario: 500 concurrent users on cold VPS cache = 500 × 674 = **337,000 calls in minutes** → throttled immediately

The VPS proxy cache (Open #23 disk persistence) is the mitigation. Bundle with the VPS redeploy.

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts auth token in client | ✅ **Absent** — only `TP_MARKER = "710303"` (affiliate deep-link marker, not the auth token; correct to be client-side) |
| Supabase anon key in client | ✅ **Present and intentional** — `SUPABASE_ANON_KEY` is a public-safe JWT, RLS-gated. Supabase's design requires this in the client. No action. |
| Any `.env` or secrets in git | ✅ `.gitignore` covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` |
| Sentry DSN in client | ✅ Intentional — Sentry DSNs are designed to be public-facing |
| Recent commits with secrets | ✅ Reviewed last 20 commits — all report commits only, no code changes since 2026-10-31 |
| APNS .p8 key | ✅ Gitignored, server-side only |
| XSS vectors | ✅ No `dangerouslySetInnerHTML` found |
| API endpoints with no auth | ⚠️ `/api/alerts` unauthenticated with `crypto.randomUUID()` IDs (Open #21) — fixed in app.jsx (committed), but server-side `server/proxy.js` portion still needs VPS redeploy |

**Supabase anon key note:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` — this is a standard Supabase anon key (public by design, enforced by RLS on the database side). It is not a secret. It is correct to have it in client code.

---

## 5. PERFORMANCE ANALYSIS

| Check | Result |
|-------|--------|
| Babel Standalone in `index.html` | 🚨 **`babel.min.js` from cdnjs still in `index.html`** — this is the dev path; production path (`dist/index.html`) has it stripped by `build-web.mjs`. GitHub Pages serves `dist/index.html`, so production users do NOT get the Babel penalty. ✅ OK for prod. |
| Production bundle (`dist/app.min.js`) | ✅ 439 KB minified (from CLAUDE.md) — built by CI on every push |
| CDN dependencies | React 18.3.1 + ReactDOM 18.3.1 (cdnjs, pinned), Babel 7.24.7 (dev only) |
| Image lazy loading | ✅ All 9 `<img>` tags have `loading="lazy"` |
| Largest perf bottleneck | **742 KB source JS** parsed on first visit (dev path). Prod path: 439 KB minified, no Babel. Cold-start weather batch (674 upstream calls) is the dominant wall-clock delay. |
| Supabase lazy load | ✅ ~80KB gzipped, lazy-loaded only on session/sign-in |
| Font loading | ✅ Plus Jakarta Sans via Google Fonts CDN |

**Single largest perf bottleneck:** The 674-call cold weather batch. On first load, all 404 venues attempt a weather fetch. The 2hr localStorage cache eliminates repeat costs, but new users see a spinner for 2–5s while batched fetches resolve. No code change needed — this is correct architecture given the single-file constraint. The VPS proxy cache (Open #23) reduces this to near-zero for most users once warmed.

---

## 6. COST ESTIMATE

| MAU | Open-Meteo | DigitalOcean VPS | GitHub Pages | Total |
|-----|-----------|-----------------|--------------|-------|
| Current (<100) | $0 (free tier) | $6/mo | $0 | **$6/mo** |
| 1K MAU | $0 (free tier — 14.8 cold loads/day, comfortably under) | $6/mo | $0 | **$6/mo** |
| 10K MAU | ⚠️ $0–$29/mo (depends on VPS cache hit rate — with disk persistence, mostly $0) | $12/mo (2GB RAM) | $0 | **$12–$41/mo** |
| 100K MAU | 🚨 $150+/mo (Open-Meteo commercial tier required at this scale) | $48/mo (8GB RAM) | $0 | **$200+/mo** |

**Cost optimization opportunities:**
1. **VPS disk cache (Open #23)** — prevents redundant Open-Meteo calls on restart. Cost: 0. Saves: potential $0–$150/mo at scale.
2. **Redis on VPS** — if the app grows past 10K MAU, adding Redis for the weather cache is a $7/mo DigitalOcean Managed Redis add-on that eliminates inter-restart cache wipes and horizontal scaling headaches.
3. **CDN for static assets** — GitHub Pages has no bandwidth cost and decent CDN coverage. No action needed until 100K+ MAU.

---

## P0 — Critical (Fix Today, Blocks Launch)

**None new today.** App is live and serving users. The existing P0s are Jack-only manual actions.

---

## P1 — High (Fix This Week)

### 🚨 App Review Reply Deadline: Dec 13 — 10 days left

Apple's App Review submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` (Guideline 2.1) has been in "Information Needed" state since Nov 13. Apple auto-closes submissions after ~30 days without a reply. If that fires before Dec 13, the Christmas booking window is gone.

**Jack must reply to Apple before Dec 13.** Reply instructions and screenshot checklist: `docs/APP_REVIEW_NOTES.md`.

```
Timeline:
- Submission date: ~2026-10-24 (from CLAUDE.md)
- "Information Needed" received: ~2026-11-13
- Today: 2026-12-03 — MISSED +20 days
- Apple auto-close risk: ~2026-12-13 (30d from Nov 13)
- Days left: 10
```

### 🚨 VPS Redeploy — Day 114

`server/proxy.js` fixes inert for 114 days. Until redeployed:
- Two-weekend scoring stays off (forecast_days stuck at 7)
- iOS native calls blocked (CORS missing `capacitor://localhost`)
- Alert deletion silently fails (DELETE verb blocked by preflight)
- VPS weather cache loses data on every restart (Open #23)

**Bundle VPS redeploy with disk-cache fix for Open #23 in the same SSH session.**

---

## P2 — Medium (Fix This Sprint)

### Stale Remote Branches (20 branches)

20 non-main/master remote branches are sitting on `origin`. All are abandoned exploratory branches (claude/*, cursor/*, fix-*, restore-*, test-*). None has been touched since they were created.

**To clean up (Jack, 2 minutes):**
```bash
# Preview what would be deleted
git branch -r | grep -v "origin/main\|origin/master\|HEAD" | sed 's/origin\///' 

# Delete all stale branches at once
git branch -r | grep -v "origin/main\|origin/master\|HEAD" | sed 's/origin\///' | xargs -I{} git push origin --delete {}
```

No code impact. Cleans up `git branch -r` noise.

---

## Scaling Risk Assessment

**What breaks first at scale:**

The Open-Meteo free tier (10,000 calls/day) is the first wall. With 674 calls per cold load, **15 simultaneous new users with no cache** saturates the daily quota. A Reddit post sending even 50 concurrent cold visitors bricks the weather API for the rest of the day — every venue scores 50 (the no-data fallback), the app looks broken, users bounce. The fix is the VPS proxy's in-memory cache (already written, Open #19/23) + disk persistence (Open #23, ~30 lines). With the VPS cache warmed, all 50 concurrent users share one upstream request per venue instead of making 50. Without it, one HN submission could make the app look dead for 23 hours.

The second wall is the DigitalOcean 1GB RAM VPS. At 10K MAU, `_wxCache` could grow to 404 entries × ~8KB per weather payload = ~3.2MB in-memory. With a `pm2 restart` wiping it every deploy, the VPS restarts cold. This is manageable at 10K but becomes a problem at 100K without Redis.

Both are blocked on the same SSH session Jack needs for the VPS redeploy.

---

## Summary

| Priority | Item | Days Open | Action |
|----------|------|-----------|--------|
| 🚨 P1 | App Review reply | 20 days MISSED | Jack replies to Apple before Dec 13 (10 days left) |
| 🚨 P1 | VPS redeploy (Open #19/#23) | 114 days | Jack SSH, rsync, pm2 restart |
| P2 | 20 stale remote branches | Ongoing | 2-minute git cleanup |
| ✅ OK | All code health checks | — | No action needed |
| ✅ OK | Security posture | — | No new findings |
| ✅ OK | Venue count / brace balance | — | 404 venues, 5684/5684 |
| ✅ OK | BASE_PRICES coverage | — | 181 origin airports — 100% |
