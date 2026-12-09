# DevOps Report — 2026-12-09 (RED)

**Status: 🔴 RED — NEW P0: app.jsx changed in two Cursor commits today but `PEAKLY_BUILD` NOT bumped — service worker serving stale cached code to returning users. VPS Day 120 undeployed. App Review MISSED +26 days (Dec 13 deadline = 4 days left). AIRPORT_COORDS P1 fix outstanding 5th consecutive report (88 airports). 23 stale remote branches (3 new from today's Cursor PRs).**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 8)

| Item | Dec 8 | Dec 9 (today) |
|------|-------|----------------|
| New app.jsx commits | 0 | 🚨 **2 Cursor commits — 174 insertions, `PEAKLY_BUILD` NOT bumped** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (38d, freeze) | 🚨 **`20261031a` — cache NOT bumped after real code change — P0** |
| app.jsx lines / bytes | 14,256 lines / 759,749 bytes | **14,361 lines / 764,993 bytes (+105 lines)** |
| Brace balance | 5684/5684 ✅ | ✅ **5703/5703** |
| VPS status | Day 119 | 🚨 **Day 120** |
| VPS: fare cache added in proxy.js | — | ⚠️ **Committed but undeployed (30-min fare cache added in `daaca60`)** |
| App Review hard stop | MISSED +25 days | 🚨 **MISSED +26 days. Dec 13 deadline = 4 days left.** |
| Venue count (authoritative, both formats) | 404 | ✅ **404 (134 ski / 270 beach)** |
| `lateSeason:true` flags | 15 (confirmed) | ✅ **15 (10 bare + 5 quoted)** |
| Stale remote branches | 20 | ⚠️ **23 — 3 new (cursor/lock-zoom-faster-cards-a552, cursor/testflight-images-fares-a552 merged; cursor/finish-peakly-ship-c015 still open)** |
| AIRPORT_COORDS gap | 88 | 🚨 **88 — fix provided Dec 5–8, still not applied. 5th consecutive report. P1.** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only) |
| TP_MARKER `710303` | ✅ affiliate marker, public | ✅ |
| BASE_PRICES coverage | ✅ 100% (181 entries, 152 venue airports) | ✅ **100%** |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |

---

## New Commits Since Yesterday

**Two Cursor commits merged via PRs #22 and #23 today (Dec 9, ~04:00–04:30 UTC):**

### `66d4fe8` — "Show TestFlight photos and real round-trip fares in 1.0 (4)"
- Fixed card photo fade (opacity 0 → visible for iOS WebView)
- Relaxed fare window: 2–16 night round trips (was 2–7 nights), fallback to +1/+2 weeks if Friday is empty
- Both app.jsx and server/proxy.js modified

### `daaca60` — "Lock the iOS web view at 1x and speed up photos and fares"  
- Locked viewport at 1x (prevents iOS keyboard zoom bug)
- Unsplash photo URLs downsized (~49KB instead of 177KB)
- Fare day-long local cache + first wave limited to 12 venues
- Server: `_fareCache` Map (30-min TTL, 4000-entry LRU) added to proxy.js
- **`PEAKLY_BUILD` NOT bumped.** Service worker still advertising `peakly-20261031a`.

---

## 🚨 P0: PEAKLY_BUILD not bumped after app.jsx change

**Problem:** Two commits today modified `app.jsx` by 174 insertions / ~71 deletions (net +105 lines). The service worker version string `PEAKLY_BUILD = "20261031a"` and `CACHE_NAME = "peakly-20261031a"` were not updated. Any user who cached the site before today will continue to receive the old `app.jsx` from their browser or service worker cache. The new photo-load fix and viewport lock are invisible to returning users until they manually hard-refresh or the browser expires the cache.

This is a SW contract violation. When `app.jsx` changes, the cache name must change. Otherwise `sw.js` serves yesterday's bundle indefinitely.

**Fix** — bump both stamps in lockstep (3 files, 2-minute fix):

```bash
# In app.jsx line 17:
# const PEAKLY_BUILD = "20261031a";
# → change to:
# const PEAKLY_BUILD = "20261209a";

# In sw.js line 2:
# const CACHE_NAME = "peakly-20261031a";
# → change to:
# const CACHE_NAME = "peakly-20261209a";

# In index.html ~line 398:
# src="./app.jsx?v=20261031a"
# → change to:
# src="./app.jsx?v=20261209a"
```

Commit all three files together. The deploy.yml build will pick up the new stamp in `dist/index.html` automatically.

**Estimated time:** 2 minutes.

---

## 1. LIVE SITE HEALTH

**app.jsx:** 14,361 lines / 764,993 bytes (~747 KB). Grew by 105 lines from today's Cursor commits. This is the largest it has ever been.

**Production build** (`dist/app.min.js` via deploy.yml): built fresh from today's tree — **496.6 KB** (32% smaller than source, Babel stripped). Up from ~439 KB cited in older reports due to app.jsx growth since October.

**Cache buster:** `PEAKLY_BUILD = "20261031a"` / `CACHE_NAME = "peakly-20261031a"` — 39 days stale. Code was NOT frozen today; two Cursor commits landed. **This is a real bug, not a freeze artifact.** See P0 above.

**CDN dependencies (index.html):**
- React 18.3.1 — cdnjs ✅
- ReactDOM 18.3.1 — cdnjs ✅
- Babel Standalone 7.24.7 — cdnjs ✅ (dev path only; prod build strips it)
- Plus Jakarta Sans — Google Fonts CDN ✅
- Plausible — `plausible.io/js/script.js`, `defer`, `data-domain="j1mmychu.github.io/peakly"` ✅
- Sentry — `js.sentry-cdn.com/9416b032a46681d74645b056fcb08eb7.min.js`, `defer` ✅

**Brace balance:** 5703 / 5703 ✅ (changed from yesterday's 5684 — consistent with today's additions)

**Venue count:**
- Authoritative (category regex, both formats): **404** (134 ski / 270 beach) ✅
- Bracket-walk method: 406 — persistent 2-object discrepancy (nested sub-objects, not phantom entries). P2 investigation, not a data bug.

**lateSeason flags:** 15 — confirmed all present (10 bare-format `lateSeason:true` + 5 quoted-JSON `"lateSeason": true`). ✅

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` — HTTPS ✅. No HTTP exposure.

**TP_MARKER:** `710303` in client code. This is the **affiliate marker**, not the API token. The actual `TRAVELPAYOUTS_TOKEN` is server-side only in `server/proxy.js` via `process.env.TRAVELPAYOUTS_TOKEN`. ✅

**fetchTravelpayoutsPrice:** Has proper error handling, falls back to `BASE_PRICES` estimate when proxy unavailable ✅. Fare sanity check (`duffelTripDays`/`duffelWrongLength`) prevents stale fares from being labeled LIVE ✅. Trip-length window now 2–16 nights (expanded in today's commits from 2–7).

**New in proxy.js (committed but undeployed):** `_fareCache` Map adds 30-minute server-side caching for `/api/flights` responses. 4000-entry LRU eviction. This reduces Travelpayouts upstream calls significantly but only activates post-VPS-restart.

**VPS Day 120:** `server/proxy.js` changes committed over multiple sessions have never been deployed to `/opt/peakly-proxy`. Without deployment:
- Two-weekend scoring disabled (7-day weather cap instead of 14)
- iOS native calls blocked (CORS missing `capacitor://localhost`)
- Alert deletion silently fails (missing `DELETE` in ACAM)
- No weather cache for spike protection
- New 30-min fare cache (committed today) also not live

---

## 3. WEATHER & EXTERNAL API

**Open-Meteo usage:**
- `fetchWeather` / `fetchMarine` try VPS proxy first (4s timeout), fall back to direct Open-Meteo ✅
- `forecast_days=14` for weather, `forecast_days=10` for marine ✅ (client-side; VPS still serves 7-day until redeployed)
- localStorage 2hr TTL cache ✅
- Free tier: 10K calls/day. At current scale (pre-Reddit): ~150 unique coord calls per cold load. Headroom vast. ✅

**No rate limit risk at current scale.** The undeployed VPS cache remains the Reddit-spike protection gap.

---

## 4. SECURITY AUDIT

**Travelpayouts API token:** NOT in client code ✅ (server-side only, `process.env.TRAVELPAYOUTS_TOKEN` in proxy.js)

**Supabase anon key:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` exposed in client at app.jsx:26. This is **intentional and safe** — anon keys are designed to be in client code, protected by Supabase RLS policies. ✅

**Sentry DSN:** `9416b032a46681d74645b056fcb08eb7` — in `index.html`. DSNs are public client-side identifiers. Not a secret. ✅

**`.gitignore`:** Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` ✅

**Recent commit audit (today's 2 Cursor commits + yesterday's reports):** No secrets introduced. The Unsplash `ixid` params in photo URLs are public read-only tokens. `TP_MARKER=710303` is a public affiliate marker. ✅

**Security status: CLEAN** — no exposed secrets, no credential leaks.

---

## 5. PERFORMANCE ANALYSIS

**JavaScript payload (cold load, dev path):**

| Asset | Size |
|-------|------|
| app.jsx (Babel-parsed) | ~747 KB |
| Babel Standalone 7.24.7 | ~175 KB |
| React 18.3.1 | ~40 KB |
| ReactDOM 18.3.1 | ~135 KB |
| **Total (dev)** | **~1.10 MB** |

**Production build** (`dist/app.min.js` via deploy.yml): **496.6 KB** (Babel stripped, esbuild minified). Live site serves the production build. The 1.10MB figure is dev-path only. ✅

**Single largest bottleneck:** 404-venue `scoreWeekend` on initial render. 404 × 4 days = 1,616 scoring calls per render cycle. Without cached weather (cold first run) this stalls until batch weather resolves. The synchronous cache-paint pass mitigates it for returning users.

**New performance wins in today's commits:**
- Unsplash photo URLs downsized: `w=400` instead of `w=1200` for card thumbnails (~49KB vs ~177KB per card). First Explore load is ~4× faster for image bytes.
- Fare first wave limited to 12 venues (down from full 404). Parallelism reduced, faster time-to-first-visible-price.
- Day-long local fare cache: returning users paint prices immediately.

**Image lazy loading:** `decoding="async"` on all `<img>` tags ✅. No `loading="lazy"` attribute (images are in a virtual scroll that renders only visible cards — equivalent behavior ✅).

**CDN version audit:**
- React 18.3.1 — current stable ✅
- ReactDOM 18.3.1 — current stable ✅
- Babel 7.24.7 — not latest (7.26.x exists) but pinned intentionally; upgrade carries parse risk on 14K line single-file app. P3 — not during active App Review.

---

## 6. COST ESTIMATE

| Scale | DigitalOcean ($6/mo) | Open-Meteo | Total/mo |
|-------|----------------------|------------|----------|
| Current (<100 MAU) | $6 | Free (<<10K calls/day) | **$6** |
| 1K MAU | $6 | Free (~1,500 calls/day) | **$6** |
| 10K MAU | $6–$12 (may need 2GB RAM) | Free (~15K calls/day) | **$6–$12** |
| 100K MAU | $24 (4GB droplet) + CDN | ~$0 (proxy cache absorbs) | **~$24** |

No cost changes from yesterday. Same analysis applies.

---

## Critical Issues (P0)

### P0: PEAKLY_BUILD not bumped after real app.jsx change

See full analysis above. Two Cursor commits today modified 174 lines of app.jsx without bumping the service worker cache stamp. Returning users receive stale JS from cache until hard refresh or cache expiry.

**Fix:** bump `PEAKLY_BUILD`, `CACHE_NAME`, and `index.html` query param to `20261209a` in one commit.

**Estimated time:** 2 minutes.

---

## High Issues (P1)

### P1-A: 88 ALL_AIRPORTS codes missing from AIRPORT_COORDS (silent distance-filter bypass) — OUTSTANDING 5th DAY

**Problem:** `ALL_AIRPORTS` has 223 entries. `AIRPORT_COORDS` has 206 entries. 88 airports are in the user-facing picker but not in the distance lookup. When a user selects one of these as home airport and applies a Max Flight Hours filter, `flightHours()` returns `null` and ALL 404 venues pass the filter silently. Breaks the distance filter for every international user and ~20 US cities.

**Status:** No change. Today's Cursor commits did not add the missing airports. Code freeze for App Review explains the inaction on prior reports; today's commits prove the freeze has lifted.

**Fix** — paste into `AIRPORT_COORDS` before the closing `};`:

```js
  // ALL_AIRPORTS entries missing from AIRPORT_COORDS (88 airports — distance filter fix)
  LHR:{lat:51.4700,lon:-0.4543},  CDG:{lat:49.0097,lon:2.5479},   AMS:{lat:52.3105,lon:4.7683},
  FRA:{lat:50.0379,lon:8.5622},   IST:{lat:41.2608,lon:28.7418},  DXB:{lat:25.2532,lon:55.3657},
  BKK:{lat:13.6900,lon:100.7501}, SIN:{lat:1.3644,lon:103.9915},  HKG:{lat:22.3080,lon:113.9185},
  ATH:{lat:37.9364,lon:23.9445},  FCO:{lat:41.8003,lon:12.2389},  MAD:{lat:40.4719,lon:-3.5626},
  BCN:{lat:41.2971,lon:2.0785},   VIE:{lat:48.1103,lon:16.5697},  MUC:{lat:48.3537,lon:11.7750},
  YYZ:{lat:43.6777,lon:-79.6248}, YUL:{lat:45.4706,lon:-73.7408}, ICN:{lat:37.4602,lon:126.4407},
  BOM:{lat:19.0896,lon:72.8656},  DEL:{lat:28.5665,lon:77.1031},  DUB:{lat:53.4213,lon:-6.2701},
  MAN:{lat:53.3537,lon:-2.2750},  LGW:{lat:51.1537,lon:-0.1821},  EDI:{lat:55.9500,lon:-3.3725},
  ARN:{lat:59.6519,lon:17.9186},  CPH:{lat:55.6180,lon:12.6560},  HEL:{lat:60.3172,lon:24.9633},
  PRG:{lat:50.1008,lon:14.2600},  WAW:{lat:52.1657,lon:20.9671},  BUD:{lat:47.4298,lon:19.2611},
  MXP:{lat:45.6306,lon:8.7231},   VCE:{lat:45.5053,lon:12.3519},  PSA:{lat:43.6839,lon:10.3927},
  BOD:{lat:44.8283,lon:-0.7156},  OPO:{lat:41.2481,lon:-8.6814},  LIS:{lat:38.7813,lon:-9.1359},
  CMN:{lat:33.3675,lon:-7.5898},  JNB:{lat:26.1392,lon:28.2460},  NBO:{lat:-1.3192,lon:36.9275},
  JRO:{lat:-3.4294,lon:37.0694},  KTM:{lat:27.6966,lon:85.3591},  HND:{lat:35.5494,lon:139.7798},
  KIX:{lat:34.4347,lon:135.2440}, AUH:{lat:24.4330,lon:54.6511},  DOH:{lat:25.2609,lon:51.6138},
  AMM:{lat:31.7226,lon:35.9932},  TLV:{lat:32.0114,lon:34.8867},  BNE:{lat:-27.3842,lon:153.1175},
  PER:{lat:-31.9403,lon:115.9669},MEX:{lat:19.4363,lon:-99.0721}, BOG:{lat:4.7016,lon:-74.1469},
  LIM:{lat:-12.0219,lon:-77.1143},EZE:{lat:-34.8222,lon:-58.5358},HAV:{lat:22.9892,lon:-82.4091},
  YEG:{lat:53.3097,lon:-113.5827},YOW:{lat:45.3225,lon:-75.6692}, CLT:{lat:35.2140,lon:-80.9431},
  MCI:{lat:39.2976,lon:-94.7139}, CVG:{lat:39.0488,lon:-84.6678}, OAK:{lat:37.7213,lon:-122.2208},
  BUR:{lat:34.2007,lon:-118.3585},RSW:{lat:26.5362,lon:-81.7552}, PBI:{lat:26.6832,lon:-80.0956},
  SAV:{lat:32.1276,lon:-81.2021}, TUS:{lat:32.1161,lon:-110.9410},SDF:{lat:38.1744,lon:-85.7360},
  TYS:{lat:35.8138,lon:-83.9940}, PWM:{lat:43.6462,lon:-70.3093}, GRR:{lat:42.8808,lon:-85.5228},
  PTY:{lat:9.0714,lon:-79.3835},  ZIH:{lat:17.6016,lon:-101.4605},MZT:{lat:23.1614,lon:-106.2663},
  AQP:{lat:-16.3411,lon:-71.5831},CUZ:{lat:-13.5357,lon:-71.9387},PUQ:{lat:-53.0026,lon:-70.8549},
  FTE:{lat:-50.6833,lon:-72.0531},KEF:{lat:63.9850,lon:-22.6056}, FAE:{lat:62.0564,lon:-7.2772},
  FNC:{lat:32.6979,lon:-16.7745}, PDL:{lat:37.7412,lon:-25.6979}, SCQ:{lat:42.8963,lon:-8.4151},
  LST:{lat:-41.5453,lon:147.2141},BER:{lat:52.3667,lon:13.5033},  AJA:{lat:41.9236,lon:8.8029},
  CRW:{lat:38.3731,lon:-81.5932}, CWL:{lat:51.3967,lon:-3.3433},  GPI:{lat:3.0497,lon:35.0870},
  PBH:{lat:27.4028,lon:89.4245},  ZTH:{lat:37.7509,lon:20.8843},
```

**Estimated time:** 15 minutes (paste + verify no dup keys + push).

### P1-B: VPS Day 120 — redeploy before any traffic push

**Problem:** `server/proxy.js` changes have never been deployed to `/opt/peakly-proxy`. Today's commits added even more (30-min fare cache). Without deployment: two-weekend scoring disabled, iOS native CORS blocked, alert deletion broken, no spike protection.

**Commands:**
```bash
ssh root@198.199.80.21
cd /tmp && git clone https://github.com/j1mmychu/peakly.git peakly-deploy
cp peakly-deploy/server/proxy.js /opt/peakly-proxy/proxy.js
cd /opt/peakly-proxy && pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Verify: `forecast_days:14`, uptime resets to seconds, `CORS` headers include `capacitor://localhost`.

**Estimated time:** 15 minutes.

---

## Medium Issues (P2)

### P2-A: Bracket-walk count discrepancy (406 vs 404)

Same as prior reports. `node -e` bracket-walk returns 406 entries in VENUES, authoritative category regex is 404. 2-object difference consistent with nested sub-objects. Not a data integrity issue — no duplicate IDs, no missing render-critical fields. P2 investigation when time allows.

### P2-B: 23 stale remote branches (3 new from today)

**Current stale branches:**
- 15 `claude/*` branches (unchanged from last week)
- 5 `cursor/*` branches (`lock-zoom-faster-cards-a552`, `testflight-images-fares-a552` just merged but not deleted; `bundle-venue-photos-a552`, `phone-testflight-c015`, `finish-peakly-ship-c015` open/unmerged)
- `fix-appjsx-final`, `restore-appjsx`, `test-small`

The two cursor branches that merged today (`lock-zoom-faster-cards-a552`, `testflight-images-fares-a552`) should be deleted. The active work branches (`finish-peakly-ship-c015`) should not be touched.

**Cleanup command (safe branches only):**
```bash
for branch in claude/analyze-test-coverage-WVIsT claude/code-review-cleanup-HjoCS claude/condense-alert-page-jzdLo claude/enhance-loading-screen-rZ1dc claude/fix-app-jsx-content claude/implement-todo-lNL7W claude/improve-peakly-ui-UHCHG claude/improve-scoring-system-XYGY6 claude/product-reliability-assessment-w0poL claude/redesign-front-page-EndKs claude/review-peakly-ux-UQ0Qu claude/simplify-alerts-page-2ejGB claude/simplify-profile-page-Bi2Tc claude/standardize-venue-data-CufiQ claude/streamline-onboarding-account-97XRR cursor/testflight-images-fares-a552 cursor/lock-zoom-faster-cards-a552 fix-appjsx-final restore-appjsx test-small; do
  git push origin --delete $branch 2>/dev/null && echo "deleted $branch" || echo "skip $branch"
done
```

**Estimated time:** 5 minutes.

---

## Post-Freeze First Commit — Updated Queue

Today's Cursor commits confirm the code freeze is lifted. Priority queue for next manual commit:

| Item | Status | Priority |
|------|--------|----------|
| **Bump PEAKLY_BUILD to `20261209a`** | 🚨 P0 — do now | **P0** |
| AIRPORT_COORDS: add 88 missing airports | ✅ still needed | P1 |
| VPS redeploy | Manual SSH action | P1 |

**The P0 (cache bump) should go in immediately.** A 2-minute commit that prevents every returning user from getting stale JS. This should have gone with the Cursor commits today but didn't. Do it standalone — it unblocks the AIRPORT_COORDS paste which should follow immediately.

---

## What Breaks First at Scale

**The VPS proxy is the single point of failure at scale.** The undeployed `server/proxy.js` is the difference between surviving a Reddit spike and burning through Open-Meteo's 10K daily free-tier calls in under 10 minutes. At 1,000 concurrent users hitting the same venue set, without the shared 2hr cache, that's 1,000 × ~150 coords = 150,000 upstream calls — 15× the daily limit in one burst. The app falls back gracefully ("conditions unavailable"), but that's a reputation-killing first impression the day a Reddit post lands. **Deploy the VPS proxy before any traffic push. Period.**

The secondary failure mode, now newly relevant with the unfrozen codebase: **every app.jsx edit must bump the cache stamp, or the service worker turns each deployment into a partial rollout.** New code runs for first-time visitors, old code runs for anyone who visited before. Today's commits created exactly this split. The P0 above is the fix.

---

*Report generated: 2026-12-09 by DevOps agent.*
