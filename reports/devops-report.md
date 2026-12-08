# DevOps Report — 2026-12-08 (RED)

**Status: 🔴 RED — VPS Day 119 undeployed (last healthy: 2026-08-11). Cache stamp 38 days stale (code freeze, correct — no action). App Review MISSED +25 days. Dec 13 reply deadline = 5 days left. AIRPORT_COORDS P1 fix outstanding 4th consecutive report (88 airports). 20 stale remote branches unchanged.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from committed `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy. Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 7)

| Item | Dec 7 | Dec 8 (today) |
|------|-------|----------------|
| VPS status | Day 118 | 🚨 **Day 119** |
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261031a` stale (37d) | 🚨 **`20261031a` — 38 days stale (code freeze, correct)** |
| App Review hard stop | MISSED +24 days | 🚨 **MISSED +25 days. Dec 13 deadline = 5 days left.** |
| New app.jsx commits | 0 (37d) | **0 — 38 days no code commits (last: 2026-10-31)** |
| Stale remote branches | 20 | **20 — unchanged** |
| Venue count (authoritative) | 404 (134 ski / 270 beach) | ✅ **404 (134 ski / 270 beach) — grep-authoritative unchanged** |
| `lateSeason:true` flags | "15 confirmed" | ✅ **15 VERIFIED — Content/PM agent error CORRECTED (see below)** |
| `FOR`/`NAT` in AP_CONTINENT | ⚠️ "missing" per Content | ✅ **CONFIRMED PRESENT — Content/PM agent error CORRECTED (see below)** |
| Braces balanced | ✅ 5684/5684 | ✅ **5684/5684** |
| AIRPORT_COORDS gap | 88 | 🚨 **88 — fix provided Dec 5–7, still not applied. 4th consecutive report. P1.** |
| BASE_PRICES coverage | 100% | ✅ **100%** |
| Plausible analytics | ✅ | ✅ present, uncommented, `defer` |
| Sentry DSN | ✅ live | ✅ live (`9416b032a46681d74645b056fcb08eb7`) |
| Proxy URL | ✅ HTTPS duckdns | ✅ HTTPS `peakly-api.duckdns.org` |
| TP token in client | ✅ absent | ✅ absent (server-side only via `process.env.TRAVELPAYOUTS_TOKEN`) |
| Image lazy loading | ✅ | ✅ |
| `.gitignore` | ✅ | ✅ covers .env, .p8, .pem, .key, .p12 |
| `GEAR_ITEMS` | ✅ 0 | ✅ 0 — Amazon cut for v1 confirmed |
| SUPABASE_ANON_KEY | ✅ intentional | ✅ anon key in client per architecture — intentional, RLS-gated, public-safe |

---

## ⚠️ AGENT ERROR CORRECTIONS — Two Multi-Day Misfires

### Correction 1: lateSeason flags — all 15 CONFIRMED PRESENT (not 5 missing)

Content (Dec 7) and PM (v234) both reported "5 confirmed missing lateSeason flags: snowbird, zermatt, verbier, val-thorens, engelberg." This is **wrong**. Manual verification today:

- `snowbird` — `"lateSeason": true` at app.jsx line 854 ✅
- `zermatt` — `"lateSeason": true` at app.jsx line 1161 ✅
- `engelberg` — `"lateSeason": true` at app.jsx line 1184 ✅
- `verbier` — `"lateSeason": true` at app.jsx line 1756 ✅
- `val-thorens` — `"lateSeason": true` at app.jsx line 1779 ✅

All 15 venues from CLAUDE.md's authoritative list are present. The 15 entries span two formats:
- Bare: `lateSeason:true` (whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch)
- Quoted JSON: `"lateSeason": true` (snowbird, zermatt, engelberg, verbier, val-thorens)

**Root cause of agent error:** both agents grepped only for bare `lateSeason:true`, missed the quoted JSON format used by the batch-pasted venues. CLAUDE.md's own warning about this grep pattern ("a double-quoted-value grep only sees the compact 156") went unread. The agents have now misfired this for 2 consecutive reports.

**Action:** no code fix needed. lateSeason scoring is correct. P0 that PM v234 elevated based on this finding is **invalid** — do not act on it.

### Correction 2: AP_CONTINENT FOR/NAT — CONFIRMED PRESENT (not missing)

Content (Dec 7) and PM (v234) reported "AP_CONTINENT gaps: FOR/NAT." This is **wrong**. Verified today:

- `FOR` (Fortaleza, Brazil) — `"FOR":"latam"` at app.jsx line 442 ✅
- `NAT` (Natal, Brazil) — `"NAT":"latam"` at app.jsx line 462 ✅

Corresponding venues `beach_jericoacoara` (ap:`FOR`) and `beach_pipa_brazil` (ap:`NAT`) have valid AP_CONTINENT lookup. The venue integrity guard would NOT block on these. The Content agent was wrong.

**Action:** no code fix needed. The P1 elevation in PM v234 for "first post-freeze commit will fail the guard" due to FOR/NAT is **invalid**.

---

## 1. LIVE SITE HEALTH

**app.jsx:** 14,256 lines / 759,749 bytes (~742 KB). 38 days since last code commit — expected during App Review hold.

**Cache buster:** `PEAKLY_BUILD = "20261031a"` / `CACHE_NAME = "peakly-20261031a"` — 38 days stale. Code freeze behavior. Auto-push will bump on next Edit/Write. No action needed until freeze lifts.

**CDN dependencies (index.html):**
- React 18.3.1 — cdnjs ✅
- ReactDOM 18.3.1 — cdnjs ✅
- Babel Standalone 7.24.7 — cdnjs ✅ (dev path only; prod build strips it via `deploy.yml`)
- Plus Jakarta Sans — Google Fonts CDN ✅
- Plausible — `plausible.io/js/script.js`, `defer`, `data-domain="j1mmychu.github.io/peakly"` ✅
- Sentry — `js.sentry-cdn.com/9416b032a46681d74645b056fcb08eb7.min.js`, `defer` ✅

**Brace balance:** 5684 / 5684 ✅

**Venue count:**
- Authoritative (category regex): **404** (134 ski / 270 beach) ✅
- Bracket-walk method: 406 — persistent 2-object discrepancy (nested sub-objects, not phantom entries). P2 investigation, not a data bug.

**lateSeason flags:** 15 — confirmed all present (10 bare-format + 5 quoted-JSON). See Correction 1 above.

---

## 2. FLIGHT PROXY STATUS

**Proxy URL:** `const FLIGHT_PROXY = "https://peakly-api.duckdns.org"` — HTTPS ✅. No HTTP exposure.

**TP_MARKER:** `710303` in client code. This is the **affiliate marker**, not the API token. The actual `TRAVELPAYOUTS_TOKEN` is server-side only in `server/proxy.js` via `process.env.TRAVELPAYOUTS_TOKEN`. ✅

**fetchTravelpayoutsPrice:** Has proper error handling, falls back to `BASE_PRICES` estimate when proxy unavailable ✅. Live fare sanity check: `duffelTripDays`/`duffelWrongLength` guard prevents stale fares from being labeled LIVE ✅.

**VPS Day 119:** `server/proxy.js` changes committed 2026-08-11 have never been deployed to `/opt/peakly-proxy`. Without deployment:
- Two-weekend scoring disabled (7-day weather cap)
- iOS native calls blocked (CORS missing `capacitor://localhost`)
- Alert deletion silently fails (missing `DELETE` in `Access-Control-Allow-Methods`)
- No weather cache for spike protection

---

## 3. WEATHER & EXTERNAL API

**Open-Meteo usage:**
- `fetchWeather` / `fetchMarine` try VPS proxy first (4s timeout), fall back to direct Open-Meteo ✅
- Batch size: `BATCH_SIZE = 100`, `THROTTLE_MS = 500ms` ✅
- Priority tier: top 200 venues on first load ✅
- localStorage 2hr TTL cache: synchronous cache paint before any network request ✅
- Free tier: 10K calls/day. At current scale (pre-Reddit): ~150 unique coord calls per cold load. Headroom vast. VPS proxy cache (when deployed) brings real upstream to ~12/hr. ✅

---

## 4. SECURITY AUDIT

**Travelpayouts API token:** NOT in client code ✅ (server-side only, `process.env.TRAVELPAYOUTS_TOKEN` in proxy.js)

**Supabase anon key:** Exposed in client — intentional and safe (anon key, designed to be in client code, protected by Supabase RLS policies). ✅

**Sentry DSN:** `9416b032a46681d74645b056fcb08eb7` — in `index.html`. DSNs are public client-side identifiers. Not a secret. ✅

**`.gitignore`:** Covers `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.p8`, `*.mobileprovision` ✅

**Recent commit audit (last 10 commits):** All are daily report files (`reports/*.md`). Zero app.jsx / server / credential changes. No secrets introduced. ✅

**TP_MARKER `710303`:** Public affiliate marker. Harmless in client code. ✅

**Security status: CLEAN** — no exposed secrets, no credential leaks.

---

## 5. PERFORMANCE ANALYSIS

**JavaScript payload (cold load, dev path):**

| Asset | Size |
|-------|------|
| app.jsx (Babel-parsed) | ~742 KB |
| Babel Standalone 7.24.7 | ~175 KB |
| React 18.3.1 | ~40 KB |
| ReactDOM 18.3.1 | ~135 KB |
| **Total** | **~1.09 MB** |

**Production build** (`dist/app.min.js` via deploy.yml): ~439 KB (Babel stripped). Live site serves the production build. The 1.09MB figure is dev-path only. ✅

**Single largest bottleneck:** 404-venue `scoreWeekend` on initial render. 404 venues × 4 days = 1,616 scoring calls per render cycle. Without cached weather data (cold first run), this stalls until batch weather resolves. The synchronous cache-paint pass mitigates it for returning users.

**Image lazy loading:** ✅

**CDN version audit:**
- React 18.3.1 — current stable ✅
- ReactDOM 18.3.1 — current stable ✅
- Babel 7.24.7 — not latest (7.26.x exists) but pinned intentionally; upgrade carries parse risk on 14K line single-file app. P3 — don't touch during App Review hold.

---

## 6. COST ESTIMATE

| Scale | DigitalOcean ($6/mo) | Open-Meteo | Total/mo |
|-------|----------------------|------------|----------|
| Current (<100 MAU) | $6 | Free (<<10K calls/day) | **$6** |
| 1K MAU | $6 | Free (~1,500 calls/day) | **$6** |
| 10K MAU | $6–$12 (may need 2GB RAM) | Free (~15K calls/day) | **$6–$12** |
| 100K MAU | $24 (4GB droplet) + CDN | ~$0 (proxy cache absorbs) | **~$24** |

**Cost optimization notes:**
1. VPS proxy weather cache (once deployed) eliminates nearly all Open-Meteo upstream calls at scale — already written, just undeployed. Most impactful fix available.
2. GitHub Pages: free forever. No action needed.
3. Supabase free tier: 500MB database, 50K monthly active users. Well within range for years.

---

## Critical Issues (P0)

None today. App loads, scores, and renders correctly. Proxy fallback to direct Open-Meteo means weather still works without VPS. **lateSeason scoring confirmed correct (all 15 flags present).**

---

## High Issues (P1)

### P1-A: 88 ALL_AIRPORTS codes missing from AIRPORT_COORDS (silent distance-filter bypass) — OUTSTANDING 4th DAY

**Problem:** `ALL_AIRPORTS` has 223 entries. `AIRPORT_COORDS` has 206 entries. 88 airports are in the picker but not in the distance lookup. When a user selects LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, ATH, CLT, CVG, MCI, OAK, etc. as home airport and sets a Max Flight Hours filter, `flightHours()` returns `null` and ALL 404 venues pass the filter silently. This breaks the distance filter for every international user and ~20 US cities.

**Fix** — paste into `AIRPORT_COORDS` in `app.jsx` before the closing `};` of that object. This is the same block provided Dec 5, 6, and 7:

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

**Estimated time:** 15 minutes (paste + verify no dup keys + push). Pure data addition.

**Note:** This is the 4th consecutive report with this finding unactioned. The code freeze for App Review is the reason. Queue confirmed for first post-freeze commit.

### P1-B: VPS Day 119 — redeploy before any traffic push

**Problem:** `server/proxy.js` changes committed 2026-08-11 have never been deployed. 119 days behind. VPS itself was confirmed healthy 2026-08-11 — issue is undeployed code only.

**Commands:**
```bash
ssh root@198.199.80.21
cd /tmp && git clone https://github.com/j1mmychu/peakly.git peakly-deploy
cp peakly-deploy/server/proxy.js /opt/peakly-proxy/proxy.js
cd /opt/peakly-proxy && pm2 restart peakly-proxy
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Verify: `forecast_days:14`, `apns:configured` or `apns:unconfigured`, uptime resets to seconds.

**Estimated time:** 15 minutes.

---

## Medium Issues (P2)

### P2-A: Bracket-walk count discrepancy (406 vs 404)

Same as prior reports. `node -e` bracket-walk returns 406 entries in VENUES, authoritative category regex is 404. 2-object difference consistent with nested sub-objects. Not a data integrity issue — no duplicate IDs found, no missing render-critical fields. P2 investigation when code freeze lifts.

### P2-B: 20 stale remote branches unchanged

Same 20 branches for weeks. All `claude/*`, `cursor/*`, `fix-appjsx-final`, `restore-appjsx`, `test-small`. App Review hold makes touching these low priority.

**Cleanup command (run after App Review resolves):**
```bash
for branch in claude/analyze-test-coverage-WVIsT claude/code-review-cleanup-HjoCS claude/condense-alert-page-jzdLo claude/enhance-loading-screen-rZ1dc claude/fix-app-jsx-content claude/implement-todo-lNL7W claude/improve-peakly-ui-UHCHG claude/improve-scoring-system-XYGY6 claude/product-reliability-assessment-w0poL claude/redesign-front-page-EndKs claude/review-peakly-ux-UQ0Qu claude/simplify-alerts-page-2ejGB claude/simplify-profile-page-Bi2Tc claude/standardize-venue-data-CufiQ claude/streamline-onboarding-account-97XRR cursor/finish-peakly-ship-c015 cursor/phone-testflight-c015 fix-appjsx-final restore-appjsx test-small; do
  git push origin --delete $branch
done
```

**Estimated time:** 5 minutes.

---

## Post-Freeze First Commit — Confirmed Queue (corrected vs. PM v234)

PM v234 listed the following for first post-freeze commit, based partly on the erroneous agent findings above. **Corrected queue:**

| Item | Status | Priority |
|------|--------|----------|
| AIRPORT_COORDS: add 88 missing airports | ✅ still needed | P1 |
| lateSeason: add 5 flags (snowbird/zermatt/verbier/val-thorens/engelberg) | ❌ NOT NEEDED — all 5 confirmed present | ~~P1~~ cancelled |
| AP_CONTINENT: add FOR/NAT | ❌ NOT NEEDED — both confirmed present | ~~P1~~ cancelled |
| FLL in AIRPORT_COORDS | ✅ already present | already done |
| Venue guard integrity check | Will auto-pass once AIRPORT_COORDS gap closed | unblocked |

The first post-freeze commit is a single data-only change: paste the 88 AIRPORT_COORDS entries. Everything else the agents flagged is either already correct or already present.

---

## What Breaks First at Scale

**The VPS proxy is the single point of failure at scale.** The undeployed `server/proxy.js` is the difference between surviving a Reddit spike and burning through Open-Meteo's 10K daily free-tier calls in under 10 minutes. At 1,000 concurrent users hitting the same venue set, without the shared 2hr cache, that's 1,000 × ~150 coords = 150,000 upstream calls — 15× the daily limit in one burst. Direct Open-Meteo has no hard rate limiting, but the free tier throttles requests, returning degraded/empty responses. The app falls back gracefully (shows estimate scores), but "conditions unavailable" for all users simultaneously is a reputation-killing first impression the day a Reddit post lands. **Deploy the VPS proxy before any traffic push. Period.**

---

*Report generated: 2026-12-08 by DevOps agent.*
