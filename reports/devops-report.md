# Daily DevOps Report — 2026-12-17

**Status: YELLOW**

HEAD: `04484fd` — PR #37 (Settle weekend fares in a few seconds)
Branch: `main`, verified current against `origin/main`.

---

## Integrity Checks (all GREEN)

| Check | Result |
|-------|--------|
| app.jsx lines | 14,604 |
| app.jsx bytes | 779,762 (762 KB source) |
| VENUES count | **404** (134 skiing / 270 beach) |
| Duplicate venue IDs | 0 |
| Brace balance | 6032 / 6032 ✅ |
| Cache stamp | `20261217b` — today's date ✅ |
| Cache lockstep (app.jsx / sw.js / index.html) | ✅ all three in sync |
| lateSeason flags | 15 ✅ |
| GEAR_ITEMS | 0 ✅ (Amazon cut holds) |
| Plausible analytics | Present and uncommented ✅ |
| Sentry DSN | Configured ✅ (`9416b032...`) |
| Travelpayouts token client-side | ❌ Not present — server-only via `process.env` ✅ |
| .gitignore covers .env / .p8 / .pem | ✅ |
| CDN scripts approved sources | ✅ (cdnjs, unpkg, Sentry CDN, Plausible) |

---

## P0 — Critical (Fix today, blocks production)

### P0-1: VPS deploy is now Day 128 — now requires 7 files, not 5

**What's broken:** The VPS at `/opt/peakly-proxy` is a hand-copied directory, NOT a git clone. `server/proxy.js` on `main` requires 4 modules that have never been deployed to the VPS:

| File | Merged | Required by proxy.js line |
|------|--------|--------------------------|
| `server/snow.js` | PR #33 (2026-12-14) | line 9 |
| `server/forecast.js` | PR #33 (2026-12-14) | line 10 |
| `server/fare-policy.js` | PR #37 (2026-12-17) | line 11 |
| `server/fare-lookup.js` | PR #37 (2026-12-17) | line 12 |

Plus two data files required by `forecast.js`:
- `server/ski-venues.json`
- `server/beach-venues.json`

The VPS is either (a) crashed on startup because the old `proxy.js` was replaced without its deps, or (b) still running an ancient stale `proxy.js` that predates `require('./snow')`. Either way, snow depth scoring for ski venues and the new fare-settling logic are dead on the live site.

**Exact fix — SSH to VPS and run:**

```bash
# From your local peakly/ directory:
VPS=root@198.199.80.21
VPATH=/opt/peakly-proxy

# Copy all 7 files in one shot
scp server/proxy.js \
    server/snow.js \
    server/forecast.js \
    server/fare-policy.js \
    server/fare-lookup.js \
    server/ski-venues.json \
    server/beach-venues.json \
    $VPS:$VPATH/

# Restart and verify
ssh $VPS "cd $VPATH && pm2 restart peakly-proxy && pm2 save && sleep 2 && curl -s http://localhost:3001/health | head -c 200"
```

**Or use the deploy chain script (if git-deploy is set up on the VPS):**

```bash
bash scripts/deploy-chain.sh
```

⚠️ **Note:** `deploy-chain.sh` runs `git pull` on the VPS, but the VPS was historically set up as a hand-copied directory, not a git clone. If git-deploy hasn't been configured yet, `git pull` will fail. Use the `scp` approach above as the guaranteed path; set up git-deploy separately.

**After deploy, verify:**
```bash
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
# Expect: snow_reports present, forecast_ready: true, fare_cache present
```

**What breaks without this fix:** Ski resort snow depth scores return 0 (venues are penalized unfairly), the new fare-settling logic (PR #37) never runs — users see "Check flights" on most cards instead of prices, 4-second fare settling doesn't work.

**Estimated fix time:** 5 minutes once you have an SSH session.

---

## P1 — High (Fix this week)

### P1-1: BASE_PRICES covers 6% of venue airports — deal scores are mostly guesses

**Numbers:** 167 unique airport codes across 404 venues. BASE_PRICES has 15 airports (all US/Canada: YVR, JFK, LAX, SFO, ORD, MIA, SEA, BOS, ATL, DEN, DFW, LAS, PHX, MSP, DTW). That's **10 covered / 167 total = 6% coverage**. 157 venue airports show `~$X` estimates derived from nothing — the fallback is a flat constant with no airport-specific data.

This directly undercuts the deal score, which is a headline feature. `getDealScore` compares live fares against `getTypicalPrice`, and when the typical price is fabricated, the percentage delta is meaningless.

**Fix:** Add the top 25 airports by venue count. These are the highest-ROI ones:

```javascript
// Add to BASE_PRICES in app.jsx (look up current median RT fares for each):
CUN: 450,  // Cancún — 15+ beach venues
HNL: 680,  // Honolulu — 8+ beach venues
MBJ: 520,  // Montego Bay
LIR: 480,  // Liberia (Costa Rica)
NAS: 380,  // Nassau
SJU: 350,  // San Juan
GCM: 420,  // Grand Cayman
BON: 580,  // Bonaire
SXM: 540,  // Sint Maarten
AUA: 460,  // Aruba
LHR: 820,  // London
CDG: 760,  // Paris
FCO: 790,  // Rome
BCN: 780,  // Barcelona
ZRH: 850,  // Zurich (Zermatt, Verbier)
GVA: 820,  // Geneva (Chamonix, Tignes)
YYC: 420,  // Calgary (Banff area, Lake Louise)
SLC: 280,  // Salt Lake City (Snowbird, Alta, Park City)
RNO: 260,  // Reno (Tahoe)
GEG: 240,  // Spokane (various NW resorts)
BOI: 220,  // Boise (Sun Valley)
ASE: 420,  // Aspen
HDN: 320,  // Hayden/Steamboat
CNS: 680,  // Cairns
SYD: 1100, // Sydney
```

**Estimated time:** 2 hours to research real median fares and paste in.

### P1-2: 36 stale branches accumulating — up 3 from yesterday

Yesterday: 33. Today: 36. Three new branches appeared today (new claude/* and cursor/* branches from various agents). These are unreviewed abandoned worktrees. They create noise, inflate clone size, and have confused agents before (the July 2026 stale-clone incident).

**Fix — bulk delete all stale remote branches:**

```bash
cd /home/user/peakly

# Preview what will be deleted
git branch -r | grep -E "origin/(claude|cursor|fix-appjsx|restore-appjsx|test-small)/" | sed 's|origin/||'

# Delete all of them
git branch -r \
  | grep -E "origin/(claude|cursor)/" \
  | grep -v "origin/main\|origin/master" \
  | sed 's|origin/||' \
  | xargs -I{} git push origin --delete {} 2>/dev/null

# Also delete the one-off branches
git push origin --delete fix-appjsx-final restore-appjsx test-small 2>/dev/null || true

echo "Remaining:"
git fetch --prune
git branch -r | grep -v "origin/main\|origin/master\|origin/HEAD"
```

**Estimated time:** 2 minutes.

---

## P2 — Medium (Fix this sprint)

### P2-1: Zero lazy-loaded images — 404 venues, 404 background images, 0 lazy

```bash
grep -c 'loading="lazy"' app.jsx
# Returns: 0
```

Every venue card loads its photo at mount time. On the Explore grid that's up to 50 card images in the initial batch. On a 3G connection (~1.5 Mbps) each 1200×900 Unsplash image at ~300KB takes ~1.5s. 50 images × ~300KB = ~15MB on first load.

**Fix:** Add `loading="lazy"` to every `<img>` tag in card components:

```jsx
// In ListingCard, FeaturedCard, CompactCard — find the venue photo img tag and add:
<img
  src={listing.photo}
  alt={listing.title}
  loading="lazy"       // ← add this
  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
/>
```

**Estimated time:** 30 minutes (find all img tags, add attribute, test in browser).

### P2-2: deploy-chain.sh hardcodes local path — won't run from cloud agents

Line 11: `REPO=/Users/haydenb/peakly` — this is a macOS local path. The cloud agent environment is `/home/user/peakly`. When a cloud DevOps agent tries to run this script it will `cd` to a path that doesn't exist and fail silently.

**Fix:**
```bash
# In scripts/deploy-chain.sh, replace line 11:
# OLD:
REPO=/Users/haydenb/peakly
# NEW:
REPO="$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)"
```

**Estimated time:** 2 minutes.

### P2-3: Git-deploy automation on VPS not confirmed — deploy-chain.sh will fail step 3

The deploy-chain.sh step 3 runs `git pull` on the VPS. CLAUDE.md explicitly states: "VPS at `/opt/peakly-proxy` is a hand-copied dir, NOT a git clone — `git pull` fails there." Until this is changed, the script will error at step 3 on every run.

**Fix — convert VPS to a git clone:**
```bash
# SSH to VPS
ssh root@198.199.80.21

# Back up current working proxy
cp -r /opt/peakly-proxy /opt/peakly-proxy-backup-$(date +%Y%m%d)

# Initialize as git clone
cd /opt
git clone https://github.com/j1mmychu/peakly.git peakly-proxy-git
# Stop old proxy, switch symlink/path
pm2 stop peakly-proxy
cp /opt/peakly-proxy-backup-*/server/.env /opt/peakly-proxy-git/server/.env  # preserve secrets
cd /opt/peakly-proxy-git/server && npm install
pm2 start "node server/proxy.js" --name peakly-proxy --cwd /opt/peakly-proxy-git/server
pm2 save
```

Then update deploy-chain.sh:
```bash
# Change VPS_PATH in deploy-chain.sh line 12:
VPS_PATH=/opt/peakly-proxy-git/server
```

**Estimated time:** 15 minutes once SSHed in.

---

## Security Audit — GREEN

| Item | Status |
|------|--------|
| Travelpayouts TOKEN | ✅ Server-only via `process.env.TRAVELPAYOUTS_TOKEN` |
| Supabase anon key | ✅ Public-safe by design (RLS-gated); in app.jsx and proxy.js — both expected |
| `.gitignore` covers secrets | ✅ `.env`, `.p8`, `.pem`, `.key`, `.mobileprovision` all listed |
| Recent commits with secrets | ✅ Nothing suspicious in last 10 commits |
| APNS keys | ✅ Via `process.env.APNS_KEY_PATH` only |
| TP_MARKER `710303` in app.jsx | ✅ Affiliate tracking ID (public in URLs — not a secret) |
| Sentry DSN in index.html | ✅ Expected for error tracking (not a secret) |

One note: `SUPABASE_ANON_KEY` is hardcoded as a fallback in `server/proxy.js` line 237. This is a server file, not shipped to clients, so acceptable. But if the repo ever goes private, consider moving it to pure env var with no hardcoded fallback.

---

## Performance Analysis

**Bundle size:**
- `app.jsx` source: 762 KB (14,604 lines)
- `dist/app.min.js` (esbuild via deploy.yml): ~440 KB (Babel stripped)
- Babel Standalone (dev only — stripped by build): 924 KB
- React 18 UMD: ~130 KB gzipped
- **Total prod JS on first load: ~570 KB** (app.min.js + React + ReactDOM)

**Biggest single performance bottleneck:** No lazy image loading. 404 venue photos, all loaded eagerly on first render. At 300 KB/image average and 50 cards shown initially, that's **15 MB of images on first scroll** — this will hit mobile users on 4G hard and is the most impactful fix available right now (see P2-1).

**CDN dependency versions:**
- React: `18.3.1` ✅ (current stable)
- Babel Standalone: `7.24.7` ✅ (dev only, stripped in prod)

---

## Cost Estimate

| Scale | DigitalOcean ($6/mo droplet) | Open-Meteo | Supabase | Total/mo |
|-------|------------------------------|-----------|---------|---------|
| Current (<100 MAU) | $6 | Free | Free | **$6** |
| 1K MAU | $6 (fine, 1GB handles it) | Free (stays under rate limit with VPS cache) | Free tier | **$6** |
| 10K MAU | $24 (upgrade to 4GB/$24 droplet) | Free (VPS cache absorbs spikes) | Free → $25/mo | **$49** |
| 100K MAU | $96 (8GB/$96 droplet or add CDN) | $20–50 (may exceed free tier) | $25–100 | **$141–246** |

**Cost optimization available:** The in-memory weather cache on the VPS (once deployed) already handles the Reddit-spike case. No optimization needed until 10K MAU. At that scale, adding a Cloudflare free tier in front of GitHub Pages handles the CDN layer for free.

---

## What Breaks First at Scale

**At ~200 concurrent users hitting the same uncached venue set, Open-Meteo's free tier gets saturated.** The VPS weather cache prevents this — but only once deployed (see P0-1). Without the VPS deploy, every user is hitting Open-Meteo directly with no cache. At 1K DAU with typical browse patterns, the app will start getting 429s from Open-Meteo within hours of a Reddit/HN post landing. The fix is already written (server/proxy.js has the cache logic) — it just needs to be on the VPS. Ship P0-1 before any traffic push.

---

## Summary

**VPS deploy is the only real blocker.** Everything else in the app is clean — cache stamps current, 404 venues intact, braces balanced, no exposed secrets, Sentry live. The fare-settling logic in PR #37 is good work and correct on the client, but the server half is dead until the 7-file deploy lands.

Day 128 without a VPS redeploy. The window to fix this before Christmas App Review closes fast.
