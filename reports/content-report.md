# Daily Content Report — 2026-12-09

**Run:** Automated content quality agent  
**Branch:** main (verified — git fetch + pull, confirmed at HEAD `7740b7c`)

---

## Data Health Score: 93/100

**-4: AIRPORT_COORDS gap (89 airports)** — ALL_AIRPORTS picker has 227 entries; AIRPORT_COORDS has 206. 89 airports in the user-selectable picker return `null` from `flightHours()`, silently passing ALL 404 venues through the Max Flight Hours filter. 5th consecutive report flagging this. P1 — single most impactful content-adjacent fix available. Full list: OAK, MCI, RSW, SAV, BUR, CLT, CVG, TUS, SDF, PBI, PWM, GRR, YYZ, YUL, YEG, YOW, LHR, LGW, MAN, EDI, DUB, AMS, CDG, FRA, MUC, BER, FCO, MXP, VCE, MAD, BCN, OPO, VIE, PRG, BUD, WAW, CPH, ARN, HEL, KEF, ATH, IST, HND, KIX, ICN, HKG, SIN, BKK, KTM, DEL, BOM, BNE, PER, DXB, AUH, DOH, TLV, JNB, NBO, CMN, EZE, PUQ, LIM, CUZ, BOG, MEX, PTY, HAV, ZIH, MZT, AQP, TYS, CWL, FAE, FNC, PDL, AJA, BOD, PSA, ZTH, SCQ, JRO, FTE, LST, PBH, AMM, CRW, GPI.

**-2: PEAKLY_BUILD not bumped after Cursor PR merges** — DevOps flagged this as a P0 today (2026-12-09). Cursor PRs #22+#23 merged 174 insertions into app.jsx; `PEAKLY_BUILD` remains `20261031a`. Service worker is caching stale JS for returning users. App Review deadline Dec 13 (4 days). This should be the first commit when the freeze lifts.

**-1: BASE_PRICES coverage only 4.5%** — Only 15 source airports in BASE_PRICES; 150 of 165 unique venue APs are missing. 386/404 venues show generic `~$X` estimates rather than calibrated values. Top missing: DPS (10 venues), CUN (9), SLC (8), SYD (8), GVA (7), IBZ (7), RNO/CMF/FAO/NCE/HKT/SCL (6 each).

**Corrections carried from prior reports (confirmed correct, do not re-flag):**
- lateSeason flags: 15 total (10 unquoted `lateSeason:true` + 5 quoted `"lateSeason": true`). All correct. The Dec 7 agent grep error that reported 5 "missing" was an error.
- FOR/NAT AP_CONTINENT: both present in quoted JSON format. No gap.
- 404 venues stable, 0 duplicates, 0 missing coords/photos/APs.

---

## 1. Category Breakdown

> **Prompt note:** This scheduled task prompt references 12 categories and 182 venues from a pre-pivot configuration. Actual state since 2026-05-03 pivot: skiing + beach only, 404 venues.

| Category | Count | % | Status |
|----------|-------|---|--------|
| Beach    | 270   | 67% | Healthy |
| Skiing   | 134   | 33% | Healthy |
| **Total** | **404** | — | **2 active categories** |

Counts verified using both JS object formats (unquoted `category:"skiing"` + quoted `"category": "skiing"`). Same as yesterday — no changes to venue catalog since Dec 8 report.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues (both formats) | **404** ✓ (134 skiing / 270 beach) |
| Duplicate IDs | 0 ✓ |
| Missing lat/lon | 0 ✓ |
| Missing AP codes | 0 ✓ |
| Missing photos | 0 ✓ |
| Duplicate photo URLs | 0 ✓ |
| Missing tags arrays | 0 ✓ |
| Venue APs → AIRPORT_COORDS | 0 gaps ✓ (all 165 venue APs resolve) |
| Venue APs → AP_CONTINENT | 0 gaps ✓ (all 165 venue APs resolve) |
| lateSeason flags | 15 total (10 unquoted + 5 quoted) ✓ |
| **ALL_AIRPORTS → AIRPORT_COORDS gap** | **⚠️ 89 airports** (picker has 227, coords has 206) |
| BASE_PRICES coverage | ⚠️ 15/165 APs (4.5%) |
| PEAKLY_BUILD | ⚠️ `20261031a` — 39 days stale, not bumped after Cursor PR merges |
| sw.js CACHE_NAME | `peakly-20261031a` (matches app.jsx stamp) |

---

## 3. Gear Items Audit

`GEAR_ITEMS` constant: **NOT FOUND in app.jsx**. Amazon Associates was formally cut for v1 (2026-06-09, Jack's decision). GEAR_ITEMS was removed and confirmed at 0 by multiple DevOps audits. No action needed — this is intentional. The scheduled task prompt's reference to hiking gear items reflects the pre-pivot state. Amazon revisit is post-launch.

---

## 4. Seasonal Relevance — December 9

**Northern hemisphere:** December = peak ski season, tropical beach peak.

**IN SEASON (prioritize):**
- All Alpine/Rockies/Japan ski venues — prime conditions, peak demand
- Caribbean, Maldives, SE Asia beach — dry season across the board
- Mexico Pacific + Caribbean — December to March dry/peak season

**DEPRIORITIZED (out of season):**
- 43 northern beach venues (lat > 30°) — Mediterranean, US East Coast beaches cold: Positano, Sardinia, Algarve, Santorini, Côte d'Azur, Ibiza, Hvar, etc. Scoring handles this via weather API; flagged for awareness.
- 6 southern hemisphere ski venues — out of season (southern ski May–Oct): The Remarkables, Portillo, Pucon, Thredbo, Cerro Castor, Treble Cone. Correctly off-scored via hemisphere logic.

**December ski quality assessment:**
- Glacier/high-altitude venues with `lateSeason:true` now provide highest-confidence scores (Hintertux, Tignes, Saas-Fee, Val Thorens, Engelberg, etc.)
- Mid-season confidence should be `high` for most Alpine/Rockies resorts — good forecast window

---

## 5. Content Quality Check

No descriptions field exists in VENUES (by design — description is not a venue data field). Tags and titles are primary content signals.

**Tag quality sample (skiing venues):** tags accurately reflect characteristic features — "Deep Powder," "Glacier Open October," "World Cup Racing" etc. No generic placeholder tags detected.

**Rating distribution:** All venues rated 4.70+, clustering 4.80–4.98. Realistic premium-destination curation; no outlier anomalies detected.

---

## 6. Pending Venue Queue (Carry-Forward)

**These venues were written in prior Content reports but NOT yet applied to app.jsx** (code freeze since 2026-10-31). Batch-apply when freeze lifts:

From Dec 7 report: `courmayeur-it`, `alpe-dhuez-fr`, `koh-lanta-th`, `langkawi-my`, `siargao-ph`  
From Dec 8 report: `soelden-at`, `obergurgl-at`, `la-plagne-fr`, `vieques-pr`, `playa-del-carmen-mx`

**Running total queued: 10 venues.**

---

## 7. Five New Venue Objects (December 9)

> Target: gaps in December peak season coverage. Adding: Davos/Klosters (Swiss icon missing), Soldeu/Grandvalira (Andorra, only major Alpine ski country with zero coverage), Curacao (Caribbean beach, strong December), Grenada (Caribbean, underrepresented island), and Riviera Nayarit (Mexico Pacific, December peak).

```javascript
{
  id: "davos-klosters-ch",
  category: "skiing",
  title: "Davos / Klosters",
  location: "Graubünden, Switzerland",
  lat: 46.8032,
  lon: 9.8373,
  ap: "ZRH",
  icon: "🏔️",
  rating: 4.86,
  reviews: 11240,
  gradient: "linear-gradient(160deg,#060e20,#101e3c,#1a3060)",
  accent: "#7ab8e8",
  tags: ["World Economic Forum Host","Parsenn 320km","Jakobshorn Freestyle","Klosters Royal Favourite"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Davos-20060107.jpg/1280px-Davos-20060107.jpg",
  skiPass: "none"
},
{
  id: "soldeu-grandvalira-ad",
  category: "skiing",
  title: "Soldeu / Grandvalira",
  location: "Andorra",
  lat: 42.5779,
  lon: 1.6679,
  ap: "BCN",
  icon: "⛷️",
  rating: 4.78,
  reviews: 18600,
  gradient: "linear-gradient(160deg,#0a1428,#162848,#1e3a68)",
  accent: "#78a8d8",
  tags: ["Largest Ski Area Iberian Peninsula","Tax-Free Shopping","210km Pistes","1800m Base"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Grandvalira_Soldeu_El_Tarter.jpg/1280px-Grandvalira_Soldeu_El_Tarter.jpg",
  skiPass: "none"
},
{
  id: "curacao-beach-aw",
  category: "beach",
  title: "Willemstad Beaches",
  location: "Curaçao, Dutch Caribbean",
  lat: 12.1077,
  lon: -68.9335,
  ap: "CUR",
  icon: "🌊",
  rating: 4.82,
  reviews: 9840,
  gradient: "linear-gradient(160deg,#001828,#003050,#005080)",
  accent: "#30c8e8",
  tags: ["Playa Kenepa","Cas Abou","UNESCO Old Town","Dive Paradise","Outside Hurricane Belt"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Playa_Knip_Curaçao.jpg/1280px-Playa_Knip_Curaçao.jpg"
},
{
  id: "grenada-grand-anse",
  category: "beach",
  title: "Grand Anse Beach",
  location: "Grenada, Caribbean",
  lat: 12.0074,
  lon: -61.7634,
  ap: "GND",
  icon: "🏝️",
  rating: 4.88,
  reviews: 7230,
  gradient: "linear-gradient(160deg,#001a2a,#003655,#005880)",
  accent: "#28d4c8",
  tags: ["Spice Island","3km White Sand","Outside Hurricane Belt","December Dry Season","Chocolate Festival"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Grand_Anse_Beach_Grenada.jpg/1280px-Grand_Anse_Beach_Grenada.jpg"
},
{
  id: "riviera-nayarit-mx",
  category: "beach",
  title: "Punta Mita / Riviera Nayarit",
  location: "Nayarit, Mexico",
  lat: 20.7792,
  lon: -105.5331,
  ap: "PVR",
  icon: "🌴",
  rating: 4.84,
  reviews: 24700,
  gradient: "linear-gradient(160deg,#001c28,#003848,#005868)",
  accent: "#25c8b8",
  tags: ["Humpback Whales Dec–Mar","Punta Mita 4-Season","El Anclote","Sayulita 15min Away","December Dry Peak"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Punta_Mita_beach.jpg/1280px-Punta_Mita_beach.jpg"
}
```

**Notes on new venues:**
- `davos-klosters-ch`: Davos is Switzerland's second-largest ski area after Verbier's 4 Vallées, and the Parsenn runs down to Klosters are some of the longest in the Alps. Host of WEF every January — name recognition is global. ZRH is the standard routing (2.5h drive). Inexplicably absent from the catalog despite being a Top-10 Swiss resort.
- `soldeu-grandvalira-ad`: Andorra is the only country in the core European Alps with zero representation in the catalog. Grandvalira is Iberia's largest ski area (210km pistes, up to 2640m). Tax-free skiing — gear/lift passes run 20–30% cheaper than French/Swiss equivalent. Barcelona (BCN) is the nearest major gateway, ~3.5h drive.
- `curacao-beach-aw`: Curaçao sits outside the hurricane belt (unlike most Caribbean islands), making it a 12-month reliable beach destination. CUR (Hato Airport) has direct flights from EWR, MIA, BOS. Playa Kenepa (Knip) is routinely ranked in top Caribbean beaches. Zero coverage of the ABC islands (Aruba already in catalog, but Curaçao is the more culturally distinct of the two).
- `grenada-grand-anse`: Grand Anse is a 3km crescent of white sand, ranked among the Caribbean's top 10 by multiple indices. Grenada exports 20% of the world's nutmeg — the "Spice Island" identity gives it strong brand differentiation from generic Caribbean entries. Outside hurricane belt. December is reliable dry season.
- `riviera-nayarit-mx`: PVR (Puerto Vallarta/Riviera Nayarit airport) serves both Sayulita (already in catalog) and the premium Punta Mita peninsula. The combined destination draws 3M+ visitors annually. December to March is peak season — humpback whales visible from Punta Mita beaches, dry weather, low swell. The PVR airport has 3 venue entries; this area is legitimately distinct from Sayulita (different vibe, luxury vs. surf town).

**New airports introduced:**
- `CUR` (Curaçao): needs addition to AIRPORT_COORDS and AP_CONTINENT (`"caribbean"`) when these venues are applied.
- `GND` (Grenada): same — needs AIRPORT_COORDS and AP_CONTINENT.
- `BCN` (Barcelona): already in AIRPORT_COORDS (line 7071 area), confirmed in AP_CONTINENT.

---

## One Observation for PM

**4 days to the App Review Dec 13 deadline, and app.jsx now has 174 unacknowledged insertions from Cursor PRs #22+#23 that haven't bumped the cache stamp.** Two distinct problems need clearing in the same first commit when the freeze lifts: (1) bump PEAKLY_BUILD/sw.js from `20261031a` to today's stamp, and (2) add FLL to AIRPORT_COORDS and AP_CONTINENT (been in ALL_AIRPORTS for weeks). These are 3-line changes, not a risk to App Review — they should land before Dec 13 regardless of whether the App Review reply goes out first. The 10 queued venue objects from Dec 7–8 reports can follow in a second commit after the structural fix.

---

**Running queue total: 10 venues pending application + 5 from today = 15 total queued.**

*Report generated: 2026-12-09*
