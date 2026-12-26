# Daily DevOps Report — 2026-12-26

**Status: YELLOW** (unchanged; app.jsx/sw.js/index.html/server last touched 12-17 (`04484fd`) — every commit since is a report only)

HEAD `63788d5` = origin/main (fetched 12-26; braces balanced 6032/6032; still no app.jsx/sw.js/index.html/server change since 12-21 — reports only). app.jsx 14,604 lines / 779,762 bytes. Cache stamp `20261217b` in app.jsx, sw.js, index.html in lockstep ✅. Plausible present ✅. Sentry DSN set ✅. No secrets or Travelpayouts token in client files ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem` ✅. Proxy is HTTPS (`FLIGHT_PROXY` = duckdns/Caddy), 0 refs to legacy IP ✅. CDN deps (React 18.3.1, Babel 7.24.7) on cdnjs ✅. Proxy `fetchJson` has 8s timeout ✅. `loading="lazy"`: 0 occurrences (P2, carried).

**VPS and live site UNVERIFIED** — sandbox egress returns 403 `connect_rejected` for duckdns and github.io. This is an egress block, not an outage.

## P0 — VPS redeploy (carried, Day 135)
The old nearest-date fare fallback stays live for shipped builds (wrong-date fares such as $207 vs $442). Also still missing: the 14-day forecast, iOS CORS, and working alert deletion. 10 min:
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-lookup.js fare-policy.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && node --check proxy.js && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Bundle Open #23 (`_wxCache` disk persistence) in the same session.

## P2
- Add `loading="lazy"` to the below-fold `<img>` tags (15 min).

## What breaks first
Open-Meteo's free-tier ceiling once real traffic hits. The shared weather cache lives only on the un-redeployed VPS and is in-memory. Redeploy, add disk persistence, then post. Cost: the $6/mo droplet is fine at 1K MAU, ~$12 at 10K, ~$24–48 at 100K.

---

# Previous report

# Daily DevOps Report — 2026-12-23 (prev)

**Status: YELLOW** (unchanged; no code shipped since 12-21 — `git diff 3554991 HEAD -- app.jsx sw.js index.html server` is empty)

HEAD `f2eb315` = origin/main (fetched). app.jsx 14,604 lines / 779,762 bytes; braces 6032/6032 ✅. Cache stamp `20261217b` in app.jsx, sw.js, index.html in lockstep ✅. Plausible present ✅. Sentry DSN set ✅. No secrets in client files or recent diffs ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem` ✅. Proxy is HTTPS (`FLIGHT_PROXY` = duckdns/Caddy); 0 refs to legacy IP ✅. `loading="lazy"`: 0 of 9 `<img>` (P2, carried).

**VPS UNVERIFIED** — sandbox egress returns 403 `connect_rejected` for duckdns. Egress block, not an outage.

## P0 — VPS redeploy (carried, Day 133)
Old nearest-date fare fallback is still live for shipped builds (wrong-date fares such as $207 vs $442), plus no 14-day forecast, no iOS CORS, alert deletion broken. 10 min:
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-lookup.js fare-policy.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && node --check proxy.js && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Bundle Open #23 (`_wxCache` disk persistence) in the same session.

## P2
- Add `loading="lazy"` to the 9 `<img>` tags (15 min).

## What breaks first
Open-Meteo's free-tier ceiling once real traffic hits, because the shared weather cache lives only on the un-redeployed VPS and is in-memory. Redeploy, add disk persistence, then post. Cost: $6/mo droplet is fine at 1K MAU, ~$12 at 10K, ~$24–48 at 100K.

---

# Previous report (2026-12-22)

# Daily DevOps Report — 2026-12-22

**Status: YELLOW** (unchanged since 12-20; no code shipped since 12-21 — `git diff 3554991 HEAD -- app.jsx sw.js index.html server` is empty)

HEAD `0147cfe` = origin/main (fetched). Working tree clean.

## Integrity checks
| Check | Result |
|---|---|
| app.jsx | 14,604 lines / 779,762 bytes; braces 6032/6032 ✅ |
| Cache stamp | `20261217b` in app.jsx, sw.js, index.html — in lockstep ✅ (5 days old only because nothing shipped) |
| Plausible | present, uncommented ✅ |
| Sentry DSN | configured ✅ |
| Secrets in app.jsx/index.html or last 7 days of diffs | none ✅ |
| .gitignore | covers `.env*`, `*.p8`, `*.pem` ✅ |
| Legacy proxy IP 104.131.82.242 | 0 refs; proxy is HTTPS (`FLIGHT_PROXY` = duckdns/Caddy) ✅ |
| CDN deps | React 18.3.1 + Babel 7.24.7 from cdnjs ✅ (prod build strips Babel via `build-web.mjs`) |
| `loading="lazy"` | 0 of 9 `<img>` in app.jsx (P2, carried) |

## VPS — UNVERIFIED (sandbox egress block)
`peakly-api.duckdns.org` returns proxy 403 `connect_rejected` from this sandbox. That is an egress block, not an outage. Last known state: VPS not redeployed.

## P0 — VPS redeploy (carried, Day 132)
`/opt/peakly-proxy` is a hand-copied dir, not a git clone. Deploy needs all 7 files. Until then: the old nearest-date fare fallback stays live for shipped builds (LAX→SEA showed $207 for Dec 24–27 vs $442 for the opened dates), plus no snow scoring, no 14-day forecast, no iOS CORS, and alert deletion stays broken.
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-lookup.js fare-policy.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && node --check proxy.js && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Time: 10 min. Bundle Open #23 (`_wxCache` disk persistence) in the same session so the restart doesn't cold-start the cache.

## P1
- **APNS** (Open #21): HTTP/2 + P1363 fix not verified live. Don't wire the .p8 until a sandbox send succeeds. 1–2 hr.
- **BASE_PRICES gap** (Open #22): ~68% of venue airports missing. ~2 hr.

## P2
- `loading="lazy"` on the 9 `<img>` tags: `sed -i 's/<img /<img loading="lazy" /g' app.jsx` and review hero images, which should stay eager. 10 min.
- ~39 stale remote branches. `git push origin --delete <name>` after review. 15 min.
- No SRI/CSP on CDN scripts. 1 hr, risk of breaking dev Babel.

## Performance
Prod ships `dist/app.min.js` (~440 KB, no Babel). The biggest bottleneck is the dev/Babel path, which doesn't ship to users. In prod it's the 780 KB-source monolith plus per-venue weather fan-out. The proxy's shared cache fixes that once redeployed.

## Cost
- Now: DO droplet $6/mo; Pages, Open-Meteo, Supabase free tier.
- 1K MAU: ~$6/mo.
- 10K MAU: ~$6–12/mo. A 2GB droplet is probably needed because the cache is in-memory.
- 100K MAU: ~$50–100/mo (4GB droplet, Open-Meteo commercial tier ~$29+, Supabase Pro $25).

## What breaks first
Open-Meteo's free-tier ceiling, hit by a Reddit/HN spike while the VPS is still on the old build. Clients fall back to direct Open-Meteo, so each user fans out hundreds of per-venue calls from their own IP. The redeployed proxy collapses that to one upstream call per coordinate, and disk-persisted cache keeps `pm2 restart` from wiping it. Deploy the 7 files, then add persistence, before any public post.
