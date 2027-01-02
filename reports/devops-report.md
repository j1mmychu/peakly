# Daily DevOps Report — 2027-01-02

**Status: YELLOW** (HEAD `8f5cfdf` = origin/main after fetch + ff-pull). 2027-01-02 delta: 3 commits since the last report, all reports only. `app.jsx`, `sw.js`, `index.html` and `server/` are unchanged, and all `server/*.js` still pass `node --check`. Sandbox still gets 403 on peakly-api.duckdns.org (egress block, not an outage). The findings below are carried unchanged, and the VPS redeploy is still the P0.

app.jsx 15,213 lines / 805,629 bytes. Cache stamp `20261231a` in app.jsx, sw.js and index.html in lockstep ✅ (app.jsx untouched since, so not stale). Plausible present ✅. Sentry loader present ✅. No secrets or Travelpayouts token in client files ✅. `.gitignore` covers `.env*`, `*.p8`, `*.pem`, `*.key` ✅. No legacy `104.131.82.242` or `http://` proxy refs ✅. All 15 `server/*.js` pass `node --check` ✅. `loading="lazy"` count in app.jsx: 3.

**VPS and live site UNVERIFIED.** The sandbox gets 403 `connect_rejected` for both peakly-api.duckdns.org and j1mmychu.github.io. That is an egress block, not an outage; no VPS-down finding filed. Local `build-web.mjs` also can't run here (`ERR_MODULE_NOT_FOUND`, esbuild not installed in the sandbox); CI builds it.

## P0 — VPS redeploy (carried; file list grew again)
The proxy gained `fare-pace.js`, `ignav-budget.js`, `ignav-fare.js` since the last report. An old scp list crashes on restart (`Cannot find module`). Use:
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-budget.js fare-lookup.js fare-pace.js fare-policy.js fare-warm.js ignav-budget.js ignav-fare.js log.js seller-fare.js travelpayouts.js upstream-json.js weekend-fares.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && for f in *.js; do node --check $f || exit 1; done && pm2 set peakly-proxy:IGNAV_API_KEY <key> ; pm2 restart peakly-proxy --update-env && sleep 2 && curl -s localhost:3001/health'
```
Set `IGNAV_API_KEY`, `IGNAV_DAILY_CAP=30`, `IGNAV_LIFETIME_CAP=920` in the pm2 env first. Confirm `/health` shows `.ignav` (today/lifetime/disabled-until) and per-origin/per-window spend. Until this lands, the 400/day whentofly cap, pacing, and Ignav fill are all inert. ~10 min. Bundle Open #23 (`_wxCache` disk persistence) in the same session.

## P1 — Ignav lifetime cap is a hard cliff
920 lifetime calls at 30/day runs out in ~31 days. After that, fill silently reverts to whentofly/Travelpayouts only. Add a `/health` warning (or a calendar reminder for ~2027-02-01) so it doesn't quietly vanish. ~15 min.

## P1 — Pages payload
`venue-photos/` (404 JPEGs, ~21 MB), cache-first in the SW. Keep the Pages artifact well under 1 GB. No action today.

## P2
- Check `dist/app.min.js` size in the deploy log; source has grown since the 439 KB record.
- Open #10: no SRI / CSP on CDN scripts (unchanged).

## Cost
$6/mo droplet fine at 1K MAU. ~$12 at 10K (1 GB RAM is tight with disk fare caches + warmer). ~$24–48 at 100K. Gzip cuts egress ~80%. Ignav is capped at 920 lifetime calls, so it is a bounded spend.

## What breaks first
Fare quota, then Open-Meteo. Fare budgets (400/30/920) are now paced and origin-split, but only after the redeploy. Open-Meteo's free-tier ceiling is next: `_wxCache` is in-memory, so the redeploy's `pm2 restart` empties it right before any traffic. Redeploy, add disk persistence for `_wxCache`, then post publicly.
