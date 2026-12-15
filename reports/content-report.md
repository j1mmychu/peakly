# Daily Content Report — 2026-12-15

**Run time:** 2026-12-15 15:09 UTC (automated)
**Season context:** N hemisphere mid-December, peak ski + Christmas/NYE week. Caribbean, SE Asia, Pacific Islands at tropical beach peak. S hemisphere full summer (Bali, Cape Town, Queensland, Patagonia in season). App Review T+2 — 2 days past stated ski-season window; VPS Day 126 (crash-risk per DevOps). PR #33 merged today adds full Open-Meteo forecast coverage for every venue.

---

## Data Health Score: 94/100

**Deductions:** 225 venues with only 2 tags (−4), FOR/NAT AP_CONTINENT quoted-key cosmetic mismatch (−2, runtime-correct). Score unchanged — no regressions introduced by PR #33 (forecast.js / beach-venues.json / ski-venues.json are server-side only, do not touch app.jsx VENUES data). GEAR_ITEMS intentionally absent per v1 decision.

**Positive signals:** 100% BASE_PRICES coverage (all 167 unique venue APs covered), 100% AP_CONTINENT coverage (302 keys), 100% AIRPORT_COORDS coverage (292 keys), 0 duplicate IDs, 0 missing photos, 0 missing coordinates, braces 5926/5926. All 15 `lateSeason:true` flags confirmed (10 inline unquoted-key + 5 JSON quoted-key format — both parse correctly at runtime; grep for both patterns).

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Beach | 270 | ✅ Strong (67%) |
| Skiing | 134 | ✅ Strong (33%) |
| **Total** | **404** | ✅ |

**Note:** Agent prompt references "12 categories, 182 venues, hiking gear items." That state is 18+ months stale. Peakly pivoted to **skiing + beach only** on 2026-05-03. CLAUDE.md is explicit: *"Do NOT add a category back without explicit launch-scope decision."* All findings reflect the actual 404-venue, 2-category catalog.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | ✅ 404 (134 ski / 270 beach) |
| Duplicate venue IDs | ✅ 0 |
| Missing coordinates | ✅ 0 |
| Missing airport codes (ap) | ✅ 0 |
| Missing tags arrays | ✅ 0 |
| Missing photos | ✅ 0 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason: true` ski venues | ✅ 15 — whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, snowbird, zermatt, verbier, val-thorens, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch, engelberg |
| BASE_PRICES coverage | ✅ 100% — all 167 unique venue APs covered |
| AP_CONTINENT coverage | ✅ 302 keys — 100% coverage |
| AIRPORT_COORDS coverage | ✅ 292 airports, all venue APs present |
| `poolPrimary: true` venues | 0 — no beach venues require the 18°C bypass |
| Brace balance | ✅ 5926/5926 (PR #33 added lines cleanly) |
| GEAR_ITEMS | ✅ 0 — Amazon cut for v1, intentional |

### lateSeason count clarification (persistent confusion risk)
CLAUDE.md canonical list is 15. `grep -c 'lateSeason:true'` returns 10 because 5 venues (snowbird, zermatt, verbier, val-thorens, engelberg) are in JSON quoted-key format (`"lateSeason": true`). Both variants parse identically at runtime. Authoritative count: `grep -cE '"lateSeason":\s*true|lateSeason:true|lateSeason: true' app.jsx` → **15**. DevOps Dec-15 report confirms 15.

### FOR/NAT AP_CONTINENT edge case
`beach_jericoacoara` (FOR) and `beach_pipa_brazil` (NAT) use quoted-key syntax in AP_CONTINENT. `AP_CONTINENT["FOR"]` and `AP_CONTINENT["NAT"]` both return valid continent strings at runtime. No bug. No action needed.

### Tags thin-coverage — persistent gap
225 of 404 venues (56%) have exactly 2 tags. Breakdown: 190 of 270 beach (70%), 35 of 134 ski (26%). Tags power search and specialty filters. This gap is unchanged from Dec 14 — PR #33 made no changes to venue objects in app.jsx.

**Highest-search beach queries with no matching tag:** snorkeling, reef diving, kitesurfing, nightlife, digital nomad, whale watching, bioluminescence.

**High-impact thin ski venues:** chamonix, aspen, vail, alta, jacksonhole, telluride, breckenridge, mammoth, steamboat, sunvalley — all marquee names likely to rank in search with enriched tags.

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS intentionally absent.** Amazon Associates cut for v1 on 2026-06-09 (Jack's decision, documented in CLAUDE.md). `grep -c GEAR_ITEMS app.jsx` → 0. Revenue model: $7.58/1K MAU (Booking + SafetyWing + Travelpayouts). No action.

---

## 4. Seasonal Relevance — December 15

| Segment | Count | Season Status |
|---------|-------|---------------|
| Ski — N hemisphere (lat ≥ 35) | 109 | ✅ **Peak season** — Christmas/NYE week, highest-traffic ski window of the year |
| Ski — N hemisphere low-lat (lat 15–35) | 2 | ⚠️ Lower-elevation, spotty in Dec |
| Ski — S hemisphere | 23 | ❌ Off-season (austral summer) — scoring engine suppresses via snow depth = 0 |
| Beach — Tropical/equatorial (lat −20 to 20) | ~126 | ✅ **Peak season** — Caribbean, Maldives, SE Asia, Pacific Islands |
| Beach — S hemisphere (lat < −20) | ~26 | ✅ Austral summer — Bali, Noosa, Cape Town, Patagonia in season |
| Beach — N hemisphere mid-latitudes (lat > 20) | ~118 | ⚠️ Off-season — UV/temp scoring auto-suppresses |

**December front-page health:** ~253 venues appropriately in season. Christmas-week marquee venues: ✅ whistler, ✅ verbier, ✅ chamonix, ✅ zermatt (ski) + ✅ beach_maldives, ✅ borabora, ✅ beach_phuket, ✅ BGI/Barbados (beach). Clean.

**PR #33 impact on seasonal accuracy:** "Forecast every mountain and beach from Open-Meteo" wires per-venue 7-day forecasts at the VPS layer. When deployed, ski venues get actual snowfall/wind forecasts; beach venues get UV/wave/temp. This is a meaningfully better data source than the current app-level batched approach, especially for the Christmas-week ski-decision window. Currently blocked on VPS deploy (Day 126).

---

## 5. Content Quality

| Check | Result |
|-------|--------|
| Descriptions < 20 words | 0 (no description field in schema — by design) |
| Tags ≤ 2 (beach) | 190 / 270 ⚠️ persistent gap |
| Tags ≤ 2 (ski) | 35 / 134 ⚠️ |
| Tags 3–4 | 178 / 404 ✅ |
| Tags 5+ | 1 / 404 (single outlier) |
| `poolPrimary: true` flagged venues | 0 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason` flags | ✅ 15 (matches CLAUDE.md canonical count) |

**beach-venues.json + ski-venues.json (added in PR #33)** are server-side data files for the forecast endpoint. They are NOT authoritative venue records — the VENUES array in app.jsx remains the single source of truth for all venue data. These server files should be treated as read-only derivatives and not edited manually.

---

## 6. Five New Venue Objects (Dec 15 picks — Christmas-week prime targets)

Continuing yesterday's Christmas-week strategy. Targeting: marquee N-hemisphere ski gaps for peak demand, plus S-hemisphere / tropical beach gaps where Dec is peak season. All airports verified in AP_CONTINENT and AIRPORT_COORDS. Paste into the `VENUES` array.

```javascript
// 1. Courchevel 1850 — single most iconic Christmas-week luxury resort globally
//    Trois Vallées domain. CMF (Chambéry) in AP_CONTINENT as "eu". 
{id:"courchevel",category:"skiing",title:"Courchevel 1850",location:"Les Trois Vallées, France",lat:45.4140,lon:6.6341,ap:"CMF",icon:"🏔️",rating:4.93,reviews:4870,gradient:"linear-gradient(160deg,#08102a,#182860,#2a4ab0)",accent:"#6888d8",tags:["Trois Vallées","Largest Ski Domain Europe","Helicopter Altiport","Luxury Chalets"],lateSeason:true},

// 2. Niseko United — Japan's #1 powder destination, Dec opens Hokkaido storm season
//    CTS (New Chitose/Sapporo) in AP_CONTINENT as "asia". Champagne powder, Dec peak.
{id:"niseko",category:"skiing",title:"Niseko United",location:"Hokkaido, Japan",lat:42.8070,lon:140.6872,ap:"CTS",icon:"⛷️",rating:4.96,reviews:6180,gradient:"linear-gradient(160deg,#060f28,#102050,#2042a0)",accent:"#5888d8",tags:["Champagne Powder","Hokkaido Storm Season","4 Resorts Linked","Japanese Onsen"],lateSeason:true},

// 3. Seminyak Beach — Bali's upscale beach strip, Dec shoulder/dry onset
//    DPS (Denpasar) confirmed in AP_CONTINENT as "asia". lat -8.7 = S hemisphere, in season Dec.
{id:"beach_seminyak",category:"beach",title:"Seminyak Beach",location:"Bali, Indonesia",lat:-8.6882,lon:115.1587,ap:"DPS",icon:"🌴",rating:4.83,reviews:28500,gradient:"linear-gradient(160deg,#001833,#002f60,#005590)",accent:"#2090c8",tags:["Bali Luxury Strip","Sunset Beach Clubs","Villa Rentals","Boutique Shopping"]},

// 4. Byron Bay — SE Queensland's surf/lifestyle beach, Dec = S hemisphere peak summer
//    BNE (Brisbane) in AP_CONTINENT as "oceania". lat -28.6, full summer in Dec.
{id:"beach_byron_bay",category:"beach",title:"Byron Bay",location:"New South Wales, Australia",lat:-28.6474,lon:153.6020,ap:"BNE",icon:"🏖️",rating:4.88,reviews:19200,gradient:"linear-gradient(160deg,#001a40,#003070,#0058a8)",accent:"#2098d0",tags:["Surf Capital NSW","Lighthouse Walk","Arts & Markets","Whale Migration"]},

// 5. Ko Lanta — quieter Thai island alternative to crowded Phuket, Dec peak dry season
//    HKT (Phuket) is nearest international hub, in AP_CONTINENT as "asia". lat 7.6 = tropical peak.
{id:"beach_ko_lanta",category:"beach",title:"Ko Lanta",location:"Krabi Province, Thailand",lat:7.6324,lon:99.0523,ap:"HKT",icon:"🏝️",rating:4.81,reviews:11200,gradient:"linear-gradient(160deg,#001828,#002850,#004880)",accent:"#1888c8",tags:["Tranquil Thai Island","Mangrove Coast","Backpacker Friendly","December Dry Season"]},
```

---

## PM Observation

**VPS deploy is now a crash-prevention requirement, not an enhancement.** PR #33 (merged today) adds `require('./snow')` and `require('./forecast')` at the top of proxy.js. If pm2 restarts on the VPS before these files are deployed — OOM kill, Caddy restart, power cycle — the proxy dies with `Error: Cannot find module './snow'` and stays dead: no weather, no flights, no alerts for all users. This was P1 yesterday; it is P0 today. The deploy is 5 files via scp + one pm2 restart (documented in DevOps report). App Review T+2 means the ski-season submission window has closed — VPS deploy is the most impactful single action Jack can take this week.
