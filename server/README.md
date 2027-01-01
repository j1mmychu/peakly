# Peakly Proxy Server

Node.js/Express proxy on the DigitalOcean VPS at `https://peakly-api.duckdns.org`.
Caddy terminates TLS and reverse-proxies to `127.0.0.1:3001`. Process name: `peakly-proxy`.

`/opt/peakly-proxy` is a hand-copied directory, not a git clone. Deploy by copying
files from `server/` and restarting pm2. After copy, write the git SHA:

```bash
git rev-parse HEAD > /opt/peakly-proxy/DEPLOYED_SHA
```

`GET /health` then returns that value as `sha`.

## Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/flights` | Exact-date round trip only. Both `depart_date` and `return_date` are required. Undated requests return an empty body on purpose. |
| POST | `/api/flights/batch` | Same exact-date lookup for up to 12 destinations |
| POST | `/api/weekend-fares` | Dated window fares (Fri–Mon cards). Source of truth for the grid. |
| GET | `/api/weekend-fares/snapshot` | Instant cache read for one origin and window |
| GET | `/api/weekend-fares/status` | Cached fare count for one origin and window |
| GET | `/api/flights/latest` | **Retired (HTTP 410).** The app does not call it. Month-latest prices are not a bookable weekend fare. |
| GET | `/api/weather` | Open-Meteo forecast proxy (2hr fresh TTL; last good row served on upstream failure) |
| GET | `/api/marine` | Open-Meteo marine proxy |
| GET | `/api/forecast` | Catalog forecast bundle for every ski and beach venue |
| GET | `/api/snow` | Resort / SNOTEL snow reports |
| POST | `/api/alerts` | Register a strike alert |
| GET | `/api/alerts/:alertId` | Check alert registration status |
| DELETE | `/api/alerts/:alertId` | Remove an alert |
| POST | `/api/alerts/:alertId/test` | Test-fire push (gated by `ALERTS_TEST_ENABLED=true`) |
| POST | `/api/auth/otp` | Magic-link sign-in proxy for the iOS WebView |
| GET | `/health` | Health, `sha`, uptime, cache stats, APNS status |

### Fare honesty

A displayed price is the round trip the booking link opens: same origin,
destination, depart date, return date, 1 adult. Nearest-day, month-cheapest,
and one-way fares are not returned.

- Fresh cache window and maximum age served: **6 hours**. Older quotes are dropped. The card shows Check flights. Ignav prefetch quotes stay visible up to **24 hours** with their original `fetched_at`, because the daily Ignav cap cannot refill a 6-hour expiry.
- Every served weekend fare includes `fetched_at` (ISO time this proxy stored it), including DEN and SLC hub rows. `fetched_at` changes only when Travelpayouts, whentofly, or Ignav actually returned that fare. A cache read keeps the original time.
- Lookup order on every fare route: shared weekend cache, then Travelpayouts, then a batched whentofly search only when both miss. Ignav is **not** on that request path.
- `/api/flights` and `/api/weekend-fares` read the same weekend cache for matching dates.
- Lookups batch up to 8 destinations, send `outbound_arrive_by=23:00` and `ch=out-peakly`, and stay inside 400 live checks per UTC day. Travelpayouts fill still runs when that budget is gone, including next weekend.
- A route is negative-cached only after every source was queried and returned nothing. A budget skip, 429, or timeout stays retryable.
- Travelpayouts calendar and month-matrix stay under 180 requests/minute, retry 429s with backoff, and log those 429s.
- Weekend windows follow US Pacific and Eastern dates, matching `upcomingFridayISO` in the app. After 7 PM ET the UTC date can already be Friday; the warm still prices the Friday the app is showing.
- A 20-minute scheduler refreshes entries about 4.5 hours old. Startup refreshes only missing or near-expiry routes.
- The warmer splits each weekend's whentofly and Ignav allocation evenly across LAX, SFO, JFK, and BOS, round-robin. Unused share from an origin with nothing left to fill rolls to the others. Missing routes are filled before existing fares are refreshed; within an origin, DEN/SLC hubs and the usual popular destinations stay first, then soonest-to-expire fares.
- Warmer spend is paced across four 6-hour UTC windows. A window may spend its share plus unused carryover, and cannot empty the daily cap at reset. The 80-check phone reserve and the 400 / 30 / 920 caps stay in place. `/health` reports per-origin and per-window spend.
- After Travelpayouts and whentofly, the background warmer may fill still-missing **current-weekend** routes from Ignav (`POST /api/fares/round-trip`). Only `price.status=verified` itineraries that arrive Friday by 23:00 local and return by Monday are kept. Booking links stay on the existing date-exact deep links. Daily cap `IGNAV_DAILY_CAP` (default 30), lifetime cap `IGNAV_LIFETIME_CAP` (default 920). HTTP 402 disables Ignav for 24 hours.

```
GET /api/flights?origin=JFK&destination=DEN&depart_date=2027-01-08&return_date=2027-01-11
POST /api/weekend-fares
{"origin":"JFK","destinations":["DEN"],"depart_date":"2027-01-08","return_date":"2027-01-11"}
```

Undated `GET /api/flights?origin=JFK&destination=DEN` returns:

```json
{ "success": true, "data": { "DEN": {} }, "mode": "undated", "settled": true }
```

That empty body is intentional. A month-cheapest number is a different trip.

Departure origins warmed by the proxy: LAX, SFO, JFK, BOS.

### GET /api/weather and /api/marine

Open-Meteo passthrough with a shared cache (coords rounded to 2 decimals).
In-flight dedupe means N simultaneous users hitting the same uncached coord
produce 1 upstream call. On 429/timeout the proxy retries, then serves the
last good payload with `"stale": true` instead of 502.

## Deploy / Configure

### 1. Copy files to VPS

Copy every runtime file, not only `proxy.js`:

```bash
scp server/proxy.js server/snow.js server/forecast.js \
    server/fare-lookup.js server/fare-policy.js server/weekend-fares.js \
    server/seller-fare.js server/fare-budget.js server/fare-pace.js server/fare-warm.js \
    server/ignav-fare.js server/ignav-budget.js \
    server/travelpayouts.js server/upstream-json.js server/log.js \
    server/ski-venues.json server/beach-venues.json \
    server/ecosystem.config.cjs server/package.json \
    root@198.199.80.21:/opt/peakly-proxy/
# catalog warm reads venue airports from app.jsx:
scp app.jsx root@198.199.80.21:/opt/peakly-proxy/../app.jsx
```

The warm path reads `path.join(__dirname, '..', 'app.jsx')`. Keep `app.jsx`
one directory above `/opt/peakly-proxy`, or the warm logs `catalog` errors
and prices nothing.

### 2. Install dependencies

```bash
ssh root@198.199.80.21
cd /opt/peakly-proxy
npm install
```

### 3. Environment

```
TRAVELPAYOUTS_TOKEN=...          # required, server-side only
IGNAV_API_KEY=...                # optional; unset disables Ignav entirely
IGNAV_DAILY_CAP=30               # optional, default 30
IGNAV_LIFETIME_CAP=920           # optional, default 920
PORT=3001
APNS_KEY_ID=...
APNS_TEAM_ID=...
APNS_BUNDLE_ID=com.stormpeak.peakly
APNS_KEY_PATH=/etc/peakly/AuthKey_XXXX.p8
APNS_PROD=true
ALERT_POLL_MINUTES=30
ALERTS_TEST_ENABLED=false
PEAKLY_SHA=                      # optional; DEPLOYED_SHA file is enough
```

### 4. pm2

```bash
cd /opt/peakly-proxy
pm2 start ecosystem.config.cjs   # first time; later: pm2 restart peakly-proxy
pm2 save
# timestamps + rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
pm2 set pm2-logrotate:compress true
```

`proxy.js` also prefixes log lines with an ISO timestamp.

### 5. Verify

```bash
curl -sS https://peakly-api.duckdns.org/health
curl -sS "https://peakly-api.duckdns.org/api/weekend-fares/status?origin=JFK&depart_date=YYYY-MM-DD&return_date=YYYY-MM-DD"
```

## Notes

- `TRAVELPAYOUTS_TOKEN` is never in client code.
- `/api/alerts` is in-memory. A restart clears registrations.
- The proxy binds to `127.0.0.1` only.
- Fare sources are Travelpayouts calendar/month-matrix, the no-key whentofly search, and a budget-capped Ignav prefetch. `IGNAV_API_KEY` stays server-side and is never logged. Ignav is never called from `/api/flights` or `/api/weekend-fares`.
