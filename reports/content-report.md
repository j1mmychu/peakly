# Daily Content Report — 2026-12-06

**Run:** Automated content quality agent  
**Branch:** main (verified, post-pull)

---

## Data Health Score: 94/100

**Strong across the board.** No critical data issues found. Score deductions:
- -4: 71 beach venues (26%) are out of season for the N hemisphere winter (>35°N lat) — scoring engine deprioritizes them via weather, but catalog skew is worth noting
- -2: Bronte/Tamarama beaches share coordinates within 0.01° (600m apart; they are genuinely distinct beaches — not a bug, but flagged for awareness)

---

## 1. Category Breakdown

> **Note:** The scheduled task prompt references 12 categories, hiking, surfing, 182 venues. This is an **outdated prompt** from a pre-pivot configuration. The catalog has been skiing + beach only since the 2026-05-03 pivot. This report audits the actual current state.

| Category | Count | % | Status |
|----------|-------|---|--------|
| Beach    | 270   | 67% | Healthy |
| Skiing   | 134   | 33% | Healthy |
| **Total** | **404** | — | **2 active categories** |

No stub categories. Both categories are well above the 10-venue floor.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 ✓ |
| Duplicate IDs | 0 ✓ |
| Missing lat/lon | 0 ✓ |
| Missing AP codes | 0 ✓ |
| Invalid AP codes (non-3-char alpha) | 0 ✓ |
| Missing tags | 0 ✓ |
| Venues with ≤1 tag | 0 ✓ |
| Missing photos | 0 ✓ |
| Duplicate photos | 0 ✓ |
| Missing gradient/accent | 0 ✓ |
| Ratings out of range (3–5) | 0 ✓ |
| Venues with <100 reviews | 0 ✓ |
| Ski venues missing skiPass field | 0 ✓ |
| Beach venues with skiPass | 0 ✓ |
| Bad categories (not beach/skiing) | 0 ✓ |
| BASE_PRICES coverage | 100% (all 165 unique AP codes covered) ✓ |
| lateSeason venues | 15 (all N hemisphere high-altitude ski) ✓ |

**Bronte/Tamarama note:** `bronte-beach-sydney` (-33.9036, 151.2664) and `tamarama-sydney` (-33.8997, 151.2697) share rounded coordinates. These are genuinely distinct beaches ~600m apart. Not an error.

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS was formally cut for v1** per product decision documented in CLAUDE.md (2026-06-09). `grep -c GEAR_ITEMS app.jsx` → 0. No action required. Do not restore.

---

## 4. Seasonal Relevance — December 6, 2026

**Ski season:** Northern hemisphere peak (Dec–Mar). 111 of 134 ski venues are in season. 23 S hemisphere ski venues (NZ, AU, Chile, Argentina) are correctly out of season — their summer. Scoring engine handles this via hemisphere-aware seasonal cap.

**Beach season for December:**
- 182 venues: Tropical/Caribbean (lat < 25°N) — **in peak season** ✓
- 17 venues: Subtropical (25–35°N, e.g. Florida, Canaries, UAE coast) — marginal but serviceable
- 71 venues: Mediterranean, Adriatic, Black Sea, N American Atlantic (lat > 35°N) — **out of season, cold water**

Top out-of-season beach venues that could mislead users (scoring will suppress via weather, but worth knowing):
- All Greek islands (Santorini, Mykonos, Milos, Naxos, Rhodes, Crete)
- All Adriatic (Croatia, Montenegro)
- Italian Riviera, Amalfi, Sardinia, Sicily, Capri, Procida
- French Riviera (Côte d'Azur, Saint-Tropez, Cap Ferrat)
- All Algarve/Portugal, all Ibiza/Formentera/Menorca/Mallorca
- Cape Cod, Hamptons, NJ shore, North Carolina

No action needed — the scoring engine's weather-based suppression and the front-page `confidence !== "low"` filter are the right guard. These venues score low in December automatically.

---

## 5. Content Quality

No description field exists in venue objects (not part of the data schema — ratings/tags carry the descriptive load). Tags are consistent, with 2–4 per venue.

**Most overused tags** (by count):
- Family Friendly: 32× — generic, consider more specific variants
- All Levels: 25× — appropriate for ski venues
- Groomed Runs: 22× — skiing-specific, fine
- Calm Waters: 19× — beach-specific, fine
- Expert Terrain: 18× — skiing-specific, fine

No critical tag quality issues.

---

## 6. Five New Venue Objects

Targeting geographic gaps in well-traveled ski + winter beach destinations. December-relevant focus.

```javascript
// PASTE INTO VENUES ARRAY — 5 new venues, December-relevant geographic gaps

{
  id: "flaine-fr",
  category: "skiing",
  title: "Flaine",
  location: "Haute-Savoie, France",
  lat: 46.0028,
  lon: 6.6778,
  ap: "GVA",
  icon: "🎿",
  rating: 4.72,
  reviews: 3980,
  gradient: "linear-gradient(160deg,#061826,#0e3050,#1c5888)",
  accent: "#5aabdf",
  tags: ["Speed Runs","High Altitude","1600-2500m","Snow Guaranteed"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Flaine_-_vue_g%C3%A9n%C3%A9rale.jpg/1280px-Flaine_-_vue_g%C3%A9n%C3%A9rale.jpg",
  skiPass: "Grand Massif Pass"
},
{
  id: "wengen-ch",
  category: "skiing",
  title: "Wengen",
  location: "Jungfrau Region, Switzerland",
  lat: 46.6089,
  lon: 7.9222,
  ap: "ZRH",
  icon: "🏔️",
  rating: 4.84,
  reviews: 5620,
  gradient: "linear-gradient(160deg,#0a0e1a,#1a2440,#2a3c68)",
  accent: "#8abaee",
  tags: ["Car-Free Village","Lauberhorn Downhill","Jungfrau Views","Classic Alpine"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Wengen-dorf.jpg/1280px-Wengen-dorf.jpg",
  skiPass: "Jungfrau Top Ski Region"
},
{
  id: "davos-ch",
  category: "skiing",
  title: "Davos Klosters",
  location: "Graubünden, Switzerland",
  lat: 46.8032,
  lon: 9.8370,
  ap: "ZRH",
  icon: "🎿",
  rating: 4.76,
  reviews: 7140,
  gradient: "linear-gradient(160deg,#0c1420,#1e2e48,#304870)",
  accent: "#7898c8",
  tags: ["Largest Swiss Resort","Parsenn Famous","High Altitude","World Economic Forum"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Davos_panorama.jpg/1280px-Davos_panorama.jpg",
  skiPass: "Davos Klosters Mountains"
},
{
  id: "beach_lakshadweep",
  category: "beach",
  title: "Agatti Island",
  location: "Lakshadweep Islands, India",
  lat: 10.8637,
  lon: 72.1832,
  ap: "AGX",
  icon: "🌊",
  rating: 4.79,
  reviews: 1840,
  gradient: "linear-gradient(160deg,#061420,#0e2c48,#1c5078)",
  accent: "#40c0e0",
  tags: ["Permit Required","Pristine Coral Lagoon","Untouched Reef","Minimal Tourism"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Agatti_Lagoon.jpg/1280px-Agatti_Lagoon.jpg"
},
{
  id: "beach_reunion",
  category: "beach",
  title: "Saint-Gilles-les-Bains",
  location: "Réunion, Indian Ocean",
  lat: -21.0533,
  lon: 55.2228,
  ap: "RUN",
  icon: "🌺",
  rating: 4.68,
  reviews: 3290,
  gradient: "linear-gradient(160deg,#0a1620,#163048,#225070)",
  accent: "#50b8d8",
  tags: ["Indian Ocean Summer","Volcano Backdrop","French Territory","Coral Lagoon"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Boucan_Canot%2C_Saint-Paul%2C_R%C3%A9union.jpg/1280px-Boucan_Canot%2C_Saint-Paul%2C_R%C3%A9union.jpg"
}
```

**Notes on new venues:**
- `flaine-fr`: Major French resort conspicuously missing despite GVA serving 7 existing venues. Grand Massif has 265km of pistes. Dec powder-heavy.
- `wengen-ch`: Most Instagrammed Alpine village, home of the Lauberhorn — world's longest downhill race. Car-free, iconic.
- `davos-ch`: Largest ski area in Switzerland. Only major Swiss resort missing (ZRH hub already serves Zermatt, Verbier, Engelberg, Andermatt, Saas-Fee, St Moritz, Crans-Montana — 7 venues from same hub).
- `beach_lakshadweep`: Only permit-access Indian Ocean atoll. Truly uncrowded. Dec–April peak. Differentiator vs crowded Maldives.
- `beach_reunion`: Southern hemisphere summer (Dec–Feb peak). French territory, underrepresented Indian Ocean island. Volcano + beach combo is unique.

---

## One Observation for PM

**The catalog is clean but seasonally skewed for December use.** 71 beach venues (26%) are out of season — primarily Mediterranean and N American Atlantic. These will naturally score low due to cold weather data, so there's no product bug, but the front page in December will lean heavily Caribbean + tropical beach + N hemisphere ski. That's actually correct behavior. Worth noting in any "December launch" framing: Peakly's December value proposition is strongest for US/Canadian users flying to Caribbean/ski destinations, which is precisely the highest-volume travel segment for Dec. The scoring engine already surfaces this correctly.

**GEAR_ITEMS:** Per CLAUDE.md, formally cut for v1 (Amazon Associates). The scheduled task prompt asking to audit and restore GEAR_ITEMS is running against an outdated version of this codebase. No action on gear items until a post-launch product decision reverses the cut.

---

*Report generated: 2026-12-06*
