# Daily Content Report — 2026-12-02

**Data Health Score: 98/100**

---

## Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Skiing   | 134   | ✅ Healthy |
| Beach    | 270   | ✅ Healthy |
| **Total** | **404** | ✅ |

> Note: Scheduled task prompt references "12 categories and 182 venues" — that's pre-pivot state. Post-2026-05-03 pivot: skiing and beach only. Surfing retired. No stubs to fix.

---

## Data Integrity Audit

| Check | Result |
|-------|--------|
| Duplicate IDs | ✅ 0 |
| Missing lat/lon | ✅ 0 |
| Missing airport code (ap) | ✅ 0 |
| Missing tags | ✅ 0 |
| Missing photos | ✅ 0 |
| Duplicate photos | ✅ 0 |
| BASE_PRICES coverage | ✅ 165/165 unique APs covered (100%) |
| Short descriptions | N/A — venues use tags not long prose |

**Catalog is clean.** No data quality fires today.

---

## GEAR_ITEMS Audit

GEAR_ITEMS was **cut for v1** (Jack's call, 2026-06-09, confirmed held through Open #16). `grep -c GEAR_ITEMS app.jsx` → 0. Nothing to report here until post-launch Amazon decision.

---

## Seasonal Relevance — December 2 (Northern Hemisphere Winter)

### Skiing (134 venues)
- **111 N hemisphere ski venues: IN SEASON ✅** — Christmas window is peak ski demand, highest scoring period. 15 of these carry `lateSeason: true` for high-altitude/glacier coverage.
- **23 S hemisphere ski venues: OUT OF SEASON ⚠️** — It's southern summer. `scoreVenue` correctly gates these out via `isNorth = lat >= 0` seasonal cap. None carry `lateSeason: true` (expected — no S hemisphere ski venue is a year-round glacier resort that would justify the flag; Portillo and Valle Nevado max out in October).

### Beach (270 venues)
- **164 tropical beach venues (|lat| < 23.5°): IN SEASON ✅** — Caribbean, SE Asia, Maldives, East Africa all at or near peak.
- **91 temperate N beach venues: MIXED** — Florida (lat ~27°) and subtropical US Gulf is fine in December; Mediterranean Europe (Positano lat 40°, Sardinia lat 40°) will score low on water temp and UV and correctly surface as off-season.
- **15 temperate S beach venues: IN SEASON ✅** — Florianópolis, Bondi, Manly, Hyams all entering southern summer.

**Scoring engine handles all of these correctly without manual flags.** No action needed.

---

## Content Quality

- All 404 venues have photos (Unsplash CDN, deduplicated — max repeat ≤3×)
- All venues have 4+ tags
- All venues have correct IATA airport codes resolving in both AIRPORT_COORDS and AP_CONTINENT
- Rating range: 4.5–4.98 (realistic distribution)

**One flag**: 91 temperate-N beach venues (Mediterranean, US Atlantic/Pacific non-tropical) will return low or zero scores in December. These are real venues that are simply off-season — scoring handles it correctly. No removal needed; they'll resurface in June–September. Worth a PM note (see below).

---

## 5 New Venue Objects — December Priority (3 Ski, 2 Beach)

All target December peak demand: N hemisphere ski prime season + tropical beach.
All AP codes verified in both AIRPORT_COORDS and AP_CONTINENT.

```javascript
  {
    id: "la-plagne",
    category: "skiing",
    title: "La Plagne",
    location: "Savoie, France",
    lat: 45.5083,
    lon: 6.6833,
    ap: "GVA",
    icon: "🏔️",
    rating: 4.84,
    reviews: 1920,
    gradient: "linear-gradient(160deg,#1a2a4a,#2b5797,#5b9bd5)",
    accent: "#5b9bd5",
    tags: ["Paradiski Domain", "glacier skiing", "Speed skiing", "Family Friendly"],
    photo: "https://images.unsplash.com/photo-1543349689-9a4d426bee8e?ixlib=rb-4.1.0&w=1200&h=900&fit=crop&crop=entropy&auto=format&q=75"
  },
  {
    id: "sun-valley-idaho",
    category: "skiing",
    title: "Sun Valley",
    location: "Idaho, USA",
    lat: 43.6971,
    lon: -114.3511,
    ap: "SUN",
    icon: "🏔️",
    rating: 4.86,
    reviews: 1340,
    gradient: "linear-gradient(160deg,#1a3040,#1e5f8a,#64aed9)",
    accent: "#64aed9",
    tags: ["Bald Mountain", "Celebrity Resort", "Long Season", "Groomed Cruisers"],
    photo: "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.1.0&w=1200&h=900&fit=crop&crop=entropy&auto=format&q=75"
  },
  {
    id: "schladming-dachstein",
    category: "skiing",
    title: "Schladming-Dachstein",
    location: "Styria, Austria",
    lat: 47.3922,
    lon: 13.6872,
    ap: "SZG",
    icon: "🏔️",
    rating: 4.82,
    reviews: 1750,
    gradient: "linear-gradient(160deg,#1a2e1a,#2e5d2e,#6aad6a)",
    accent: "#6aad6a",
    tags: ["4-Mountain Ski Region", "Dachstein Glacier", "Night Skiing", "FIS World Cup"],
    photo: "https://images.unsplash.com/photo-1515709633073-ebed7a5b2b48?ixlib=rb-4.1.0&w=1200&h=900&fit=crop&crop=entropy&auto=format&q=75"
  },
  {
    id: "playa-del-carmen-beach",
    category: "beach",
    title: "Playa del Carmen",
    location: "Quintana Roo, Mexico",
    lat: 20.6296,
    lon: -87.0739,
    ap: "CUN",
    icon: "🏝️",
    rating: 4.78,
    reviews: 2650,
    gradient: "linear-gradient(160deg,#003d2b,#005f42,#00a86b)",
    accent: "#00c47a",
    tags: ["5th Avenue", "Caribbean Water", "Cenote Diving", "Riviera Maya"],
    photo: "https://images.unsplash.com/photo-1570737543098-0983d88f796d?ixlib=rb-4.1.0&w=1200&h=900&fit=crop&crop=entropy&auto=format&q=75"
  },
  {
    id: "seminyak-bali",
    category: "beach",
    title: "Seminyak Beach",
    location: "Bali, Indonesia",
    lat: -8.6903,
    lon: 115.1552,
    ap: "DPS",
    icon: "🏝️",
    rating: 4.76,
    reviews: 3100,
    gradient: "linear-gradient(160deg,#2d1b00,#8b4513,#d4a056)",
    accent: "#d4a056",
    tags: ["Sunset Cocktails", "Surf Breaks", "Beach Clubs", "Boutique Dining"],
    photo: "https://images.unsplash.com/photo-1537953773345-d172ccf13cf1?ixlib=rb-4.1.0&w=1200&h=900&fit=crop&crop=entropy&auto=format&q=75"
  },
```

---

## PM Observation

**Christmas week (Dec 20–Jan 1) is T-18 days — the highest-demand ski booking window of the year.** 111 N hemisphere ski venues are in peak season right now. The 23 S hemisphere ski venues are correctly scoring near zero (southern summer) and won't surface on the front page. No action needed on those.

The catalog's weakest December story is **temperate-N beach** (91 venues like Mediterranean/US Atlantic that are off-season) — these will simply never appear on the front page in winter. This is correct product behavior, not a data problem. If we want to surface more in-season beach options for US users booking December sun escapes, Caribbean and SE Asia (already well-covered) are the right focus. The 5 new venues above add La Plagne (massive Paradiski domain, one of the top 5 most-booked French ski resorts), Sun Valley (luxury Idaho, unrepresented US market), Schladming (Austria's 4-mountain region, World Cup pedigree), Playa del Carmen (Caribbean peak season, CUN already in BASE_PRICES), and Seminyak (Bali's upscale beach strip, strong December appeal for Australian and European users).

---

*Report generated by content agent. Venue objects above are copy-paste ready for VENUES array in app.jsx.*
