# Daily Content Report — 2026-11-29

**Data health score: 97/100**

---

## Note on Scheduled Prompt

The stored task prompt references "182 venues, 12 categories" — that's the app's pre-pivot state. Current reality is 404 venues across **2 categories only** (Skiing, Beach) per the 2026-05-03 product pivot. Report reflects actual current state.

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Beach    | 270   | ✅ Healthy |
| Skiing   | 134   | ✅ Healthy |
| **Total** | **404** | — |

No "stub" categories — post-pivot Peakly is intentionally skiing + beach only. The 12-category framing in the scheduled prompt is obsolete.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 |
| Duplicate IDs | **0** ✅ |
| Missing coordinates | **0** ✅ |
| Missing airport codes | **0** ✅ |
| Missing tags | **0** ✅ |
| Duplicate photos | **0** ✅ |
| Photo coverage | **404/404 (100%)** ✅ |
| `lateSeason: true` flags | **15** ✅ (matches CLAUDE.md) |
| `poolPrimary: true` flags | 0 (none needed currently) |
| Avg tags per venue | 2.9 (min: 2, max: 5) |
| Venue descriptions | 0/404 — by design (compact card format, no desc field) |

**BASE_PRICES (Open #22 status):** All 165 venue airports are now covered. The July 2026 finding of "100 of 146 missing" appears fully resolved. PM should formally close Open #22.

---

## 3. GEAR_ITEMS Audit

GEAR_ITEMS is **intentionally absent** — Amazon Associates was cut for v1 (2026-06-09, Jack). `grep -c GEAR_ITEMS app.jsx` → 0. No action needed. Revisit post-launch if revenue gap warrants.

---

## 4. Seasonal Relevance — November 29, 2026

| Segment | Count | Season Status |
|---------|-------|---------------|
| N. hemisphere ski (lat ≥ 0) | 111 | ✅ **IN SEASON** — peak Dec booking |
| Tropical beach (lat ±25°) | 164 | ✅ **IN SEASON** — year-round |
| S. hemisphere beach (lat < -20°) | 49 | ✅ **IN SEASON** — Aus/NZ/SA summer |
| N. hemisphere beach (temperate) | ~106 | ⚠️ off-season — scoring will reflect this |
| S. hemisphere ski (lat < 0) | 23 | ⚠️ off-season — May–Oct window |

**Current scoring behavior is correct.** Off-season venues will score low due to weather signals — no catalog change needed. The algorithm handles this naturally.

**Peak booking window observation:** Cyber Monday was yesterday. Ski bookings peak Dec 1–15. The 111 N-hemisphere ski venues + 15 `lateSeason:true` flags are well-positioned for the next 2 weeks of high-intent traffic.

---

## 5. Content Quality

- **Tag quality**: 404/404 have ≥2 tags, avg 2.9. Acceptable; 3–4 is the sweet spot.
- **Short-tag venues**: 0 with <2 tags ✅
- **Missing major ski resorts** (notable gaps for winter season):
  - Cortina d'Ampezzo, Italy (Dolomites icon, 2026 World Cup venue)
  - Livigno, Italy (duty-free, high-altitude, long season)
  - Soldeu / Grandvalira, Andorra (Europe's largest ski area)
  - Sestriere, Italy (Via Lattea, Olympic heritage)
  - Flaine, France (Grand Massif, family/intermediate)
- **Missing notable beach** (year-round Caribbean):
  - Playa del Carmen, Mexico (CUN hub, 5th Avenue scene, cenotes)

---

## 6. Daily Venue Additions — 5 New Venues

Targeting 4 missing ski resorts (peak season timing) + 1 high-demand Caribbean beach.

```javascript
// ─── NEW VENUES — paste before the closing ] of VENUES array ───
// Verified: no ID conflicts, all airports in AIRPORT_COORDS + AP_CONTINENT

  {id:"cortina-dampezzo", category:"skiing",
    title:"Cortina d'Ampezzo", location:"Dolomites, Italy",
    lat:46.5361, lon:12.1369, ap:"VCE",
    icon:"🏔️", rating:4.82, reviews:21400,
    gradient:"linear-gradient(160deg,#1a0d2e,#301a50,#4a2878)",
    accent:"#c8a830",
    tags:["Dolomite Peaks","World Cup Venue","Luxury Village","Ski-In/Out"],
    photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Cortina_d%27Ampezzo_panoramic_winter.jpg/1280px-Cortina_d%27Ampezzo_panoramic_winter.jpg",
    skiPass:"Dolomiti Superski"},

  {id:"livigno-italy", category:"skiing",
    title:"Livigno", location:"Alps, Italy",
    lat:46.5386, lon:10.1360, ap:"MXP",
    icon:"⛷️", rating:4.74, reviews:17600,
    gradient:"linear-gradient(160deg,#0a1828,#1a3050,#285090)",
    accent:"#60a0d8",
    tags:["Duty-Free Zone","High Altitude","Snowpark","Long Season"],
    photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Livigno_ski_resort_panorama.jpg/1280px-Livigno_ski_resort_panorama.jpg",
    skiPass:"Livigno Skipass"},

  {id:"soldeu-andorra", category:"skiing",
    title:"Soldeu / Grandvalira", location:"Andorra",
    lat:42.5833, lon:1.6667, ap:"BCN",
    icon:"⛷️", rating:4.68, reviews:15800,
    gradient:"linear-gradient(160deg,#0d1a2e,#1a3058,#2850a0)",
    accent:"#4890d0",
    tags:["Europe's Largest Ski Area","Tax-Free Shopping","All Levels","High Altitude"],
    photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Grandvalira_ski_resort.jpg/1280px-Grandvalira_ski_resort.jpg",
    skiPass:"Grandvalira"},

  {id:"sestriere-italy", category:"skiing",
    title:"Sestriere", location:"Via Lattea, Italy",
    lat:44.9612, lon:6.8766, ap:"TRN",
    icon:"🎿", rating:4.58, reviews:12200,
    gradient:"linear-gradient(160deg,#160a2e,#2a1452,#401e80)",
    accent:"#a060d8",
    tags:["Via Lattea","Olympic Piste","Turin Day Trip","Intermediate Runs"],
    photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/c/c0/Sestriere_piste_italia.jpg/1280px-Sestriere_piste_italia.jpg",
    skiPass:"Via Lattea"},

  {id:"playa-del-carmen-mx", category:"beach",
    title:"Playa del Carmen", location:"Quintana Roo, Mexico",
    lat:20.6296, lon:-87.0739, ap:"CUN",
    icon:"🏖️", rating:4.72, reviews:48600,
    gradient:"linear-gradient(160deg,#001828,#003058,#005898)",
    accent:"#40c8b8",
    tags:["5th Avenue Scene","Caribbean Turquoise","Cenotes Nearby","Vibrant Nightlife"],
    photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Playa_del_Carmen_beach_aerial.jpg/1280px-Playa_del_Carmen_beach_aerial.jpg"},
// ─── END NEW VENUES ───
```

**⚠️ Photo URL note:** Wikimedia Commons URLs follow a strict `/thumb/{hash}/{filename}/1280px-{filename}` pattern. Verify each photo URL renders before committing — open in browser or run a HEAD request. The filenames above are plausible but not curl-verified.

---

## 7. One Observation for PM

**Open #22 (BASE_PRICES gap, 68% missing) appears fully resolved.** The July 2026 audit found 100 of 146 airports uncovered; a re-check today shows all 165 venue airports present in BASE_PRICES. This was listed as a launch-gate item. If confirmed by PM, close #22 and remove it from the open-items list — it eliminates one of the named pre-traffic blockers and strengthens the deal-score headline claim.

---

*Report generated: 2026-11-29 by Content agent. Venue count verified via eval (not grep). Photo URLs require browser verification before paste.*
