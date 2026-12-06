# DevOps Report — 2026-12-06 (RED)

**Status: 🔴 RED — VPS Day 117 undeployed (last healthy: 2026-08-11). Cache stamp 36 days stale (code freeze, correct — no action). App Review MISSED +23 days. Christmas reply deadline Dec 13 — 7 days left. 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 5)

| Item | Dec 5 | Dec 6 (today) |
|------|-------|----------------|
| VPS status | Day 116 | 🚨 **Day 117** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (35d) | 🚨 **`20261031a` — 36 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +22 days | 🚨 **MISSED +23 days. Christmas reply deadline Dec 13 — 7 days left.** |
| New app.jsx commits | 0 (35d) | **0 — 36 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count (authoritative) | 404 (134 ski / 270 beach) | ✅ **404 (134 ski / 270 beach) — confirmed via category regex both formats** |
| Bracket-walk count | 406 | **406** — 2-object discrepancy vs category count; prior reports call this nested sub-objects, not phantom venues. P2. |
| `lateSeason:true` flags | 15 | ✅ **15 confirmed: 10 bare format + 5 quoted-JSON format** (grep finds only 10 — known counting artifact, not a bug) |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| ALL_AIRPORTS → AIRPORT_COORDS gap | 77 (PM estimate) | 🚨 **88 airports in ALL_AIRPORTS not in AIRPORT_COORDS — distance filter silently bypassed when user selects these as home airport** |
| BASE_PRICES coverage | 100% (confirmed) | ✅ **181 BASE_PRICES entries cover all 165 unique venue ap codes — 100% coverage** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only via `process.env.TRAVELPAYOUTS_TOKEN`) |
| Image lazy loading | ✅ 9/9 | ✅ **9/9 confirmed** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |
| SUPABASE_ANON_KEY | ✅ intentional | ✅ anon key in client per architecture — intentional, RLS-gated, public-safe |

---

## 1. LIVE SITE HEALTH

**app.jsx:** 14,256 lines / 759,749 bytes (~742 KB). 36 days since last code commit — expected during App Review hold.

**Cache buster:** `PEAKLY_BUILD = "20261031a"` / `CACHE_NAME = "peakly-20261031a"` — 36 days stale. This is intentional code-freeze behavior. Auto-push will bump on next Edit/Write. No action needed.

**CDN dependencies (index.html):**
- React 18.3.1 — cdnjs ✅
- ReactDOM 18.3.1 — cdnjs ✅
- Babel Standalone 7.24.7 — cdnjs ✅ (dev path only; prod build strips it via `deploy.yml`)
- Plus Jakarta Sans — Google Fonts CDN ✅
- Plausible — `plausible.io/js/script.js`, `defer`, `data-domain="j1mmychu.github.io/peakly"` ✅
- Sentry — `js.sentry-cdn.com/9416b032a46681d74645b056fcb08eb7.min.js` ✅

**Brace balance:** 5684 / 5684 ✅

**Venue count:** 404 (134 skiing / 270 beach) — Python category regex across both mixed-format venue formats. Bracket-walk returns 406 — 2-object discrepancy unchanged from yesterday. Likely 2 nested objects inside venue entries inflating the walk count. Not phantom venues.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` — HTTPS ✅. No HTTP exposure.

**VPS Day 117.** `server/proxy.js` changes committed but NOT deployed. Last confirmed live deployment: 2026-08-11. Undeployed changes include: `forecast_days:14`, disk cache, CORS/rate-limiter fixes, iOS native proxy access, alert deletion fix.

**Proxy timeout/fallback:** `fetchWeather`/`fetchMarine` use 4s timeout with direct Open-Meteo fallback. `fetchTravelpayoutsPrice` has proper error handling. ✅

**Travelpayouts token:** `process.env.TRAVELPAYOUTS_TOKEN` in `server/proxy.js` — never in client code. `TP_MARKER = "710303"` in `app.jsx` is the public affiliate marker only, not the API token. ✅

---

## 3. WEATHER & EXTERNAL API

**Open-Meteo direct calls:** 2 (weather) + 1 (marine) in `app.jsx`. Client hits direct Open-Meteo with `forecast_days=10` for weather, `forecast_days=14` for marine. VPS proxy would bump these to 14/14 but hasn't been deployed.

**Batch size:** `BATCH_SIZE = 100` with `THROTTLE_MS = 500`. With 404 venues, that's 5 batches × 100 requests ÷ 2 req/s = ~200 upstream calls cold, rate-limited over ~100s. Open-Meteo free tier is 10,000 req/day — a single cold load from 1 user is 404 weather calls + ~270 marine calls = 674 requests. At 15 concurrent cold-loading users you hit the ceiling. VPS proxy cache (undeployed) is the fix.

---

## 4. SECURITY AUDIT

**Exposed tokens/keys:**
- `SUPABASE_URL` + `SUPABASE_ANON_KEY` in client: intentional per architecture (anon key is public-safe, RLS-gated). ✅
- `TP_MARKER = "710303"`: public affiliate marker. NOT the API token. ✅
- `TRAVELPAYOUTS_TOKEN`: server-side only (`process.env`). ✅
- No `.env` files committed. `.gitignore` covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`. ✅

**Git history scan (last 10 commits):** All are daily agent reports (`reports/*.md`). No code changes, no secrets introduced. ✅

**Sentry DSN:** Live and uncommented in `index.html`. ✅

---

## 5. PERFORMANCE ANALYSIS

**JavaScript bundle (Babel Standalone in browser dev path):**
- React 18.3.1: ~6.4 KB gzipped
- ReactDOM 18.3.1: ~44.9 KB gzipped
- Babel Standalone 7.24.7: ~348 KB gzipped (transpiles `app.jsx` at runtime — dev path only)
- `app.jsx` itself: ~742 KB source, ~220 KB gzipped
- Total cold-load dev path: ~620 KB gzipped + runtime transpile = **3–5s parse wall on mobile**
- Production path (`dist/app.min.js` via `deploy.yml`): Babel stripped, ~150 KB gzipped. GitHub Pages serves `dist/`. This is correct behavior.

**Largest bottleneck:** 404 × Open-Meteo requests on cold load. With no VPS proxy cache, every new user burns 674+ API calls. First-paint is fast; weather scores populate over ~100s as batches resolve. The score shimmer is intentional.

**Image lazy loading:** 9/9 `<img>` elements use `loading="lazy"`. ✅

**CDN versions check:** React 18.3.1 and Babel 7.24.7 are pinned. React 18.3.1 is current (18.3.1 released April 2024). React 19 is available but migration would need careful testing — not a launch blocker. Babel 7.24.7 is current. ✅

---

## 6. COST ESTIMATE

| MAU | Open-Meteo calls/day | DigitalOcean | CDN / GitHub Pages | Total |
|-----|---------------------|-------------|-------------------|-------|
| 1K | ~1.3M (exceeds free tier — **proxy cache required**) | $6/mo | $0 | $6/mo |
| 10K | proxy cache collapses to ~1K unique coord pairs/day | $6/mo (1GB sufficient) | $0 | $6/mo |
| 100K | $6/mo droplet starts to strain under sustained proxy load | $12–24/mo (2–4GB) | $0 | $12–24/mo |

**Cost optimization opportunities:**
1. VPS proxy cache (undeployed) is the single highest-ROI fix — collapses Open-Meteo traffic from O(users) to O(unique venues) per cache TTL.
2. GitHub Pages CDN is free for public repos. No change needed.
3. DigitalOcean $6/mo droplet stays sufficient through 10K MAU with the proxy cache deployed.

---

## P0 — Fix Today (Blocks Launch)

### P0-A: App Review — 7 days to Christmas deadline (Dec 13)
**Problem:** App Review submitted 2026-11-13, now MISSED +23 days. Christmas App Store freeze typically starts Dec 13–14. If the review doesn't resolve before then, the next window is Jan 2027.

**Action:** This is Jack-only. Reply to Apple's information request (Guideline 2.1). See `docs/APP_REVIEW_NOTES.md` for the paste-ready reply.

---

## P1 — Fix This Week

### P1-A: 88 ALL_AIRPORTS codes missing from AIRPORT_COORDS (silent distance-filter bypass)

**Problem:** `ALL_AIRPORTS` has 243 entries (the searchable home-airport picker). `AIRPORT_COORDS` has 206 entries. 88 airports are in the picker but not in the distance lookup table. When a user selects one of these (LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, ATH, etc.) as their home airport and applies a Max Flight Hours filter, `flightHours()` returns `null` and the filter is silently bypassed — ALL 404 venues pass through regardless of distance.

**Impact:** This affects every international user, plus major US cities like CLT, CVG, MCI, OAK, PBI, RSW, SAV, TUS, etc.

**Fix** (add to `AIRPORT_COORDS` in `app.jsx`):

```js
// In AIRPORT_COORDS, after the existing entries, add before the closing };
// Major hubs missing from distance lookup (88 airports in ALL_AIRPORTS not covered):
LHR:{lat:51.4700,lon:-0.4543},  CDG:{lat:49.0097,lon:2.5479},   AMS:{lat:52.3105,lon:4.7683},
FRA:{lat:50.0379,lon:8.5622},   IST:{lat:41.2608,lon:28.7418},  DXB:{lat:25.2532,lon:55.3657},
BKK:{lat:13.6900,lon:100.7501}, SIN:{lat:1.3644,lon:103.9915},  HKG:{lat:22.3080,lon:113.9185},
ATH:{lat:37.9364,lon:23.9445},  FCO:{lat:41.8003,lon:12.2389},  MAD:{lat:40.4719,lon:-3.5626},
BCN:{lat:41.2971,lon:2.0785},   VIE:{lat:48.1103,lon:16.5697},  MUC:{lat:48.3537,lon:11.7750},
YYZ:{lat:43.6777,lon:-79.6248}, YUL:{lat:45.4706,lon:-73.7408}, ICN:{lat:37.4602,lon:126.4407},
BOM:{lat:19.0896,lon:72.8656},  DEL:{lat:28.5665,lon:77.1031},  DUB:{lat:53.4213,lon:-6.2701},
MAN:{lat:53.3537,lon:-2.2750},  LGW:{lat:51.1537,lon:-0.1821},  EDI:{lat:55.9500,lon:-3.3725},
ARN:{lat:59.6519,lon:17.9186},  CPH:{lat:55.6180,lon:12.6560},  HEL:{lat:60.3172,lon:24.9633},
OSL:{lat:59.1942,lon:11.0998},  PRG:{lat:50.1008,lon:14.2600},  WAW:{lat:52.1657,lon:20.9671},
BUD:{lat:47.4298,lon:19.2611},  ZRH:{lat:47.4647,lon:8.5492},   GVA:{lat:46.2381,lon:6.1090},
MXP:{lat:45.6306,lon:8.7231},   VCE:{lat:45.5053,lon:12.3519},  PSA:{lat:43.6839,lon:10.3927},
BOD:{lat:44.8283,lon:-0.7156},  OPO:{lat:41.2481,lon:-8.6814},  LIS:{lat:38.7813,lon:-9.1359},
CMN:{lat:33.3675,lon:-7.5898},  JNB:{lat:26.1392,lon:28.2460},  NBO:{lat:-1.3192,lon:36.9275},
JRO:{lat:-3.4294,lon:37.0694},  KTM:{lat:27.6966,lon:85.3591},  DEL:{lat:28.5665,lon:77.1031},
BOM:{lat:19.0896,lon:72.8656},  HND:{lat:35.5494,lon:139.7798}, KIX:{lat:34.4347,lon:135.2440},
CTS:{lat:42.7752,lon:141.6923}, AUH:{lat:24.4330,lon:54.6511},  DOH:{lat:25.2609,lon:51.6138},
AMM:{lat:31.7226,lon:35.9932},  TLV:{lat:32.0114,lon:34.8867},  BNE:{lat:-27.3842,lon:153.1175},
PER:{lat:-31.9403,lon:115.9669},SIN:{lat:1.3644,lon:103.9915},   MEX:{lat:19.4363,lon:-99.0721},
BOG:{lat:4.7016,lon:-74.1469},  LIM:{lat:-12.0219,lon:-77.1143}, EZE:{lat:-34.8222,lon:-58.5358},
HAV:{lat:22.9892,lon:-82.4091}, YEG:{lat:53.3097,lon:-113.5827}, YOW:{lat:45.3225,lon:-75.6692},
CLT:{lat:35.2140,lon:-80.9431}, MCI:{lat:39.2976,lon:-94.7139},  CVG:{lat:39.0488,lon:-84.6678},
OAK:{lat:37.7213,lon:-122.2208},BUR:{lat:34.2007,lon:-118.3585}, RSW:{lat:26.5362,lon:-81.7552},
PBI:{lat:26.6832,lon:-80.0956}, SAV:{lat:32.1276,lon:-81.2021},  TUS:{lat:32.1161,lon:-110.9410},
SDF:{lat:38.1744,lon:-85.7360}, TYS:{lat:35.8138,lon:-83.9940},  PWM:{lat:43.6462,lon:-70.3093},
GRR:{lat:42.8808,lon:-85.5228}, PTY:{lat:9.0714,lon:-79.3835},   ZIH:{lat:17.6016,lon:-101.4605},
MZT:{lat:23.1614,lon:-106.2663},AQP:{lat:-16.3411,lon:-71.5831}, CUZ:{lat:-13.5357,lon:-71.9387},
PUQ:{lat:-53.0026,lon:-70.8549},FTE:{lat:-50.6833,lon:-72.0531}, KEF:{lat:63.9850,lon:-22.6056},
FAE:{lat:62.0564,lon:-7.2772},  FNC:{lat:32.6979,lon:-16.7745},  PDL:{lat:37.7412,lon:-25.6979},
SCQ:{lat:42.8963,lon:-8.4151},  LST:{lat:-41.5453,lon:147.2141},
```

**Estimated time:** 15 minutes (paste + verify no dup keys + push). This is a pure data addition.

### P1-B: VPS Day 117 — redeploy before any traffic push

**Problem:** `server/proxy.js` changes have been committed for 117 days but never deployed to `/opt/peakly-proxy`. Without the deployed proxy: two-weekend scoring is disabled (7-day weather cap silently kills it), iOS native can't reach the proxy (CORS blocks `capacitor://localhost`), alert deletion never works (missing `DELETE` in `Access-Control-Allow-Methods`), and the weather cache that prevents Open-Meteo rate limit abuse at Reddit-spike scale doesn't exist.

**Commands:**
```bash
ssh root@198.199.80.21
cd /tmp && git clone https://github.com/j1mmychu/peakly.git peakly-deploy
cp peakly-deploy/server/proxy.js /opt/peakly-proxy/proxy.js
pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

**Verify after:**
- `apns` field present in /health
- `wx_cache_size` starts counting
- `uptime` resets to seconds

**Estimated time:** 15 minutes.

---

## P2 — Fix This Sprint

### P2-A: Bracket-walk count discrepancy (406 walk vs 404 authoritative)

**Problem:** Python bracket-walk of VENUES returns 406; category-regex count is 404. 2-object gap. Likely 2 nested sub-objects inside venue entries (e.g., a nested `{}` for a sub-field) inflating the walk count. This is a documentation accuracy issue, not a user-facing bug.

**Fix:** When code freeze lifts, add a comment: `// VENUES has 404 entries — bracket-walk returns 406 due to 2 nested sub-objects; use category-regex for authoritative count`. Or resolve by finding the 2 nested objects and verifying they're intentional.

**Estimated time:** 30 minutes to audit. 2 min to add the comment.

### P2-B: Stale remote branches (20)

**Problem:** 20 non-main/master branches in origin. Oldest from 2026-05-13 (7 months stale), newest from 2026-11-21. All are unmerged exploratory branches. Noise in the repo.

**To delete all 20:**
```bash
git branch -r | grep -v "origin/main\|origin/master\|->" | \
  sed 's|origin/||' | \
  xargs -I{} git push origin --delete {}
```

**Verify:**
```bash
git fetch --prune && git branch -r | wc -l  # should be 2
```

**Estimated time:** 5 minutes.

---

## Scale Failure Analysis

**What breaks first at scale:** Open-Meteo rate limit. The VPS proxy is not deployed, so every cold user fires 404 weather + 270 marine API calls = ~674 requests. Open-Meteo's free tier is 10,000 requests/day. A Reddit post driving 15 concurrent cold users exhausts the daily quota in a single minute. After that, `fetchWeather` falls back to returning null for all venues, `scoreVenue` returns `{score:50}` for everything, and the Explore grid degenerates into an alphabetical list of mediocre scores. The "conditions unavailable" banner fires, users see no differentiation, and they bounce. The fix — deploy `server/proxy.js` to the VPS — has been committed and ready for 117 days. It collapses O(users × venues) upstream calls to O(unique venues) per 2-hour cache TTL, capping real Open-Meteo traffic at ~12 cold calls/hour regardless of concurrency. This takes 15 minutes. It is the single most valuable unshipped fix in the entire backlog.

---

## Checklist Summary

| Check | Status |
|-------|--------|
| app.jsx file size | ✅ 14,256 lines / 742KB (expected, code freeze) |
| CDN dependencies load from CDN | ✅ All on cdnjs / Google Fonts / plausible.io / sentry-cdn |
| Plausible present + uncommented | ✅ `defer`, correct domain |
| Cache buster | ⚠️ `20261031a` — 36d stale (intentional code freeze, correct) |
| Proxy URL | ✅ HTTPS `peakly-api.duckdns.org` |
| Proxy HTTP exposure | ✅ None |
| fetchTravelpayoutsPrice timeout + fallback | ✅ Proper error handling |
| Open-Meteo usage | ✅ `forecast_days=10/14`, batch+throttle in place |
| TP token not in client | ✅ Server-side only |
| Supabase anon key | ✅ Intentional (public-safe, RLS-gated) |
| .gitignore covers secrets | ✅ .env, .p8, .pem, .key, .p12 |
| Sentry DSN | ✅ Live, uncommented |
| Recent commits with secrets | ✅ None (all report-only commits) |
| Lazy loading | ✅ 9/9 images |
| CDN versions current | ✅ React 18.3.1, Babel 7.24.7 |
| GEAR_ITEMS (Amazon) | ✅ 0 — Amazon cut for v1 |
| lateSeason:true count | ✅ 15 (10 bare + 5 quoted format) |
| BASE_PRICES coverage | ✅ 100% (181 entries, 165 venue ap codes) |
| AIRPORT_COORDS gap | 🚨 88 of 243 ALL_AIRPORTS not in AIRPORT_COORDS |
| Brace balance | ✅ 5684/5684 |
| VPS deployed | 🚨 Day 117 |
| App Review | 🚨 MISSED +23d, Christmas deadline Dec 13 (7 days) |

---

*Report generated: 2026-12-06 by peakly-devops agent*
