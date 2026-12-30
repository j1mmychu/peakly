# Peakly

Find the ski or beach spot worth flying to **this weekend**. Peakly scores the
Fri–Mon window from live forecasts and shows a flight price only when that
price is a real round trip the booking link will open.

- **Live:** https://j1mmychu.github.io/peakly/
- **API:** https://peakly-api.duckdns.org
- **Categories:** Skiing and Beach

## What it does

- Weekend Score: best 2 consecutive days inside Fri–Mon, with a confidence flag
- Live Open-Meteo forecasts for the catalog
- Round-trip fares from LAX, SFO, JFK, and Boston
- Check flights when no current in-window fare exists — no estimate prices
- Local-first saves, optional Supabase sync

## Architecture

| Piece | Where |
|-------|--------|
| App | Single-file React SPA in `app.jsx` |
| Dev | Open `index.html`; Babel Standalone transpiles JSX in the browser |
| Production web | `scripts/build-web.mjs` → `dist/` on GitHub Pages |
| Flight / weather proxy | `server/` on the DigitalOcean VPS (`peakly-proxy`) |
| iOS | Capacitor wrapper in `ios/` |

The Travelpayouts token lives only on the VPS. See `server/README.md`.

## Local development

```bash
# static app
python3 -m http.server 8000

# proxy (needs TRAVELPAYOUTS_TOKEN)
cd server && TRAVELPAYOUTS_TOKEN=... node proxy.js
```

```bash
npm test
```

## Deploy

- Web: push to `main`. `.github/workflows/deploy.yml` builds and publishes Pages.
- VPS: copy `server/` files to `/opt/peakly-proxy` and `pm2 restart peakly-proxy`. Details in `server/README.md`.
- iOS: TestFlight workflow; do not submit from this README.

## Docs

- `CLAUDE.md` — current engineering state
- `CHANGELOG.md` — shipped history
- `server/README.md` — proxy routes and VPS deploy
