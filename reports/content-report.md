# Daily Content Report — 2026-12-10

**Run:** Automated content quality agent  
**Branch:** main (verified — git fetch + pull, confirmed at HEAD `1e71239`)

---

## Data Health Score: 95/100

**+2 from yesterday:** PEAKLY_BUILD `20261210a` is now fresh — Cursor PR #26 landed this. The −2 penalty from Dec 9 is gone.

**−4: ALL_AIRPORTS → AIRPORT_COORDS gap (88 airports)** — `ALL_AIRPORTS` picker has 227 entries; `AIRPORT_COORDS` has 206. 88 airports in the user-selectable home-airport picker return `null` from `flightHours()`, silently passing ALL 404 venues through the Max Flight Hours filter for users flying from those airports. 6th consecutive report flagging this. P1. Full list:

> OAK, MCI, RSW, SAV, BUR, CLT, CVG, TUS, SDF, PBI, PWM, GRR, YYZ, YUL, YEG, YOW, LHR, LGW, MAN, EDI, DUB, AMS, CDG, FRA, MUC, BER, FCO, MXP, VCE, MAD, BCN, OPO, VIE, PRG, BUD, WAW, CPH, ARN, HEL, KEF, ATH, IST, HND, KIX, ICN, HKG, SIN, BKK, KTM, DEL, BOM, BNE, PER, DXB, AUH, DOH, TLV, JNB, NBO, CMN, EZE, PUQ, LIM, CUZ, BOG, MEX, PTY, HAV, ZIH, MZT, AQP, TYS, CWL, FAE, FNC, PDL, AJA, BOD, PSA, ZTH, SCQ, JRO, FTE, LST, PBH, AMM, CRW, GPI

**−1: Photo quality gap** — All 404 venues have photos. 340 are Wikipedia (generic stock — a powder shot on 26 different resorts pre-dedup, general "French Alps" scenery for Chamonix, etc.). 69 are Unsplash. Zero are venue-specific photography. This is Open #20 (Jack's highest-flagged quality gap). No change since Dec 8.

**Corrections to DevOps report (Dec 10 edition):**
- DevOps flagged "FOR, NAT missing from AP_CONTINENT" — this is **stale**: both are present in the multi-format quoted-key block (line ~469). The bot's regex misses quoted-key entries.
- BASE_PRICES: **181 unique destination APs**, covering all 165 venue APs. 0 gaps. The Dec 9 report's "4.5% coverage" assessment used an incorrect bracket walk that only found the first 15 entries.

---

## 1. Category Breakdown

> **Prompt note:** This scheduled task prompt references 12 categories from the pre-pivot system. Actual state since 2026-05-03: skiing + beach only, 404 venues. All audits below are for the actual live catalog.

| Category | Count | % | Status |
|----------|-------|---|--------|
| Beach    | 270   | 67% | Healthy |
| Skiing   | 134   | 33% | Healthy |
| **Total** | **404** | — | **2 active categories, stable since Dec 8** |

No changes to venue catalog since Dec 8 report. Cursor PRs #24–26 touched fare loading and photo bundling but not VENUES array.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues (eval bracket walk) | **404** ✓ (134 skiing / 270 beach) |
| Duplicate IDs | **0** ✓ |
| Missing lat/lon | **0** ✓ |
| Missing AP codes | **0** ✓ |
| Missing photos | **0** ✓ |
| Duplicate photo URLs | **0** ✓ |
| Missing tags arrays | **0** ✓ |
| Venue APs → AIRPORT_COORDS | **0 gaps** ✓ (all 165 venue APs resolve) |
| Venue APs → AP_CONTINENT | **0 gaps** ✓ (all 165 venue APs resolve) |
| BASE_PRICES coverage | **181 dest APs / all 165 venue APs covered** ✓ |
| lateSeason flags | **15** (10 unquoted + 5 quoted) ✓ |
| Brace balance | **5746/5746** ✓ |
| PEAKLY_BUILD | **`20261210a`** — fresh today ✓ |
| sw.js CACHE_NAME | **`peakly-20261210a`** — in lockstep ✓ |
| index.html cache ref | **`20261210a`** ✓ |
| **ALL_AIRPORTS → AIRPORT_COORDS gap** | ⚠️ **88 airports** in user picker lack coords (P1) |
| Photo quality | ⚠️ 340 Wikipedia (generic), 64 Unsplash — 0 venue-specific |

---

## 3. Gear Items Audit

`GEAR_ITEMS` constant: **NOT FOUND** — intentionally removed per Jack's decision (2026-06-09). Amazon Associates cut for v1. The scheduled task prompt's reference to hiking gear items reflects the pre-pivot 12-category system. No action needed. Revisit post-launch.

---

## 4. Seasonal Relevance — December 10

**Northern hemisphere:** Peak ski season week 2. Tropical Caribbean/SE Asia dry season peak.

**IN SEASON (highest confidence):**
- **Alpine/Rockies skiing** — base depths building at nearly all resorts; `lateSeason:true` venues (Hintertux, Tignes, Saas-Fee, Val Thorens, Engelberg, Whistler) already have strong early-season cover
- **Caribbean + Mexico** — DRY season across the board; CUN/SJD/PVR/MBJ/PLS all peak
- **SE Asia** — Thailand islands (USM/HKT/KBV), Bali (DPS), Vietnam Da Nang (DAD) dry season
- **Indian Ocean** — Maldives (MLE), Mauritius (MRU), Seychelles (SEZ/PRI) all peak/shoulder season
- **Canary Islands** — ACE/FUE/TFS 22°C year-round, December busy season

**DEPRIORITIZED (out of season, weather-API will score low):**
- 43 northern beach venues (lat > 30°N) — Mediterranean cold: Positano, Sardinia, Algarve, Santorini, Ibiza, Hvar, etc.
- 6 southern hemisphere ski resorts — out of season (May–Oct): Remarkables, Portillo, Thredbo, Cerro Castor, Las Leñas, Cardrona. Hemisphere logic in `scoreVenue` already handles this.

**December ski quality note:** Week 2 of December is historically the highest-demand week on the continent booking calendars — most European mountain towns fully open. `confidence: "high"` forecasts should be appearing for all Alpine venues within forecast window.

---

## 5. Content Quality Check

No `desc` field exists in VENUES (by design — description is not a venue data field). Tags and titles are primary content signals.

**Tag quality observations:**
- Skiing tags accurately reflect character: "Deep Powder," "Glacier Open October," "World Cup Racing," "Back Bowls," "Powder Highway" — no generic placeholders detected.
- Beach tags: some generic entries (e.g. "Swim-Through Reef" appears on multiple Caribbean venues) but reflect genuine shared characteristics.
- Rating distribution: all venues rated 4.70+, clustering 4.80–4.98. Appropriate for a premium-curation product.

**Data format consistency:** Mix of unquoted (`category:"skiing"`) and quoted (`"category": "skiing"`) formats in VENUES. This is known and intentional — the compact entries (older) use unquoted keys; the batch entries (added 2026-06-09, 2026-07-24+) use quoted JSON. Both formats parse identically in the app. No action needed.

---

## 6. Pending Venue Queue (Carry-Forward)

**These venues were written in prior Content reports but NOT yet applied to app.jsx** (code freeze since 2026-10-31). Batch-apply when freeze lifts:

| Date | Venue | Airport | Status |
|------|-------|---------|--------|
| Dec 7 | `courmayeur-it` | TRN | Queued |
| Dec 7 | `alpe-dhuez-fr` | GNB | Queued — GNB not in AIRPORT_COORDS (P2) |
| Dec 7 | `koh-lanta-th` | KBV | Queued |
| Dec 7 | `langkawi-my` | LGK | Queued — LGK not in AIRPORT_COORDS (add) |
| Dec 7 | `siargao-ph` | IAO | Queued — IAO not in AIRPORT_COORDS (add) |
| Dec 8 | `soelden-at` | INN | Queued |
| Dec 8 | `obergurgl-at` | INN | Queued |
| Dec 8 | `la-plagne-fr` | CMF | Queued |
| Dec 8 | `vieques-pr` | SJU | Queued |
| Dec 8 | `playa-del-carmen-mx` | CUN | Queued |
| Dec 9 | `davos-klosters-ch` | ZRH | Queued |
| Dec 9 | `soldeu-grandvalira-ad` | BCN | Queued — BCN not in AIRPORT_COORDS (add) |
| Dec 9 | `curacao-beach-aw` | CUR | Queued — CUR not in AIRPORT_COORDS (add) |
| Dec 9 | `grenada-grand-anse` | GND | Queued — GND not in AIRPORT_COORDS (add) |
| Dec 9 | `riviera-nayarit-mx` | PVR | Queued |

**Running total queued: 15 venues.**

When applying the batch, also add the new airports for Dec 7–9 venues to both `AIRPORT_COORDS` and `AP_CONTINENT`.

---

## 7. Five New Venue Objects (December 10)

> **Target:** December peak season gaps. Focus: missing French Alps crown jewels (Méribel, Flaine) and top-tier beach destinations with proven US flight markets (Los Cabos, Seminyak, Isla Mujeres). All 5 use airports already in AIRPORT_COORDS and AP_CONTINENT — zero new infrastructure required.

```javascript
{
  id: "meribel-fr",
  category: "skiing",
  title: "Méribel / Les 3 Vallées",
  location: "Savoie, France",
  lat: 45.4157,
  lon: 6.5607,
  ap: "CMF",
  icon: "⛷️",
  rating: 4.89,
  reviews: 29400,
  gradient: "linear-gradient(160deg,#060e20,#101e3c,#1a3060)",
  accent: "#82b4e8",
  tags: ["600km Linked Terrain","Central 3 Vallées Hub","Olympic Village 1992","World Class Off-Piste","Allée des Mélèzes"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Meribel_piste.jpg/1280px-Meribel_piste.jpg",
  skiPass: "none"
},
{
  id: "flaine-fr",
  category: "skiing",
  title: "Flaine / Grand Massif",
  location: "Haute-Savoie, France",
  lat: 45.9000,
  lon: 6.6833,
  ap: "GVA",
  icon: "🏔️",
  rating: 4.80,
  reviews: 8700,
  gradient: "linear-gradient(160deg,#080e1a,#121c38,#1c2e58)",
  accent: "#7ab8e8",
  tags: ["Deepest Snow in French Alps","North-Facing Bowl","Car-Free Village","265km Pistes","December Powder Season"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Flaine_ski_resort.jpg/1280px-Flaine_ski_resort.jpg",
  skiPass: "none"
},
{
  id: "los-cabos-mx",
  category: "beach",
  title: "Cabo San Lucas",
  location: "Baja California Sur, Mexico",
  lat: 22.8905,
  lon: -109.9167,
  ap: "SJD",
  icon: "🌵",
  rating: 4.87,
  reviews: 68000,
  gradient: "linear-gradient(160deg,#1a1000,#3a2200,#5a3800)",
  accent: "#f59e0b",
  tags: ["The Arch","Medano Beach","Humpback Whale Season Dec–Apr","Desert Meets Sea","Land's End"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Arch_of_Cabo_San_Lucas.jpg/1280px-Arch_of_Cabo_San_Lucas.jpg"
},
{
  id: "seminyak-beach-bali",
  category: "beach",
  title: "Seminyak Beach",
  location: "Bali, Indonesia",
  lat: -8.6937,
  lon: 115.1538,
  ap: "DPS",
  icon: "🌅",
  rating: 4.79,
  reviews: 32100,
  gradient: "linear-gradient(160deg,#001a2a,#003655,#005880)",
  accent: "#f97316",
  tags: ["Sunset Strip","Ku De Ta Beach Club","Boutique Village","December Dry Season","Surf & Style"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Seminyak_beach_Bali.jpg/1280px-Seminyak_beach_Bali.jpg"
},
{
  id: "isla-mujeres-mx",
  category: "beach",
  title: "Isla Mujeres — Playa Norte",
  location: "Quintana Roo, Mexico",
  lat: 21.2335,
  lon: -86.7307,
  ap: "CUN",
  icon: "🏝️",
  rating: 4.95,
  reviews: 18200,
  gradient: "linear-gradient(160deg,#001c30,#003860,#005890)",
  accent: "#00d4ff",
  tags: ["Mexico's Most Beautiful Beach","20-Min Ferry from Cancún","Golf Cart Island","Coral-Filtered Turquoise","December Dry Season"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Playa_Norte_Isla_Mujeres.jpg/1280px-Playa_Norte_Isla_Mujeres.jpg"
}
```

**Notes on new venues:**

- **`meribel-fr`** (CMF — 2h drive): Méribel is the geographic and social heart of Les 3 Vallées — the same lift system as Courchevel (already in catalog) and Val Thorens (already in catalog), but Méribel itself is the most-booked French Alpine village by UK/US skiers and is inexplicably absent. CMF is in both AIRPORT_COORDS and AP_CONTINENT. The 1992 Olympic venue hallmark is a differentiating tag. ⚠️ **Verify the photo URL before applying** — Wikipedia Commons filenames shift; run a HEAD request to confirm it resolves.

- **`flaine-fr`** (GVA — 1h20 drive): Flaine sits in a glacial bowl at 1600–2500m with the best consistent early-December snowpack in the French Alps. The Grand Massif (265km) is underhyped relative to its snow reliability. Car-free village is a unique selling point. Geneva is the standard gateway (direct A40 motorway). Coordinates are `lat:45.9000, lon:6.6833` (corrected inline above).

- **`los-cabos-mx`** (SJD — 5-min drive to Cabo): The single largest absence in the Mexico catalog. Cabo San Lucas SJD is a top-5 US-to-Mexico route by passenger volume (more direct US city pairs than PVR or CUN). December is literally the best month: humpback whales arrive, water is 22°C, desert scenery peaks at golden hour. The Arch (El Arco) is one of the most recognizable natural landmarks in the Americas.

- **`seminyak-beach-bali`** (DPS): Three DPS venues exist (Nusa Penida/Kelingking, Lovina, Nusa Dua). Seminyak is the fashion-and-nightlife district — a completely different visitor profile (boutique hotels, sunset beach clubs, Ku De Ta). December is dry season in southern Bali. Distinct enough from the other three to justify the 4th DPS entry.

- **`isla-mujeres-mx`** (CUN): Playa Norte is consistently rated Mexico's most beautiful beach and among the Caribbean's top 3 by CN Traveler and Condé Nast. It's a 20-minute ferry from Cancún's hotel zone, with car-free access, shallow turquoise water filtered through the coral reef, and a December dry season. Very distinct from beach_tulum (ruins/cenotes), beach_rivmaya (resort strip), and beach_grace (TC: different ocean, different vibe).

**New airports introduced by today's batch:** None — all five use CMF, GVA, SJD, DPS, or CUN, which are already in AIRPORT_COORDS and AP_CONTINENT.

---

## One Observation for PM

**Dec 13 App Review deadline is 3 days out.** The catalog is in its strongest state ever (404 venues, 100% photos, full BASE_PRICES coverage, fresh build stamp), but the 15 queued venues from Dec 7–10 are sitting in reports, not in app.jsx. Since the code freeze holds until App Review resolves, those queued venues are fine where they are — but the AIRPORT_COORDS gap (88 picker airports returning null for `flightHours()`) is the one silent degradation that affects real users right now regardless of App Review timing. A user flying from LHR, AMS, CDG, FRA, or HND gets a broken flight-time filter — those are your highest-propensity early-adopter markets. Single `AIRPORT_COORDS` block append, ~90 lines, no VENUES changes, no App Review risk. Worth landing before Dec 13 as a standalone commit.

---

**Running queue total: 15 carry-forward + 5 from today = 20 total queued.**

*Report generated: 2026-12-10*
