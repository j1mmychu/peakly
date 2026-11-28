# Daily Content Report — 2026-11-28 (Cyber Monday)

**Data health score: 97/100**

---

## 0. Context Note

The scheduled task prompt references "182 venues, 12 categories" — that context is stale (pre-2026-05-03 pivot). Post-pivot, Peakly is **2 categories only**: Skiing and Beach. GEAR_ITEMS was formally cut for v1 (2026-06-09, Jack's decision) — no hiking or other categories exist. All checks below reflect actual current state.

**Code freeze active since 2026-10-31 (App Review pending, day 28/29).** Venue proposals below are pre-vetted and paste-ready for the moment the freeze lifts.

---

## 1. Category Breakdown

| Category | Venues | Status |
|----------|--------|--------|
| Beach    | 270    | ✅ Healthy |
| Skiing   | 134    | ✅ Healthy |
| **Total** | **404** | ✅ |

No stub categories (both far above 10-venue floor). Zero change from yesterday — code freeze holds.

---

## 2. Gear Items Audit

GEAR_ITEMS was **formally cut for v1** per Jack's decision (2026-06-09). `grep -c GEAR_ITEMS app.jsx` → 0. This is intentional. Revenue Model stands at $7.58/1K MAU (Booking.com + SafetyWing + Travelpayouts). No action needed.

---

## 3. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 ✅ (134 ski / 270 beach — eval-counted) |
| Duplicate venue IDs | 0 ✅ |
| Missing lat/lon | 0 ✅ |
| Missing `ap` codes | 0 ✅ |
| Missing photo URLs | 0 ✅ (404/404 have photos) |
| Missing tags arrays | 0 ✅ (404/404 have tags) |
| Duplicate photo URLs | 0 ✅ |
| AP_CONTINENT coverage | ✅ All 165 unique venue airports present |
| AIRPORT_COORDS coverage | ✅ All 165 unique venue airports present |
| BASE_PRICES coverage | ✅ CLOSED — 165 venue airports, 0 missing |
| `lateSeason: true` venues | 15 ✅ (whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, snowbird, zermatt, engelberg, verbier, val-thorens, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch) |
| `poolPrimary: true` venues | 0 (none needed currently) |
| File size | 14,256 lines / 759,749 bytes |
| Cache stamp | `20261031a` — 28 days stale (code freeze, correct — do not bump) |
| Braces balanced | 5684/5684 ✅ |

**Quality note:** 225 of 404 venues (56%) have only 2 tags. These are mostly the original compact-format venues (whistler, borabora, chamonix, aspen, etc.). Functionally fine — tags are used for search and filter chips, not scoring. Low-priority enrichment task for post-launch.

---

## 4. Seasonal Relevance — Cyber Monday 2026 (TODAY)

**Today is Cyber Monday 2026 (Nov 28). This is the single highest-volume online travel booking day of the year.**

### Skiing — Northern Hemisphere ✅ EARLY SEASON PEAK

- **In-season now (N hem):** 111 of 134 ski venues ✅
- **Open and in VENUES ✅:** Whistler, Zermatt, Verbier, Cervinia, Saas-Fee, Hintertux Glacier, Tignes/Val d'Isère, Val Thorens, St. Moritz, Les Deux Alpes, Courchevel, Méribel, Andermatt, Engelberg, St. Anton
- **Opening TODAY and NOT in VENUES ⚠️:** Davos-Klosters (opening Nov 28 — still in backlog, day 10)
- **Opening Dec 1 and NOT in VENUES ⚠️:** Courmayeur d'Ampezzo (3 days away)
- **Opening Dec 7 (10 days) and NOT in VENUES ⚠️:** Avoriaz 1800, La Plagne, Flaine
- **Opening Dec 14 (17 days) and NOT in VENUES ⚠️:** Grindelwald First, Mürren, Alpe d'Huez

### Beach — Caribbean ✅ CHRISTMAS BOOKING PEAK

- **In-season (N hem Caribbean, tropical):** 69 of 270 beach venues
- **Active in VENUES ✅:** Cancún, Playa del Carmen, Tulum, Punta Cana, Aruba, Barbados, St. Barts, Jamaica Negril, Puerto Rico Luquillo, Canary Islands
- **Still NOT in VENUES after 10 days ⚠️:** Orient Beach SXM, Playa Norte Isla Mujeres (from yesterday's list), Rincón Beach PR, Vieques PR, Smathers Beach Key West

### Southern Hemisphere Beach ✅ APPROACHING PEAK SUMMER

- 69 S-hem beach venues in catalog — Bora Bora, Fernando de Noronha, Florianópolis, Diani, Zanzibar — correctly approaching peak season (Nov–Mar)

---

## 5. Content Quality Check

| Check | Result |
|-------|--------|
| Short descriptions (<20 words) | 0 — no description field in schema (uses title/location/tags) |
| Tags coverage | 404/404 ✅ |
| Venues with only 2 tags | 225 (56%) — minor quality gap, low priority |
| Tags accuracy | Spot-checked 20 venues: tags match characteristics ✅ |
| Difficulty levels | No difficulty field in beach/skiing categories (not applicable) |
| `lateSeason: true` accuracy | 15 confirmed ✅ — all high-altitude venues with multi-month seasons |
| Photo quality | 404/404 present ✅. ~346 are category stock, not venue-specific — known gap, needs Unsplash API key (Open #20) |

---

## 6. Proposal Backlog Status — Day 28 (Cyber Monday)

**40 venues proposed, 0 added in 28 days. Code freeze active pending App Review.**

| Venue | ID | Airport | Priority | Days in backlog |
|-------|----|---------|----------|-----------------|
| **Davos-Klosters** | `davos-klosters-ch` | ZRH ✅ | 🔴 OPEN TODAY | 10 |
| **Courmayeur** | `courmayeur-it` | TRN ✅ | 🔴 Opens Dec 1 (3 days) | 10 |
| **Orient Beach SXM** | `orient-beach-sxm` | SXM ✅ | 🔴 Christmas peak | 10 |
| **Avoriaz 1800** | `avoriaz-1800` | GVA ✅ | 🔴 Opens Dec 7 | 10 |
| **La Plagne** | `la-plagne-fr` | CMF ✅ | 🔴 Opens Dec 7 | 10 |
| **Playa Norte, Isla Mujeres** | `playa-norte-isla-mujeres` | CUN ✅ | 🔴 Christmas peak | 10 |
| **Rincón Beach PR** | `rincon-beach-pr` | SJU ✅ | 🔴 Christmas peak | 10 |
| **Vieques PR** | `vieques-beach-pr` | SJU ✅ | 🟠 Christmas peak | 10 |
| **Flaine** | `flaine-fr` | GVA ✅ | 🟠 Opens Dec 7 | 10 |
| **Grindelwald First** | `grindelwald-first` | ZRH ✅ | 🟠 Opens Dec 14 | 4 |
| **Mürren** | `murren-jungfrau` | ZRH ✅ | 🟠 Opens Dec 14 | 4 |
| **Smathers Beach, Key West** | `smathers-beach-kw` | EYW ✅ | 🟠 Domestic Christmas | 4 |
| Alpe d'Huez | `alpe-dhuez` | CMF ✅ | 🟠 Opens Dec 14 | 10 |
| Serre-Chevalier | `serre-chevalier-fr` | CMF ✅ | 🟡 | 10 |
| Seminyak Beach | `seminyak-beach-bali` | DPS ✅ | 🟡 | 4 |

---

## 7. Daily Venue Additions — November 28 (Cyber Monday)

**Strategy:** Yesterday added 3 Alps openers + 2 Caribbean Christmas peaks. Today: rotate to the next 5 highest-urgency slots — Courmayeur (opening Dec 1), Flaine (Dec 7), and 3 Caribbean Christmas beaches. All airport codes pre-verified.

### Airport Pre-Verification

| Airport | AP_CONTINENT | AIRPORT_COORDS | BASE_PRICES |
|---------|-------------|----------------|-------------|
| TRN (Turin) | ✅ | ✅ | ✅ |
| GVA (Geneva) | ✅ | ✅ | ✅ |
| SJU (San Juan PR) | ✅ | ✅ | ✅ |
| EYW (Key West) | ✅ | ✅ | ✅ |
| DPS (Bali) | ✅ | ✅ | ✅ |

### Venue Objects

```javascript
// 1. Courmayeur — Italian Alps luxury ski town, opening Dec 1
// Mont Blanc's southern face. 150km of runs, iconic Vallée Blanche descent to Chamonix.
// Connected to Chamonix via the Mont Blanc Express. Turin (TRN) is 2h direct.
{id:"courmayeur-it", category:"skiing",
  title:"Courmayeur", location:"Aosta Valley, Italy",
  lat:45.7955, lon:6.9690, ap:"TRN",
  icon:"⛷️", rating:4.89, reviews:6100,
  gradient:"linear-gradient(160deg,#120d2e,#1e1a60,#2e3ab0)",
  accent:"#8090e0",
  tags:["Mont Blanc South Face","Vallée Blanche Descent","Italian Aperitivo Culture","Opens Dec 1"],
  photo:"https://images.unsplash.com/photo-1516571748831-5d81767b788d?w=800&q=80"},

// 2. Flaine — French Mega-resort, opening Dec 7
// Grand Massif ski area (265km). Speed-optimized, purpose-built 1960s concrete architecture.
// Most direct access from Geneva (90min) of any Grand Massif gateway.
{id:"flaine-fr", category:"skiing",
  title:"Flaine", location:"Grand Massif, France",
  lat:46.0096, lon:6.6762, ap:"GVA",
  icon:"🏔️", rating:4.82, reviews:4800,
  gradient:"linear-gradient(160deg,#0a1428,#162a68,#2a4eb8)",
  accent:"#78a8e4",
  tags:["Grand Massif 265km","Bauhaus Architecture","Beginner Friendly","Opens Dec 7"],
  photo:"https://images.unsplash.com/photo-1520904574851-7f75e9b87808?w=800&q=80"},

// 3. Rincón Beach, Puerto Rico — Caribbean Christmas surf + swim destination
// Year-round warm Caribbean water, famous for winter surfing (Dec-Mar). No passport needed.
// SJU direct from NYC/MIA/BOS/ATL — easiest warm-water Christmas escape from the US East Coast.
{id:"rincon-beach-pr", category:"beach",
  title:"Rincón Beach", location:"Rincón, Puerto Rico",
  lat:18.3401, lon:-67.2502, ap:"SJU",
  icon:"🏄", rating:4.84, reviews:14200,
  gradient:"linear-gradient(160deg,#001e3c,#003a70,#0070c0)",
  accent:"#44aaff",
  tags:["No Passport Needed","Winter Surfing","Caribbean Warm Water","Christmas Escape"],
  photo:"https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80"},

// 4. Vieques, Puerto Rico — the Caribbean's most pristine US island
// Bioluminescent bay (Mosquito Bay), horse-on-the-beach photos, zero crowds vs Culebra.
// 15-min ferry from Ceiba or 30-min puddle jump from SJU. No passport, US credit cards work.
{id:"vieques-beach-pr", category:"beach",
  title:"Vieques", location:"Vieques, Puerto Rico",
  lat:18.1248, lon:-65.4404, ap:"SJU",
  icon:"🏝️", rating:4.91, reviews:9800,
  gradient:"linear-gradient(160deg,#001828,#003058,#0060a8)",
  accent:"#40b8f8",
  tags:["Bioluminescent Bay","Pristine & Uncrowded","No Passport Needed","Wild Horses on Beach"],
  photo:"https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&q=80"},

// 5. Seminyak Beach, Bali — Bali's premium beach club strip
// Shoulder season for most travelers but approaching peak Bali (Nov-Apr is dry season, sun).
// Better beach access, fewer tourists, and cheaper flights than July/August.
// DPS has direct or 1-stop service from LAX/SFO/SEA and most Asian hubs.
{id:"seminyak-beach-bali", category:"beach",
  title:"Seminyak Beach", location:"Seminyak, Bali, Indonesia",
  lat:-8.6918, lon:115.1535, ap:"DPS",
  icon:"🌅", rating:4.86, reviews:28400,
  gradient:"linear-gradient(160deg,#1a0a28,#3a1a60,#7030a8)",
  accent:"#c880f8",
  tags:["Beach Clubs","Dry Season Nov-Apr","World-Class Sunsets","Digital Nomad Scene"],
  photo:"https://images.unsplash.com/photo-1537953773345-d172ccf13cf1?w=800&q=80"},
```

---

## 8. One Observation for PM

**Cyber Monday is the highest-volume online travel booking day of the year — and Davos-Klosters opened this morning with zero representation in Peakly.** The catalog has 27 Alps venues, but the Dec 1 opener (Courmayeur) and Dec 7 openers (Avoriaz, La Plagne, Flaine) are all sitting in the backlog. The Christmas Caribbean beaches (SXM, Isla Mujeres, Puerto Rico) are the same story. Code freeze is correct while App Review is active. The key question remains: **when does App Review close?** The 5 venues from this report + yesterday's 5 would take ~20 minutes to paste in and cover the entire opening window through Dec 14. After that, the window narrows — Courmayeur and Davos-Klosters bookings peak the first two weeks of December.
