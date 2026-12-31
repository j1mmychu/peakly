# Daily DevOps Report — 2026-12-31

**Status: YELLOW** (HEAD `322463b` = origin/main after fetch+pull; 10 commits landed since the 12-30 report: fare budget, fare cache honesty, TP pacing, US weekend windows)

app.jsx 15,191 lines / 804,475 bytes. Cache stamp `20261230b` in app.jsx, sw.js and index.html in lockstep ✅ (current, not stale). Plausible present ✅. Sentry DSN set ✅. No secrets or Travelpayouts token in client files, none in the last 40 app.jsx/server commits ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem` ✅. Proxy is HTTPS. 0 legacy-IP refs ✅. All `server/*.js` pass `node --check` ✅. Babel 7.24.7 on cdnjs in dev; production strips it via `build-web.mjs`.

**VPS and live site UNVERIFIED.** The sandbox returns 403 `connect_rejected` for peakly-api.duckdns.org. That is an egress block, not an outage. No VPS-down finding is filed.

## P0 — VPS redeploy (carried; scope grew again)
`/opt/peakly-proxy` is a hand-copied dir. Since the last report the proxy gained `fare-budget.js`, `fare-warm.js`, `travelpayouts.js` and `log.js`, and `proxy.js` now `require`s all of them. **The old scp list from earlier reports will crash the proxy on restart (`Cannot find module './fare-budget'`).** Use this list (about 10 min):
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-budget.js fare-lookup.js fare-policy.js fare-warm.js log.js seller-fare.js travelpayouts.js upstream-json.js weekend-fares.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && for f in *.js; do node --check $f || exit 1; done && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Afterwards confirm `/health` shows per-origin fresh/empty fare counts and a last-warm time, and that the pm2 user can write the fare-cache directory. The 12-31 budget fixes (400/day whentofly cap, no unbatched cold-open checks) are inert until this lands. Bundle Open #23 (`_wxCache` disk persistence) in the same session.

## P1 — Pages payload
`venue-photos/` is 404 JPEGs / 21 MB, cached cache-first by the SW. Check the Pages artifact stays under 1 GB. No action today.

## P2
- Check the CI-built `dist/app.min.js` size after this week's growth (`ls -l dist/app.min.js` in the deploy log). It was ~439 KB at last record, and the source has since grown.

## Cost
The $6/mo droplet is fine at 1K MAU. About $12 at 10K (1 GB RAM is tight with the disk caches and the warm). About $24–48 at 100K. Gzip cuts egress ~80%.

## What breaks first
Fare quota, then Open-Meteo. The whentofly budget is 400 checks/day, and the old cold-open path spent about 500 checks per open. The new batching fixes that, but only after the redeploy. Open-Meteo's free-tier ceiling is next: the shared weather cache is in-memory only, so the `pm2 restart` empties it. Redeploy, add disk persistence for `_wxCache`, then post publicly.

---

# Previous report

# Daily DevOps Report — 2026-12-30

**Status: YELLOW** (HEAD `0e97036` = origin/main after fetch; no app/server commits since the 12-28 report, only daily reports)

app.jsx 15,082 lines / 799,681 bytes (+478 lines since 12-27 from the fare pre-warm and photo work). Cache stamp `20261228c` in app.jsx, sw.js and index.html in lockstep ✅. Plausible present ✅. Sentry DSN set ✅. No secrets or Travelpayouts token in client files ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem` ✅. Proxy is HTTPS; 0 refs to the legacy IP ✅. All `server/*.js` pass `node --check`, and the 3 server test files exit 0 ✅. React 18.3.1 / Babel 7.24.7 on cdnjs; production strips Babel via `build-web.mjs`.

**12-30 delta:** No app/server/sw changes since 12-28 (HEAD `dc771f6`, only daily reports). app.jsx 15,082 lines / 799,681 bytes, stamp `20261228c` (app.jsx = sw.js), Plausible present, Sentry DSN set, no secrets in client files. Live site and VPS UNVERIFIED again (sandbox 403 egress block, not an outage). VPS redeploy P0 unchanged, still the only blocker. Status stays YELLOW.

**12-29 delta:** No code changed since 12-28 (HEAD `0e97036`; last code merge `3e033a4`). Re-verified today: app.jsx 15,082 lines / 799,681 bytes; stamp `20261228c` in app.jsx and sw.js; Plausible present; Sentry loader present in index.html; `.gitignore` covers `.env*`/`*.p8`/`*.pem`; no token/key patterns in app.jsx, index.html, sw.js; no secret patterns in the last 30 app.jsx/server commits; zero `http://` or legacy-IP proxy refs; timeouts via AbortController at app.jsx:5444/5462/5501. Live site and VPS again UNVERIFIED (sandbox 403 `connect_rejected` for j1mmychu.github.io and peakly-api.duckdns.org, an egress block, not an outage). `photos/` is absent from this checkout, so the 404-JPEG claim in CLAUDE.md can't be confirmed here. Check whether it is gitignored or the deploy workflow generates it. The VPS redeploy P0 below is unchanged and still the only blocking item.

**Correction to earlier reports:** `loading="lazy"` is not missing. The card images (app.jsx:8440/8502/8551) use `loading={priority ? "eager" : "lazy"}`. A literal grep for `loading="lazy"` finds nothing, which is why the P2 was carried for days. Closed.

**VPS and live site UNVERIFIED.** The sandbox egress returns 403 `connect_rejected` for peakly-api.duckdns.org and j1mmychu.github.io. That is an egress block, not an outage. The local `esbuild` build also can't run here (no `node_modules`); CI installs it.

## P0 — VPS redeploy (carried, Day 137; scope has grown)
`/opt/peakly-proxy` is a hand-copied dir. Since 12-17 the proxy gained `weekend-fares.js`, `seller-fare.js`, `upstream-json.js`, gzip, a fare snapshot endpoint, a disk fare cache and a 4-origin pre-warm. The old file list in earlier reports no longer covers it. The live proxy still has the nearest-date fare fallback (LAX→SEA $207 for the wrong dates vs $442), the plain-text 404 crash in `/api/flights/latest`, the uncompressed 616KB `/api/forecast`, no iOS CORS, and alert deletion that fails. About 10 min:
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-lookup.js fare-policy.js weekend-fares.js seller-fare.js upstream-json.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && for f in *.js; do node --check $f || exit 1; done && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Check afterwards that the pm2 user can write the fare-cache directory. Bundle Open #23 (`_wxCache` disk persistence) in the same session.

## P1 — Pages payload grew
`venue-photos/` is 404 JPEGs / 21 MB, copied into `dist/photos/`. The service worker caches them cache-first. Without the SW's photo cache a full Explore scroll could pull several MB per user. Keep the cards on the 640px variant, and check the Pages artifact stays under 1 GB. No action today.

## P2
- app.jsx is 800 KB of source; the minified bundle was ~439 KB at last record. Verify the CI-built `dist/app.min.js` size after this week's growth (`ls -l dist/app.min.js` in the deploy log).

## Cost
$6/mo droplet is fine at 1K MAU. About $12 at 10K (1 GB RAM is tight with the disk caches and the 16-origin warm). About $24–48 at 100K. Fare and forecast gzip cuts egress by ~80%.

## What breaks first
Open-Meteo's free-tier ceiling once real traffic hits. The shared weather cache lives only on the un-redeployed VPS and is in-memory, so a `pm2 restart` empties it. Redeploy, add disk persistence for `_wxCache`, then post. The Travelpayouts/whentofly fare warm is the second risk: it fans out across 4 origins × 143 airports, so cap its concurrency.

---

# Previous report

# Daily DevOps Report — 2026-12-27

**Status: YELLOW** (unchanged; HEAD `3f97aee` = origin/main after fetch+pull; app.jsx/sw.js/index.html/server untouched since 12-17 — reports only)

app.jsx 14,604 lines / 779,762 bytes. Cache stamp `20261217b` in app.jsx, sw.js, index.html in lockstep ✅. Plausible present ✅. Sentry DSN set ✅. No secrets or Travelpayouts token in client files ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem` ✅. `FLIGHT_PROXY` is HTTPS (duckdns/Caddy), 0 refs to the legacy IP ✅. React 18.3.1 / Babel 7.24.7 on cdnjs ✅. `loading="lazy"`: 0 occurrences.

**VPS and live site UNVERIFIED** — sandbox egress returns 403 `connect_rejected` for peakly-api.duckdns.org. This is an egress block, not an outage.

## P0 — VPS redeploy (carried, Day 136)
The old nearest-date fare fallback stays live for shipped builds (wrong-date fares such as $207 vs $442). The 14-day forecast, iOS CORS and working alert deletion are also still missing. 10 min:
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
