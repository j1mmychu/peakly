# DevOps Report — 2026-12-04 (RED)

**Status: 🔴 RED — VPS Day 115 undeployed (last healthy: 2026-08-11). Cache stamp 34 days stale (code freeze, correct — no action). App Review MISSED +21 days. Christmas reply deadline Dec 13 — 9 days left. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 3)

| Item | Dec 3 | Dec 4 (today) |
|------|-------|----------------|
| VPS status | Day 114 | 🚨 **Day 115** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (33d) | 🚨 **`20261031a` — 34 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +20 days | 🚨 **MISSED +21 days. Christmas reply deadline Dec 13 — 9 days left.** |
| New app.jsx commits | 0 (33d) | **0 — 34 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count (authoritative) | 404 (134 ski / 270 beach) | ✅ **404 (134 ski / 270 beach) — confirmed** |
| BASE_PRICES coverage | 181 origin airports | ✅ **181 origin airports — confirmed** |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| Image lazy loading | ✅ 9/9 | ✅ **9/9 confirmed** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

Day-over-day delta is exclusively date increments on the three chronic open items. All code health checks nominal. The 5 "new venues" referenced in the Content report (Bridger Bowl, Timberline Lodge, Rincon PR, Playa Conchal, Fort Lauderdale Beach) are **staged in the report only** — the app.jsx VENUES array is frozen at 404 and has not been updated since 2026-10-31. This is correct per the code freeze. FLL gap (0 beach venues in Fort Lauderdale) promoted to P1 by PM v230, but the fix can only land after the freeze lifts.

---

## 1. LIVE SITE HEALTH

| Check | Result |
|-------|--------|
| `app.jsx` lines | **14,256 lines** |
| `app.jsx` size | **759,749 bytes (742 KB source)** |
| `dist/app.min.js` | Built by CI on push (esbuild, Babel stripped) — dist/ not present locally (CI builds it on deploy) |
| Plausible analytics | ✅ present, `defer`, `data-domain="j1mmychu.github.io/peakly"` |
| Sentry SDK | ✅ loaded via `js.sentry-cdn.com`, DSN active (`9416b032a46681d74645b056fcb08eb7`) |
| Cache buster | ⚠️ **`20261031a` — 34 days stale. Code freeze holds. `auto-push.sh` will bump on next app.jsx edit. No action.** |
| SW `CACHE_NAME` | ⚠️ `peakly-20261031a` — in lockstep with PEAKLY_BUILD. No action. |
| CDN deps | ✅ React 18.3.1 + ReactDOM from cdnjs.cloudflare.com (SLA-backed), Babel 7.24.7 from cdnjs |
| Venue count (authoritative) | ✅ **404** (134 ski / 270 beach) — dual-format grep both compact + quoted keys |
| `lateSeason:true` flags | ✅ **15** (10 unquoted, 5 quoted — both formats counted) |
| Brace balance | ✅ **5684/5684** |
| `GEAR_ITEMS` | ✅ **0** — Amazon cut for v1 confirmed |
| Image lazy loading | ✅ **9/9** `<img>` tags carry `loading="lazy"` |
| Staged venues (content backlog) | ⚠️ **~70 staged** (from PM/Content reports). Zero are in app.jsx. All pending freeze lift. |

**Note on staged venue backlog:** Content agents have been accumulating ~5 venues/day in reports since the Oct 31 freeze. These are nowhere near app.jsx — they exist only in `reports/`. PM v230 acknowledges the staging decision. When the freeze lifts, a single batch commit will add them. No code integrity risk; just a growing changelog of pending work.

---

## 2. FLIGHT PROXY STATUS

| Check | Result |
|-------|--------|
| Proxy URL in app.jsx | ✅ **`https://peakly-api.duckdns.org`** (HTTPS) — no HTTP references |
| `fetchTravelpayoutsPrice` timeout | ✅ **4000ms** (`setTimeout(() => controller.abort(), 4000)`) |
| Fallback on proxy down | ✅ Proxy failure returns estimate price (`~$X`), front page renders with estimate fares |
| TP token in client code | ✅ **Absent** — only `TP_MARKER = "710303"` (affiliate deep-link ID, public-safe) |
| VPS status (from source, not live check) | 🚨 **Day 115 stale** — `server/proxy.js` changes deployed to git since 2026-08-11 but not rsync'd to `/opt/peakly-proxy`. Last confirmed healthy: 2026-08-11. |

---

## 3. WEATHER & EXTERNAL API

| Check | Result |
|-------|--------|
| Open-Meteo direct fallback | ✅ Client falls back to direct Open-Meteo if VPS proxy is down |
| `forecast_days` in client | ✅ `forecast_days=14` in direct client fetch |
| `forecast_days` on VPS | 🚨 **Stuck at 7** — `server/proxy.js` fix (14 days) is in git but not deployed. Two-weekend scoring blocked until VPS redeploy. |
| Batch strategy | ✅ BATCH_SIZE=100, THROTTLE_MS=500ms, first-paint tier of 12 venues |
| Rate limit protection | ✅ VPS shared cache (when warmed) dedupes all concurrent cold loads to 1 upstream call per venue |

---

## 4. SECURITY AUDIT

| Check | Result |
|-------|--------|
| Travelpayouts API token | ✅ **Not in any client file** — server-side only via `TRAVELPAYOUTS_TOKEN` env var |
| Supabase anon key | ✅ **Present and expected** — `SUPABASE_ANON_KEY` is public-safe, RLS-gated, designed for client exposure |
| Supabase service-role key | ✅ **Not present in any client file** |
| `.gitignore` | ✅ Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` |
| Recent commits for secrets | ✅ No secrets in last 20 commits (all are daily reports to `reports/*.md`) |
| `GEAR_ITEMS` revenue leak | ✅ 0 instances — Amazon cut confirmed |
| Exposed credentials (full scan) | ✅ No exposed tokens, passwords, or private keys in app.jsx |

---

## 5. PERFORMANCE ANALYSIS

| Check | Result |
|-------|--------|
| Bundle size (source) | **759 KB source → minified by esbuild in CI** (est. ~230–260 KB minified, ~70 KB gzipped) |
| Babel Standalone (dev only) | ✅ Stripped in production build by `build-web.mjs` — 3–5s parse wall eliminated for production users |
| React + ReactDOM | ✅ 18.3.1 from cdnjs CDN — cached by browser/SW after first visit |
| Supabase lazy load | ✅ ~80KB gzipped, lazy-loaded only on session/sign-in |
| Font loading | ✅ Plus Jakarta Sans via Google Fonts CDN |
| Image lazy loading | ✅ All 9 `<img>` tags use `loading="lazy"` |

**Single largest perf bottleneck:** The 404-venue cold weather batch. On first load, all 404 venues attempt a weather fetch. First-paint tier of 12 venues resolves in ~1s; the rest stream in. The 2hr localStorage cache eliminates repeat costs. VPS proxy cache (Open #19) reduces this to near-zero for most users once warmed — blocked on VPS redeploy.

---

## 6. COST ESTIMATE

| MAU | Open-Meteo | DigitalOcean VPS | GitHub Pages | Total |
|-----|-----------|-----------------|--------------|-------|
| Current (<100) | $0 (free tier) | $6/mo | $0 | **$6/mo** |
| 1K MAU | $0 (free tier — ~15 cold loads/day, comfortable headroom) | $6/mo | $0 | **$6/mo** |
| 10K MAU | ⚠️ $0–$29/mo (depends on VPS cache hit rate — with disk persistence, mostly $0) | $12/mo (2GB RAM) | $0 | **$12–$41/mo** |
| 100K MAU | 🚨 $150+/mo (Open-Meteo commercial tier at this scale) | $48/mo (8GB RAM) | $0 | **$200+/mo** |

---

## P0 — Critical (Fix Today, Blocks Launch)

None. App is live and serving users. No new P0s.

---

## P1 — High (Fix This Week)

### 🚨 App Review Reply Deadline: Dec 13 — 9 days left

Apple's App Review submission `468d466e-ab22-4db5-bc51-d897a9bcfb8e` (Guideline 2.1) has been in "Information Needed" state since ~Nov 13. Apple auto-closes submissions after ~30 days without a reply. If that fires before Dec 13, the Christmas booking window is gone.

**Jack must reply to Apple before Dec 13.** Reply instructions and screenshot checklist: `docs/APP_REVIEW_NOTES.md`.

```
Timeline:
- Submission date: ~2026-10-24 (from CLAUDE.md)
- "Information Needed" received: ~2026-11-13
- Today: 2026-12-04 — MISSED +21 days
- Apple auto-close risk: ~2026-12-13 (30d from Nov 13)
- Days left: 9
```

This is the most time-sensitive item in the entire project. Christmas travel booking peaks Dec 10–17. Missing the Dec 13 deadline means no App Store for Christmas. No code fix is needed — this is a 10-minute reply action from Jack in App Store Connect.

### 🚨 VPS Redeploy — Day 115

`server/proxy.js` fixes inert for 115 days. Until redeployed:
- Two-weekend scoring stays off (forecast_days stuck at 7 on VPS)
- iOS native calls blocked (CORS missing `capacitor://localhost`)
- Alert deletion silently fails (DELETE verb blocked by preflight)
- VPS weather cache loses data on every restart (Open #23 — disk persistence fix ready in git)

**Bundle with disk-cache fix for Open #23 in the same SSH session.** Single rsync + pm2 restart.

```bash
# From local machine — Jack's SSH command:
rsync -av --exclude='.git' --exclude='node_modules' ~/peakly/server/ root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy && pm2 save"
# Verify after:
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

---

## P2 — Medium (Fix This Sprint)

### Stale Remote Branches (20 branches, deadline Dec 13 per PM v230)

20 non-main/master remote branches are on `origin`. All are abandoned exploratory branches (claude/*, cursor/*, fix-*, restore-*, test-*). PM v230 set a hard-cleanup deadline of Dec 13.

```bash
# Preview what would be deleted:
git branch -r | grep -v "origin/main\|origin/master\|HEAD" | sed 's/  origin\///'

# Delete all stale branches at once:
git branch -r | grep -v "origin/main\|origin/master\|HEAD" | sed 's/  origin\///' | xargs -I{} git push origin --delete {}
```

No code impact. Cleans up `git branch -r` noise. 2-minute job.

### FLL Airport Gap (0 beach venues from Fort Lauderdale)

PM v230 promoted to P1 — highest-impact single airport missing from beach coverage. Fort Lauderdale is a top-3 US departure point for Caribbean routes. **Blocked on code freeze.** When freeze lifts, batch-add alongside other staged venues.

---

## Scaling Risk Assessment

**What breaks first at scale:**

The Open-Meteo free tier (10,000 calls/day) is the first wall. With 404 venues × 2 fetches (weather + marine for beaches), a cold load from a user with no cache makes ~600+ upstream calls. Fifteen simultaneous new users with cold caches saturate the daily quota. A Reddit post sending 50 concurrent cold visitors bricks the weather API for the rest of the day — every venue scores 50 (the no-data fallback), the app looks broken, users bounce. The VPS proxy's shared cache (already written, Open #19) reduces this to ~1 upstream call per venue regardless of concurrent users. Without the VPS redeploy, one HN submission could make the app look dead for 23 hours.

The second wall is the DigitalOcean 1GB RAM VPS. At 10K MAU, `_wxCache` entries grow to 404 × ~8KB per weather payload = ~3.2MB in-memory. A `pm2 restart` wipes it; Open #23 (disk persistence, ~30 lines) prevents cold restarts from triggering an Open-Meteo spike. Both are blocked on the same SSH session Jack needs for the VPS redeploy. Same 15-minute fix.

---

## Summary

| Priority | Item | Days Open | Action |
|----------|------|-----------|--------|
| 🚨 P1 | App Review reply | 21 days MISSED | **Jack replies to Apple in App Store Connect before Dec 13 (9 days)** |
| 🚨 P1 | VPS redeploy (Open #19/#23) | 115 days | Jack SSH, rsync, pm2 restart — bundle with disk-cache fix |
| P2 | 20 stale remote branches | Ongoing (deadline Dec 13) | 2-minute git cleanup |
| P2 | FLL airport gap | Frozen | Add FLL beach venues when code freeze lifts |
| ✅ OK | All code health checks | — | No action needed |
| ✅ OK | Security posture | — | No new findings |
| ✅ OK | Venue count / brace balance | — | 404 venues, 5684/5684 |
| ✅ OK | BASE_PRICES coverage | — | 181 origin airports |
| ✅ OK | `lateSeason:true` flags | — | 15 confirmed |
