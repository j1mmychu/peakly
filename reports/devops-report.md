# Daily DevOps Report — 2026-12-21

**Status: YELLOW** (unchanged from 12-20; app/sw/index/server untouched in the last 6 commits — only report commits landed)

HEAD `3554991` = origin/main (fetched + fast-forwarded this run; local checkout was 2 behind at start). Working tree clean.

## Integrity checks
| Check | Result |
|---|---|
| app.jsx | 14,604 lines / 779,762 bytes |
| Brace balance | 6032 / 6032 ✅ |
| Cache stamp | `20261217b` in app.jsx + sw.js (stale by one day only because nothing shipped; auto-bump handles next push) |
| Plausible | present, uncommented ✅ |
| Sentry DSN | configured ✅ |
| Client-side tokens | none found; no Travelpayouts token in app.jsx/index.html ✅ |
| .gitignore | exists, covers `.env*` ✅ |
| Legacy proxy IP 104.131.82.242 | 0 references ✅ (proxy is HTTPS via duckdns/Caddy) |
| `loading="lazy"` | **0** in app.jsx (carried P2) |
| Remote branches | 39 (stale clutter, P2) |

## VPS status — UNVERIFIED
This run's sandbox blocks `peakly-api.duckdns.org` (proxy 403 `connect_rejected`). That is an egress block, **not an outage**. Last known state (PM v247): VPS still undeployed. Live site also unreachable from sandbox (same 403 egress block).

## P0 — VPS redeploy (carried, Day 131)
`/opt/peakly-proxy` is a hand-copied dir. After PRs #35/#37 the deploy needs **all 7 files**: `proxy.js`, `snow.js`, `forecast.js`, `fare-lookup.js`, `fare-policy.js`, `ski-venues.json`, `beach-venues.json`. Until then, the old nearest-date fare fallback (LAX→SEA $207 for wrong dates vs $442 real) stays live for shipped builds, plus no snow scoring, no 14-day forecast, no iOS CORS, alert deletion broken.
```bash
cd ~/peakly/server && scp proxy.js snow.js forecast.js fare-lookup.js fare-policy.js ski-venues.json beach-venues.json root@198.199.80.21:/opt/peakly-proxy/
ssh root@198.199.80.21 'cd /opt/peakly-proxy && node --check proxy.js && pm2 restart peakly-proxy && sleep 2 && curl -s localhost:3001/health'
```
Time: 10 min. Also add `_wxCache` disk persistence (Open #23) in the same session.

## P1
- Open #21: APNS (HTTP/2 + P1363 JWT) and unauthenticated alerts API — don't wire push until fixed.
- Fare empty-rate risk: with exact-match-only fares, many routes will show "Check flights." Watch before any Reddit post.

## P2
- Lazy images: 0 `loading="lazy"` (~404 cards). Fix: add `loading="lazy" decoding="async"` to card `<img>` tags. 15 min.
- Prune stale remote branches: `git branch -r | grep -v main` review, then `git push origin --delete <name>`. 20 min.
- No SRI/CSP on CDN scripts (Open #10).

## Performance
Prod build ships a minified `dist/app.min.js` (~440 KB, no Babel). Largest bottleneck: first-render weather batch (404 venues, 50/2s batches) and unlazy images. Dev index.html still loads Babel (cdnjs 7.24.7) — expected.

## Cost
| MAU | Est. monthly |
|---|---|
| 1K | $6 droplet |
| 10K | $6–12 (weather cache absorbs load; Open-Meteo free) |
| 100K | $24–48 (4GB droplet, Open-Meteo commercial plan ~$29 likely needed) |

## What breaks first
Open-Meteo's free-tier ceiling on a Reddit/HN spike: the VPS weather cache is the prevention, but it is undeployed (7-file redeploy) and in-memory only, so a `pm2 restart` empties it right when traffic arrives. Deploy, then add disk persistence, before posting.
