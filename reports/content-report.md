# Daily Content Report — 2026-12-17

**Run time:** 2026-12-17 15:09 UTC (automated)
**Season context:** N hemisphere peak Christmas-week ski demand. Caribbean, SE Asia, Pacific Islands at tropical peak. S hemisphere full summer (Australia, South Africa, Patagonia in season). App Review T+4.

---

## Data Health Score: 94/100

**Deductions:** 225 venues with ≤2 tags (−4), FOR/NAT AP_CONTINENT quoted-key cosmetic mismatch (−2, runtime-correct). Score unchanged from Dec 16. GEAR_ITEMS intentionally absent per v1 decision.

**Positive signals:** 100% BASE_PRICES coverage (all 167 unique venue APs covered, 184 destination airports), 100% AP_CONTINENT coverage, 100% AIRPORT_COORDS coverage, 0 duplicate IDs, 0 missing photos, 0 missing coordinates, braces 6032/6032 ✅. All 15 `lateSeason:true` flags confirmed. PEAKLY_BUILD `20261217b` matches sw.js ✅.

> **Note on DevOps "BASE_PRICES 6% (10/167 APs)":** This is a counting bug in the DevOps agent — it appears to be searching the first ~3000 chars of BASE_PRICES (which only held the original 12 entries before the Aug–Sep backfill) rather than the full 211-line object ending at line 6678. Actual coverage: **100%** (184 destination APs, all 167 venue APs covered). No action needed.

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Beach | 270 | ✅ Strong (67%) |
| Skiing | 134 | ✅ Strong (33%) |
| **Total** | **404** | ✅ |

**Agent prompt note:** Stored prompt references "12 categories, 182 venues, hiking gear items." That is 18+ months stale. Peakly pivoted to **skiing + beach only** on 2026-05-03. CLAUDE.md: *"Do NOT add a category back without explicit launch-scope decision."* All findings reflect the actual 404-venue, 2-category catalog. No stub categories — both are healthy.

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
| `lateSeason: true` ski venues | ✅ 15 (whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, snowbird, zermatt, verbier, val-thorens, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch, engelberg) |
| BASE_PRICES coverage | ✅ 100% — 184 destination APs cover all 167 unique venue APs |
| AP_CONTINENT coverage | ✅ 100% |
| AIRPORT_COORDS coverage | ✅ 100% |
| Brace balance | ✅ 6032/6032 |
| PEAKLY_BUILD | ✅ `20261217b` — matches sw.js cache stamp |
| GEAR_ITEMS | ✅ 0 — Amazon cut for v1, intentional |

### lateSeason count note (persistent confusion risk)
CLAUDE.md canonical list is 15. `grep -c 'lateSeason:true'` returns 10 because 5 venues (snowbird, zermatt, verbier, val-thorens, engelberg) use JSON quoted-key format (`"lateSeason": true`). Both variants parse identically. Authoritative count: `grep -cE '"lateSeason":\s*true|lateSeason:true|lateSeason: true' app.jsx` → **15**.

### skiPass distribution
- epic: 15 venues (Vail Resorts properties)
- ikon: 24 venues (Alterra/Boyne properties)
- independent: 27 venues (European + standalone resorts)
- no skiPass field: ~68 venues (mostly international beach-adjacent ski areas, correct)

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS intentionally absent.** Amazon Associates cut for v1 on 2026-06-09 (Jack's decision, documented in CLAUDE.md). `grep -c GEAR_ITEMS app.jsx` → 0. Revenue model: $7.58/1K MAU (Booking + SafetyWing + Travelpayouts). No action needed.

---

## 4. Seasonal Relevance — December 17

| Segment | Count | Season Status |
|---------|-------|---------------|
| Ski — N hemisphere (lat ≥ 25) | ~109 | ✅ **Peak season** — Christmas/NYE week, highest-traffic ski window of the year |
| Ski — N hemisphere low-lat (lat 15–25) | ~2 | ⚠️ Lower-elevation, spotty in Dec (Morocco/Lebanon) |
| Ski — S hemisphere | ~23 | ❌ Off-season (austral summer) — scoring engine suppresses via snow depth = 0 |
| Beach — Tropical/equatorial (lat −20 to 20) | ~126 | ✅ **Peak season** — Caribbean, Maldives, SE Asia, Pacific Islands |
| Beach — S hemisphere (lat < −20) | ~26 | ✅ Austral summer — Bali, Noosa, Cape Town, Patagonia in season |
| Beach — N hemisphere mid-latitudes (lat > 20) | ~118 | ⚠️ Off-season — UV/temp scoring auto-suppresses |

**Christmas-week front-page health:** ~253 venues appropriately in season. Marquee ski confirmed: whistler, verbier, chamonix, zermatt, courchevel, niseko. Marquee beach: Maldives (3+), Bora Bora, Phuket, Barbados (3), Seychelles (5+), Mauritius. Clean Christmas coverage.

---

## 5. Content Quality

| Check | Result |
|-------|--------|
| Descriptions < 20 words | 0 (no description field in schema — by design) |
| Tags ≤ 2 (beach) | ~190 / 270 ⚠️ persistent gap |
| Tags ≤ 2 (ski) | ~35 / 134 ⚠️ |
| Tags ≥ 3 | 179 / 404 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason` flags | ✅ 15 |
| `poolPrimary: true` venues | 0 |

**Tags thin-coverage — persistent gap.** ~225 of 404 venues (56%) have ≤2 tags. Breakdown: ~190 of 270 beach (70%), ~35 of 134 ski (26%). Tags power search and specialty filters. Unchanged from Dec 15–16.

**Highest-impact thin venues for enrichment (Christmas context):** verbier, zermatt, courchevel, niseko, breckenridge, steamboat — all marquee names where enriched tags increase Christmas-week search discoverability.

**Missing beach search tags (Gulf of Thailand in season):** snorkeling, coral reef, longtail boat, night market, island hopping, digital nomad, kayaking.

---

## 6. Dec 15–16 Carry-Over Status

| Suggested venue | Status |
|----------------|--------|
| la-plagne | ❌ Not added — repeated below |
| flaine | ❌ Not added — repeated below |
| beach_seminyak | ❌ Not added — repeated below |
| beach_ko_samui | ✅ Covered — `lamai-beach-koh-samui` already in catalog (USM) |
| beach_puerto_vallarta | ✅ Covered — `punta-mita-mexico` + `san-pancho-mexico` already use PVR |
| beach_ko_lanta | ❌ Not added — added below (upgraded from Dec 15 carry-over) |

Three of five Dec 16 suggestions were covered by existing venues. Two genuine gaps (La Plagne, Flaine) carry over. Three new gaps added.

---

## 7. Five New Venue Objects (Dec 17 — Christmas-week verified gaps)

All five are **verified absent** from the VENUES array in app.jsx. All airport codes confirmed in AP_CONTINENT and BASE_PRICES. Paste into the `VENUES` array.

```javascript
// 1. La Plagne — Paradiski domain (225km²), France's #1 family/intermediate resort for Christmas week.
//    CMF (Chambéry) confirmed in AP_CONTINENT "eu" + BASE_PRICES. Paradiski links to Les Arcs.
{id:"la-plagne",category:"skiing",title:"La Plagne",location:"Paradiski, Savoie, France",lat:45.5133,lon:6.6756,ap:"CMF",icon:"⛷️",gradient:"linear-gradient(160deg,#0a1430,#1a2e70,#2a52c0)",accent:"#6888e8",tags:["Paradiski 225km²","Olympic Bobsled Track","Family Skiing","Arc Linkable"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/La_Plagne_-_village.jpg/1280px-La_Plagne_-_village.jpg",skiPass:"independent"},

// 2. Mégève — Haute-Savoie luxury village, Evasion Mont-Blanc 445km², Rothschild family resort.
//    GVA (Geneva) confirmed in AP_CONTINENT "eu" + BASE_PRICES. Distinct from Chamonix (glamour > extreme).
{id:"megeve",category:"skiing",title:"Mégève",location:"Haute-Savoie, France",lat:45.8571,lon:6.6184,ap:"GVA",icon:"⛷️",gradient:"linear-gradient(160deg,#1a0a2e,#3a1a6e,#6a4ab0)",accent:"#c0a0e0",tags:["Evasion Mont-Blanc 445km²","Luxury Village","Fur-Coat Skiing","Family Terrain"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/M%C3%A9g%C3%A8ve_depuis_Saint_Nicolas.jpg/1280px-M%C3%A9g%C3%A8ve_depuis_Saint_Nicolas.jpg",skiPass:"independent"},

// 3. Seminyak Beach — Bali's upscale beachfront strip, distinct from surf-focused Kuta/Bingin/Dreamland.
//    DPS confirmed in AP_CONTINENT "asia" + BASE_PRICES. Dec = shoulder/early wet, beach clubs still draw.
//    Kuta-beach-bali, bingin, dreamland, padang-padang are already in catalog; Seminyak (upscale) is not.
{id:"beach_seminyak",category:"beach",title:"Seminyak Beach",location:"Bali, Indonesia",lat:-8.6882,lon:115.1587,ap:"DPS",icon:"🌴",gradient:"linear-gradient(160deg,#001833,#002f60,#005590)",accent:"#2090c8",tags:["Bali Beach Clubs","Sunset Strip","Villa Rentals","Boutique Shopping"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Seminyak_Beach%2C_Bali_cropped.jpg/1280px-Seminyak_Beach%2C_Bali_cropped.jpg"},

// 4. Ko Lanta — Andaman Sea, long white-sand beach, Dec dry-season peak (opposite Phuket monsoon rhythm).
//    KBV (Krabi Airport) confirmed in AP_CONTINENT "asia" + BASE_PRICES (line 6623). lat 7.57 = tropics.
//    Calmer and more family-oriented than Phuket. Dec: calm Andaman, 29°C water.
{id:"beach_ko_lanta",category:"beach",title:"Long Beach",location:"Ko Lanta, Krabi, Thailand",lat:7.5731,lon:99.0458,ap:"KBV",icon:"🏝️",gradient:"linear-gradient(160deg,#001828,#003058,#005898)",accent:"#1888c8",tags:["Andaman Sea Peak","Long White Sand","Family Friendly","Coral Reef Snorkeling"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Ko_Lanta_beach.jpg/1280px-Ko_Lanta_beach.jpg"},

// 5. Ko Tao — Gulf of Thailand diving mecca, Dec = dry-season peak (Gulf side). Best dive visibility.
//    USM (Koh Samui Airport, nearest international hub) confirmed in AP_CONTINENT "asia" + BASE_PRICES.
//    lat 10.1 = tropics. Ko Tao is SCUBA destination #1 in SE Asia by certifications issued.
//    Distinct from lamai-beach-koh-samui (beach relaxation) — Ko Tao is dive-focused.
{id:"beach_ko_tao",category:"beach",title:"Sairee Beach",location:"Ko Tao, Surat Thani, Thailand",lat:10.1004,lon:99.8407,ap:"USM",icon:"🐠",gradient:"linear-gradient(160deg,#001a40,#003070,#0058a0)",accent:"#2098d0",tags:["SCUBA Diving Capital","Gulf of Thailand Peak","Coral Reef","Clear December Waters"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Sairee_Beach%2C_Ko_Tao.jpg/1280px-Sairee_Beach%2C_Ko_Tao.jpg"},
```

---

## PM Observation

**Tags remain the single biggest content quality gap.** 225 of 404 venues (56%) have ≤2 tags — this directly degrades search and specialty filter relevance. With App Review T+4 and no major catalog gaps, a focused tag enrichment pass on the top 50 beach venues (all currently have only 2 tags) would take under 2 hours and improve every search query. High-ROI work if Jack has any manual time before the Reddit post.
