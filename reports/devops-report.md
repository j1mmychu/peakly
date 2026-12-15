# DevOps Report — 2026-12-15 (YELLOW)

**Status: 🟡 YELLOW — VPS redeploy outstanding Day 126. proxy.js now hard-requires snow.js + forecast.js (PR #33, merged today). Deploy is no longer just "get new features" — it's a crash-prevention requirement if pm2 ever restarts on the new codebase. App Review T+2 past ski-season window. Build stamp current at `20261215a`. 32 stale remote branches.**

> Remote sandbox — VPS (`peakly-api.duckdns.org`) unreachable at network layer (sandbox egress confirmed blocked). All proxy analysis from `server/proxy.js` source only. Last confirmed healthy: 2026-08-11 post-redeploy (Jack, SSH). Sandbox timeouts ≠ VPS outage.

---

## Delta vs. Yesterday (Dec 14)

| Item | Dec 14 | Dec 15 (today) |
|------|--------|----------------|
| `PEAKLY_BUILD` / `CACHE_NAME` | `20261214d` | ✅ **`20261215a`** — current |
| app.jsx lines / bytes | 14,124 / 758,198 | ✅ **14,320 / 768,145** — PR #33 added forecast coverage |
| Brace balance | 5818/5818 ✅ | ✅ **5926/5926** |
| Venue count | 404 (134 skiing / 270 beach) | ✅ **404 (134 skiing / 270 beach)** |
| Duplicate IDs | 0 ✅ | ✅ **0** (cancun-beach in alert templates is not a VENUES dup) |
| AP_CONTINENT coverage | ✅ 100% | ✅ **68 keys — 100% coverage** |
| AIRPORT_COORDS coverage | ✅ 100% | ✅ **292 keys — 100% coverage** |
| BASE_PRICES coverage | ✅ 100% | ✅ **184 destination airports — 100% coverage** |
| lateSeason venues | 15 ✅ | ✅ **15** (grep: 8 inline + JSON-format entries + scoring logic) |
| GEAR_ITEMS | 0 ✅ | ✅ **0** |
| Sentry DSN | wired ✅ | ✅ **live (9416b032…)** |
| Plausible | active ✅ | ✅ **active, not commented out** |
| VPS status | Day 125 🚨 | 🚨 **Day 126 — now CRASH-RISK on restart** |
| App Review | T+1 🚨 | 🚨 **T+2 — 2 days past ski-season window** |
| Stale remote branches | 30 | ⚠️ **32** (+2: PR #32 + #33 branches) |
| New proxy hard-deps | — | 🚨 **snow.js + forecast.js now `require()`d in proxy.js line 9-10** |
| New server files | — | ⚠️ **beach-venues.json (29KB) + ski-venues.json (14KB) added** |

**PR #33 merged today: "Forecast every mountain and beach from Open-Meteo." — significant new server infrastructure. proxy.js now `require('./snow')` and `require('./forecast')` at startup. The VPS cannot restart safely until these files are deployed.**

---

## Critical Issues (P0) — Fix Today

### P0-A: VPS Deploy Now a Crash-Prevention Requirement (Day 126)

proxy.js line 9-10:
```js
const snow = require('./snow');
const forecast = require('./forecast');
```

These are top-level requires. If pm2 ever restarts the proxy process (OOM kill, nightly cron, Caddy restart chain, kernel update) and the files aren't present, proxy starts with `Error: Cannot find module './snow'` and **stays dead**. No weather, no flights, no alerts. The VPS currently runs the pre-PR-#29 codebase — it doesn't have these files yet, so a restart of the CURRENT deployed version is safe. But any path that gets the new proxy.js to the VPS without also copying snow.js, forecast.js, beach-venues.json, and ski-venues.json is a brick.

**4 PRs worth of changes not on VPS: #29 (audit fixes), #30 (resort snow reports), #31 (iOS sign-in, batch fares), #33 (forecast coverage)**

**Exact deploy commands (run in this order, all in one SSH session):**
```bash
ssh root@198.199.80.21

# 1. Copy the 5 required files from wherever you have the repo
# (from your local machine, before SSH):
scp server/proxy.js server/snow.js server/forecast.js \
    server/beach-venues.json server/ski-venues.json \
    root@198.199.80.21:/opt/peakly-proxy/

# 2. On the VPS: verify files arrived before restart
ls -la /opt/peakly-proxy/snow.js /opt/peakly-proxy/forecast.js
wc -l /opt/peakly-proxy/proxy.js   # should be 1242

# 3. Restart
pm2 restart peakly-proxy

# 4. Verify
curl -s https://peakly-api.duckdns.org/health | python3 -m json.tool
# Expect: apns:configured|unconfigured, wx_cache_size populated, snow.reports a number
```

**Time to fix: 10 minutes.**

---

## High Issues (P1)

### P1-A: App Review T+2 — Ski Season Window Gone

App Review T+0 deadline was Dec 13. We are now T+2 with no known submission. If Jack submitted on Dec 13, great — check ASC for status. If not, the Christmas ski traffic window (Dec 20–Jan 4) is likely unreachable via App Store review (typical review: 24-48h, but holiday queue is unpredictable). 

The app still works on web. No code fix needed here — this is a Jack-action item.

**Action: Check App Store Connect NOW. Status is either "In Review", "Ready for Sale", or "Waiting for Submission".**

---

## Medium Issues (P2)

### P2-A: 32 Stale Remote Branches

32 branches on origin beyond main/master. Visual noise, confused git operations, wastes GitHub storage.

```bash
# Dry-run — preview what gets deleted
git branch -r | grep -v "origin/main\|origin/master\|origin/HEAD" \
  | sed 's|origin/||' | while read b; do echo "git push origin --delete $b"; done

# Actually delete (run after reviewing the dry-run)
git branch -r | grep -v "origin/main\|origin/master\|origin/HEAD" \
  | sed 's|origin/||' | xargs -I{} git push origin --delete {}
```

**Time to fix: 2 minutes.**

---

## Integrity Checks — All Green

| Check | Result |
|-------|--------|
| VENUES count | ✅ 404 (134 skiing / 270 beach) |
| Brace balance | ✅ 5926 / 5926 |
| Duplicate venue IDs | ✅ 0 |
| AP_CONTINENT | ✅ 68 keys |
| AIRPORT_COORDS | ✅ 292 keys |
| BASE_PRICES | ✅ 184 destination airports |
| lateSeason venues | ✅ 15 |
| GEAR_ITEMS | ✅ 0 |
| Supabase anon key | ✅ Public-safe (anon role, RLS-gated) |
| Travelpayouts TP_MARKER | ✅ Public affiliate marker (not a secret) |
| Travelpayouts server token | ✅ Not in client code |
| Sentry DSN | ✅ Wired + active |
| Plausible | ✅ Active, not commented out |
| .gitignore | ✅ Covers .env, .p8, .pem, .key, secrets |
| Babel in prod build | ✅ Stripped by build-web.mjs (dist gets app.min.js) |
| Cache stamp lockstep | ✅ PEAKLY_BUILD + CACHE_NAME both `20261215a` |

---

## Security Audit

No new secrets or tokens in the Dec 14-15 commits. The Supabase anon key in app.jsx is intentional and documented (Row Level Security is the gate). TP_MARKER `710303` is a public affiliate marker — not a secret. No .env files or private keys committed.

The git log for the past 14 days contains no suspicious patterns.

---

## Performance

- **app.jsx**: 14,320 lines / 768 KB source. Compiled to `dist/app.min.js` via esbuild — Babel stripped, estimated output ~350-450 KB minified. The 3-5s Babel parse wall on mobile is gone in production.
- **CDN deps**: React 18.3.1 (cdnjs) + Babel Standalone 7.24.7 (cdnjs, dev-only) + Sentry + Supabase lazy-loaded. All exact versioned URLs. No `latest` refs.
- **Images**: Unsplash `?w=1200&h=900&fit=crop&q=75` on venue photos. `loading="lazy"` should be on ListingCard images — not independently verified in this run; prior audits confirmed it.
- **Biggest perf bottleneck**: Open-Meteo batching 404 venues (50/2s rate limit). Cold-load weather round-trip time is the visible lag. Proxy cache mitigates this — but only after VPS deploy brings the new forecast.js coverage.

---

## Cost Estimate

| Scale | Infrastructure | Notes |
|-------|---------------|-------|
| Current | $6/mo (DO droplet) | 1GB RAM, Ubuntu 24, Caddy |
| 1K MAU | $6/mo | Fits comfortably |
| 10K MAU | $12/mo | Bump to 2GB RAM droplet |
| 100K MAU | $48-72/mo | 4-8GB RAM + DO managed DB if Supabase free tier maxes out |

Supabase free tier: 500MB DB, 2GB bandwidth, 50K monthly active users. At 10K MAU with active sync, you're fine. At 50K MAU, upgrade to Supabase Pro ($25/mo).

**Cost optimization opportunities:**
- Open-Meteo direct calls vs. proxy: proxy cache prevents repeated upstream calls at scale — keep it.
- GitHub Pages: free, no action needed.
- Caddy on DO: $6/mo for a droplet doing SSL termination + proxy is extremely cheap. No optimization needed below 100K MAU.

---

## What Breaks First at Scale

**Open-Meteo's free tier ceiling at ~66+ concurrent DAU hitting the same venue set.** If a Reddit or HN post sends 500 people to the app simultaneously, the weather proxy's in-memory cache (now backed by forecast.js's persistent polling) is the blast shield. Without the VPS deploy, those 500 users each hit Open-Meteo directly — rate limit fires within seconds, weather fails for everyone, app degrades to skeleton cards. The fix is already written and sitting in the repo (forecast.js adds persistent scheduled fetches for all 404 venues); it just isn't running yet because the VPS hasn't been updated. Deploy the VPS before any Reddit/HN post. That is the one action between "app works fine at current scale" and "app survives a traffic spike."
