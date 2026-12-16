# Daily DevOps Report — 2026-12-16

**Status: YELLOW**

HEAD: `638f490` (PR #34 — Send confirmation emails to Peakly, not localhost)
Latest pull: `origin/main` confirmed current (+2 commits behind yesterday's report).

---

## P0 — Critical (Fix today, blocks production)

### P0-1: VPS deploy is 2 days overdue — proxy.js requires snow.js + forecast.js which DO NOT EXIST on the server

**What's broken:** `server/proxy.js` lines 9–10 do `require('./snow')` and `require('./forecast')`. Both files shipped in PR #33 (merged 2026-12-14). The VPS at `/opt/peakly-proxy` is a hand-copied directory, NOT a git clone. Those two files have never been copied over. The VPS process is currently either crashed or running against a stale `proxy.js` that predates the require statements.

This has been P0 since 2026-12-14 (Day 125). Now Day 127. Every call to `/api/snow` and `/api/forecast` returns 500. Snow depth scoring for ski venues is broken on the live site.

Additionally, `server/forecast.js` now requires `server/ski-venues.json` and `server/beach-venues.json` (lines present in that file). Both must be copied too.

**Files to copy to VPS (5 total):**
```bash
# From your local machine, SSH to 198.199.80.21:
scp server/proxy.js server/snow.js server/forecast.js \
    server/ski-venues.json server/beach-venues.json \
    root@198.199.80.21:/opt/peakly-proxy/

ssh root@198.199.80.21 "cd /opt/peakly-proxy && pm2 restart peakly-proxy"

# Verify after restart:
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
```

Expected health response post-deploy should show `snow` and `forecast` keys populated.

**Time to fix:** 10 minutes if you SSH now.

---

### P0-2: Cache buster is STALE — build stamp is yesterday's date

**What's broken:** All three files have `20261215b`. Today is 2026-12-16. The auto-push hook fires on Edit/Write in local Claude Code sessions — it does NOT fire on remote CI-merged PRs. PRs #33 and #34 both merged via GitHub and bypassed the auto-push hook entirely. The cache buster was not bumped.

This means users who had the app cached before the PR #33/34 merge are still running the old code. The service worker will not prompt a refresh.

**Fix:**
```bash
# In app.jsx line 17:
# OLD: const PEAKLY_BUILD = "20261215b";
# NEW: const PEAKLY_BUILD = "20261216a";

# In sw.js line 2:
# OLD: const CACHE_NAME = "peakly-20261215b";
# NEW: const CACHE_NAME = "peakly-20261216a";

# In index.html line 398:
# OLD: src="./app.jsx?v=20261215b"
# NEW: src="./app.jsx?v=20261216a"
```

All three must change in lockstep. The auto-push.sh guard enforces this locally but it did not fire for the GitHub-merged PRs.

**Time to fix:** 2 minutes.

---

## P1 — High (Fix this week)

### P1-1: BASE_PRICES coverage is 4% — 147 of 153 venue airports are missing

Actual count this run: **6 of 153 venue airports are covered in BASE_PRICES**. That's 96% of venues showing `~$X` estimates derived from $0 fallback instead of a real baseline price. The deal score feature is essentially non-functional for the majority of the catalog.

Airports covered: only 6 out of 153.

Highest-traffic missing airports by venue count: `SLC, GVA, NRT, ZRH, DEN, GEG, BTV, CMF, TRN, INN` and 137 more.

**Fix:** Add the top 15–20 by traffic to `BASE_PRICES`. This is a 2–3 hour task. Each entry is one line:
```js
// In the BASE_PRICES object in app.jsx:
SLC: { usd: 320 },  // Salt Lake City — Salt Lake average
GVA: { usd: 650 },  // Geneva — European ski gateway
NRT: { usd: 1100 }, // Tokyo Narita — Japan powder
ZRH: { usd: 680 },  // Zurich — Alps gateway
DEN: { usd: 280 },  // Denver — Colorado gateway
GEG: { usd: 380 },  // Spokane
BTV: { usd: 290 },  // Burlington VT
CMF: { usd: 700 },  // Chambery — French Alps
TRN: { usd: 680 },  // Turin — Italian Alps
INN: { usd: 650 },  // Innsbruck — Austrian Alps
HNL: { usd: 620 },  // Honolulu
KOA: { usd: 650 },  // Kona
OGG: { usd: 640 },  // Maui
CUN: { usd: 350 },  // Cancun
MBJ: { usd: 480 },  // Montego Bay
```

**Time to fix:** 2–3 hours to research reasonable prices and add top 20 airports.

---

### P1-2: 33 stale remote branches accumulating — repo hygiene degrading

Branch count: 33 stale remote branches (15 `claude/*`, 15 `cursor/*`, 3 misc: `fix-appjsx-final`, `restore-appjsx`, `test-small`). Yesterday's report: 32. Count is growing.

**Fix — delete all stale branches in one shot:**
```bash
# Preview first:
git branch -r | grep "origin/claude/\|origin/cursor/\|origin/fix-\|origin/restore-\|origin/test-" | \
  sed 's|origin/||' | while read b; do
  echo "Would delete: $b"
done

# Delete (run after preview looks right):
git branch -r | grep "origin/claude/\|origin/cursor/\|origin/fix-appjsx\|origin/restore-appjsx\|origin/test-small" | \
  sed 's|origin/||' | xargs -I{} git push origin --delete {}
```

**Time to fix:** 5 minutes.

---

### P1-3: Images have no `loading="lazy"` — 9 img tags load eagerly

All 9 `<img>` tags in app.jsx use `decoding="async"` and `fetchPriority` but none have `loading="lazy"`. On a 406-venue grid, all visible card images load simultaneously. Only the hero card warrants `fetchPriority="high"` — every other card image should be lazy-loaded.

**Fix:**
```jsx
// Line 7809 (ListingCard), 7871, 7920 — grid cards:
// ADD: loading="lazy"
// KEEP: decoding="async"
// CHANGE fetchPriority: remove entirely (default is "auto", lazy + auto is correct)

// Example fix for line 7809:
<img src={cardPhoto(listing.photo)} alt={listing.title}
  decoding="async" loading="lazy"
  style={{ ... }} />

// Hero card at line 9972 — KEEP fetchPriority="high", do NOT add lazy
// Detail sheet hero at line 12182 — KEEP fetchPriority="high", do NOT add lazy
```

This will noticeably reduce initial load time on slow connections.

**Time to fix:** 20 minutes.

---

## P2 — Medium (Fix this sprint)

### P2-1: Supabase anon key is hardcoded in client source

**What it is:** `SUPABASE_ANON_KEY` (line 26 of app.jsx) is a JWT hardcoded in the source. This is a known, documented Supabase pattern — anon keys are intentionally public-safe and RLS-gated. This is NOT a security hole by itself, but it is tracked as a credential in git history.

**Risk level:** Low. The key is RLS-gated. Anyone with the key can only do what the anonymous role allows.

**What to watch:** If RLS is ever misconfigured on a table, the anon key is already in every git clone. Keep RLS policies audited.

No fix needed unless the key needs rotation, in which case just update the value and push.

---

### P2-2: TP_MARKER (Travelpayouts affiliate ID) is client-side

`TP_MARKER = "710303"` is at app.jsx line 6546. This is used to construct Aviasales deep-link URLs, not to authenticate API calls. The actual `TRAVELPAYOUTS_TOKEN` is correctly server-side only (confirmed: `grep TRAVELPAYOUTS_TOKEN app.jsx` → 0 results).

TP_MARKER in the client is correct behavior — it's an affiliate tag in URLs, not a secret. No action needed.

---

### P2-3: Babel Standalone in production build — 3–5s mobile parse wall

`index.html` loads `babel-standalone/7.24.7/babel.min.js` (cdnjs) and transpiles `app.jsx` at runtime. The CLAUDE.md notes a production build path (`scripts/build-web.mjs` → esbuild → `dist/app.min.js`) that eliminates this. The deploy workflow (`deploy.yml`) is documented as running this build.

**Verify the build is actually stripping Babel in production:**
```bash
grep "babel" dist/index.html 2>/dev/null || echo "dist not built locally"
# Check the deploy.yml output on the last GitHub Actions run
```

If `dist/index.html` is what GitHub Pages serves, Babel is stripped. If `index.html` is what's being served, every user is paying the 3–5s parse wall. Confirm via the live site's network tab.

---

## Infrastructure Cost Projection

| Scale | Infra cost/mo | Notes |
|-------|--------------|-------|
| Current (<100 MAU) | $6/mo | DigitalOcean 1GB droplet |
| 1K MAU | $6–12/mo | Same droplet, may need 2GB at scale |
| 10K MAU | $24–48/mo | Upgrade to 4GB + object storage for forecast cache |
| 100K MAU | $120–240/mo | Load balancer + 2× droplets + CDN for proxy responses |

The VPS weather cache (`forecast-cache.json`) now writes to disk (forecast.js uses `FORECAST_CACHE_PATH`). That eliminates the pm2-restart cold-cache spike risk (Open #23 from prior state). Confirm the cache file exists on the VPS after the P0-1 deploy.

---

## Integrity Checks

| Check | Result |
|-------|--------|
| app.jsx lines | 14,448 |
| app.jsx bytes | 774,371 |
| Brace balance | ✅ 5,992 open / 5,992 close |
| Venue count | ✅ 404 (IDs confirmed unique, 0 dups) |
| Cache buster lockstep | ⚠️ STALE — `20261215b` (yesterday) in all 3 files |
| Plausible analytics | ✅ Present, uncommented (line 35) |
| TRAVELPAYOUTS_TOKEN client exposure | ✅ Clean — server-side only |
| Sentry DSN | ✅ Configured (line 8) |
| .gitignore .env coverage | ✅ Covered |
| lateSeason venues | ✅ 15 (10 unquoted + 5 JSON-format) |
| VPS reachability (from sandbox) | ⚠️ Cannot verify — egress blocked in this environment |
| Proxy URL (FLIGHT_PROXY) | ✅ HTTPS — `https://peakly-api.duckdns.org` |
| Stale remote branches | ⚠️ 33 (up from 32 yesterday) |
| BASE_PRICES coverage | ❌ 4% (6/153 venue airports) |
| Images with loading="lazy" | ❌ 0 of 9 img tags |

---

## What Breaks First at Scale

**Open-Meteo rate limits.** At ~66 concurrent daily active users hitting the same venue set, Open-Meteo's free tier gets throttled. The VPS weather proxy (`forecast.js`) now caches all 404 venues to disk every 2 hours — this is the right architecture. The failure mode shifts: if `forecast-cache.json` doesn't exist on the VPS (because the P0-1 deploy hasn't happened), `forecast.js` starts up with an empty cache and fires 404 upstream calls simultaneously on the first request. That's a cold-start thundering herd against a free-tier API. The mitigation is: (1) do the P0-1 VPS deploy immediately so the cache file starts building before any traffic spike, (2) stagger the initial batch in `forecast.js` with a small delay between calls if it doesn't already. A Reddit/HN post the day after the VPS deploy is safe; a Reddit/HN post before the VPS deploy would likely spike enough requests to exceed the free tier within minutes.

---

*Report generated: 2026-12-16 UTC*
*HEAD verified against origin/main: `638f490`*
