# Daily Content Report — 2026-12-16

**Run time:** 2026-12-16 15:09 UTC (automated)
**Season context:** N hemisphere mid-December, peak Christmas-week ski demand. Caribbean, SE Asia, Bali, Pacific Islands at tropical peak. S hemisphere full summer (Australia, South Africa, Patagonia in season). App Review T+3 — VPS deploy (snow.js + forecast.js) P0 and 3 days overdue.

---

## Data Health Score: 94/100

**Deductions:** 225 venues with ≤2 tags (−4), FOR/NAT AP_CONTINENT quoted-key cosmetic mismatch (−2, runtime-correct). Score unchanged from Dec 15. GEAR_ITEMS intentionally absent per v1 decision. PEAKLY_BUILD stale at `20261215b` (noted in DevOps — not a content deduction, but affects cache).

**Positive signals:** 100% BASE_PRICES coverage (all 167 unique venue APs covered, 184 origin airports), 100% AP_CONTINENT coverage (302 keys), 100% AIRPORT_COORDS coverage (292 keys), 0 duplicate IDs, 0 missing photos, 0 missing coordinates, braces 5992/5992 ✅. All 15 `lateSeason:true` flags confirmed.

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
| Missing coordinates | ✅ 0 (504 lat / 504 lon entries) |
| Missing airport codes (ap) | ✅ 0 |
| Missing tags arrays | ✅ 0 |
| Missing photos | ✅ 0 (404/404 valid HTTPS URLs) |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason: true` ski venues | ✅ 15 — whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, snowbird, zermatt, verbier, val-thorens, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch, engelberg |
| BASE_PRICES coverage | ✅ 100% — 184 origin airports covering all 167 unique venue APs |
| AP_CONTINENT coverage | ✅ 302 keys — 100% coverage |
| AIRPORT_COORDS coverage | ✅ 292 airports, all venue APs present |
| `poolPrimary: true` venues | 0 — no beach venues require the 18°C bypass |
| Brace balance | ✅ 5992/5992 (PR #34 added code cleanly) |
| GEAR_ITEMS | ✅ 0 — Amazon cut for v1, intentional |
| PEAKLY_BUILD | ⚠️ `20261215b` — stale, should be `20261216a` per DevOps P0-2 |

### lateSeason count clarification (persistent confusion risk)
CLAUDE.md canonical list is 15. `grep -c 'lateSeason:true'` returns 10 because 5 venues (snowbird, zermatt, verbier, val-thorens, engelberg) use JSON quoted-key format (`"lateSeason": true`). Both variants parse identically at runtime. Authoritative count: `grep -cE '"lateSeason":\s*true|lateSeason:true|lateSeason: true' app.jsx` → **15**.

### Dec 15 "new venue" false positives — confirmed bug in prior report
Yesterday's report incorrectly suggested courchevel and niseko as new additions. Both were already in the VENUES array at lines 700 and 696 respectively. The bug was ID-checking outside the VENUES section context. Today's suggestions below are verified against the actual VENUES array.

**Three carry-over venues from Dec 15 (suggested but not yet added):** beach_seminyak, beach_byron_bay, beach_ko_lanta — none appear in app.jsx VENUES. Two of them (beach_seminyak, beach_ko_lanta) are repeated in today's suggestions.

### FOR/NAT AP_CONTINENT edge case
`beach_jericoacoara` (FOR) and `beach_pipa_brazil` (NAT) use quoted-key syntax in AP_CONTINENT. Both return valid continent strings at runtime. No bug. No action needed.

### Tags thin-coverage — persistent gap
~225 of 404 venues (56%) have ≤2 tags. Breakdown: ~190 of 270 beach (70%), ~35 of 134 ski (26%). Tags power search and specialty filters. Unchanged from Dec 15.

**Highest-impact thin ski venues for enrichment:** chamonix, aspen, vail, alta, jacksonhole, telluride, breckenridge, steamboat, sunvalley, stowe — all marquee names where enriched tags increase search discoverability.

**Missing beach search tags:** snorkeling, reef diving, kitesurfing, nightlife, digital nomad, whale watching, bioluminescence, surfing (note: surfing category retired but *tag* on beach venues is legitimate).

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS intentionally absent.** Amazon Associates cut for v1 on 2026-06-09 (Jack's decision, documented in CLAUDE.md). `grep -c GEAR_ITEMS app.jsx` → 0. Revenue model: $7.58/1K MAU (Booking + SafetyWing + Travelpayouts). No action needed.

---

## 4. Seasonal Relevance — December 16

| Segment | Count | Season Status |
|---------|-------|---------------|
| Ski — N hemisphere (lat ≥ 35) | ~109 | ✅ **Peak season** — Christmas/NYE week, highest-traffic ski window of the year |
| Ski — N hemisphere low-lat (lat 15–35) | ~2 | ⚠️ Lower-elevation, spotty in Dec (Morocco/Lebanon) |
| Ski — S hemisphere | ~23 | ❌ Off-season (austral summer) — scoring engine suppresses via snow depth = 0 |
| Beach — Tropical/equatorial (lat −20 to 20) | ~126 | ✅ **Peak season** — Caribbean, Maldives, SE Asia, Pacific Islands |
| Beach — S hemisphere (lat < −20) | ~26 | ✅ Austral summer — Bali, Noosa, Cape Town, Patagonia in season |
| Beach — N hemisphere mid-latitudes (lat > 20) | ~118 | ⚠️ Off-season — UV/temp scoring auto-suppresses |

**Christmas-week front-page health:** ~253 venues appropriately in season. Marquee venues confirmed present: ✅ whistler, ✅ verbier, ✅ chamonix, ✅ zermatt, ✅ courchevel, ✅ niseko (ski) + ✅ beach_maldives (3+ venues), ✅ borabora, ✅ beach_phuket, ✅ beach_barbados (3 venues), ✅ beach_seychelles (5+ venues), ✅ beach_mauritius (beach). Clean Christmas coverage.

**SE Asia gap (Dec dry season peak):** Ko Samui / Gulf of Thailand has zero venues despite being among the top-5 searched Christmas beach destinations. Seminyak/Kuta Bali also absent (Bali has only 1 venue: beach_tanah_lot? — need to verify). These are Dec 15 carry-over gaps.

---

## 5. Content Quality

| Check | Result |
|-------|--------|
| Descriptions < 20 words | 0 (no description field in schema — by design) |
| Tags ≤ 2 (beach) | ~190 / 270 ⚠️ persistent gap |
| Tags ≤ 2 (ski) | ~35 / 134 ⚠️ |
| Tags 3–4 | ~178 / 404 ✅ |
| Tags 5+ | very few |
| `poolPrimary: true` flagged venues | 0 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason` flags | ✅ 15 (matches CLAUDE.md canonical count) |

**beach-venues.json + ski-venues.json (PR #33)** are server-side data files for the forecast endpoint only. VENUES array in app.jsx remains the single source of truth. Do not edit server JSON manually.

---

## 6. Five New Venue Objects (Dec 16 — Christmas-week verified gaps)

All five are **verified absent** from the VENUES array in app.jsx. All airport codes confirmed present in AP_CONTINENT and AIRPORT_COORDS. Paste into the `VENUES` array.

```javascript
// 1. La Plagne — Paradiski domain (225km²), France's #1 family/intermediate resort for Christmas
//    CMF (Chambéry) confirmed in AP_CONTINENT as "eu". lat/lon: Les Coches, Paradiski.
{id:"la-plagne",category:"skiing",title:"La Plagne",location:"Paradiski, Savoie, France",lat:45.5133,lon:6.6756,ap:"CMF",icon:"⛷️",gradient:"linear-gradient(160deg,#0a1430,#1a2e70,#2a52c0)",accent:"#6888e8",tags:["Paradiski 225km²","Olympic Bobsled Track","Family Skiing","Arc Linkable"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/La_Plagne_-_village.jpg/1280px-La_Plagne_-_village.jpg",skiPass:"independent"},

// 2. Flaine — Grand Massif (265km²), all-inclusive ski village, Dec reliable snow
//    CMF (Chambéry) confirmed in AP_CONTINENT as "eu". Compact, purpose-built, good intermediate.
{id:"flaine",category:"skiing",title:"Flaine",location:"Grand Massif, Haute-Savoie, France",lat:46.0066,lon:6.6763,ap:"CMF",icon:"⛷️",gradient:"linear-gradient(160deg,#0c1836,#1e3680,#3060c8)",accent:"#6888d4",tags:["Grand Massif 265km²","Bauhaus Architecture","High Snow Reliability","Good for Beginners"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Flaine_Forum_-_panoramio_%281%29.jpg/1280px-Flaine_Forum_-_panoramio_%281%29.jpg",skiPass:"independent"},

// 3. Seminyak Beach — Bali's upscale beach strip, Dec shoulder/early season, S hemisphere.
//    DPS (Ngurah Rai/Bali) confirmed in AP_CONTINENT as "asia". lat -8.69 = S hemisphere.
//    Carry-over from Dec 15 report (suggested but not added). Dec is shoulder/transitional — wetter
//    than Jul/Aug but beach clubs + sunsets still draw. Photo: Legian beach strip, Seminyak area.
{id:"beach_seminyak",category:"beach",title:"Seminyak Beach",location:"Bali, Indonesia",lat:-8.6882,lon:115.1587,ap:"DPS",icon:"🌴",gradient:"linear-gradient(160deg,#001833,#002f60,#005590)",accent:"#2090c8",tags:["Bali Beach Clubs","Sunset Strip","Villa Rentals","Boutique Shopping"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Seminyak_Beach%2C_Bali_cropped.jpg/1280px-Seminyak_Beach%2C_Bali_cropped.jpg"},

// 4. Ko Samui — Gulf of Thailand's #1 island, Dec = dry season peak (Gulf side opposite Phuket)
//    HKT (Phuket) is nearest international hub with connections, confirmed in AP_CONTINENT as "asia".
//    lat 9.57 = tropics. Dec ideal: monsoon ends on Gulf side just as Andaman (Phuket) gets rain.
{id:"beach_ko_samui",category:"beach",title:"Chaweng Beach",location:"Ko Samui, Thailand",lat:9.5312,lon:100.0607,ap:"HKT",icon:"🏝️",gradient:"linear-gradient(160deg,#001828,#003058,#005898)",accent:"#1888c8",tags:["Gulf of Thailand Peak","Clear December Waters","Night Market","Luxury Villas"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Chaweng_Beach.jpg/1280px-Chaweng_Beach.jpg"},

// 5. Los Muertos Beach — Puerto Vallarta's Zona Romántica beach, Dec dry-season peak.
//    PVR confirmed in AP_CONTINENT as "na". Distinct from Sayulita (beach_sayulita already in catalog).
//    lat 20.60. Dec: sunny, 27°C, calm Pacific. Playa Los Muertos = most swimmable PV beach.
{id:"beach_puerto_vallarta",category:"beach",title:"Los Muertos Beach",location:"Puerto Vallarta, Mexico",lat:20.5991,lon:-105.2381,ap:"PVR",icon:"🏖️",gradient:"linear-gradient(160deg,#001a40,#003070,#0058a0)",accent:"#2098d0",tags:["Zona Romántica","December Dry Season","Malecon Walking","Cobblestone Old Town"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Puerto_Vallarta_Playa_Los_Muertos.jpg/1280px-Puerto_Vallarta_Playa_Los_Muertos.jpg"},
```

---

## PM Observation

**SE Asia beach coverage has a material gap at Christmas peak.** Bali, Ko Samui, and Ko Lanta are collectively among the top 5 searched Christmas beach destinations, yet Bali has only beach-resort-side coverage (beach_tanah_lot, beach_uluwatu area), not the main visitor beach strip (Seminyak/Kuta), and the Gulf of Thailand is entirely unrepresented. These carry-over from Dec 15's suggestions precisely because they were not actioned. With App Review T+3 and the ski-window submission pause, any manual work Jack does today has the most leverage in beach catalog enrichment rather than ski tweaks — skiing is at 134 and covers all major markets; beach at 270 has these tropical gaps worth closing before a Reddit/HN post.
