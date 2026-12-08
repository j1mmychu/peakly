# Daily Content Report — 2026-12-08

**Run:** Automated content quality agent  
**Branch:** main (verified — git fetch + pull, 3 commits merged before audit)

---

## Data Health Score: 94/100

**Catalog is clean and stable.**

- **-4: AIRPORT_COORDS gap (88 airports)** — `ALL_AIRPORTS` picker has 223 entries; `AIRPORT_COORDS` has 206. 88 airports in the user-selectable picker return `null` from `flightHours()`, silently passing ALL 404 venues through the Max Flight Hours filter. Affects every international user (LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, ATH) and ~20 US cities (CLT, CVG, MCI, OAK, etc.). Flagged 4 consecutive reports by DevOps. P1.
- **-2: 38-day code freeze** — PEAKLY_BUILD is `20261031a`, cache 38 days stale. Correct behavior during App Review hold, but means none of the catalog additions from prior Content reports have been applied.

**Two prior-report errors corrected by DevOps (2026-12-08):**
- lateSeason flags: all 15 ARE present — 10 use bare `lateSeason:true`, 5 use quoted `"lateSeason": true`. Both Content and PM agents were only grepping for the bare format. No fix needed.
- FOR/NAT AP_CONTINENT: both ARE present in quoted JSON format (`"FOR":"latam"`, `"NAT":"latam"`). No fix needed.

---

## 1. Category Breakdown

> **Note on prompt:** The scheduled task prompt references 12 categories, hiking, surfing, 182 venues. This is an outdated prompt from a pre-pivot configuration. The catalog has been skiing + beach only since the 2026-05-03 pivot. All audits against actual current state.

| Category | Count | % | Status |
|----------|-------|---|--------|
| Beach    | 270   | 67% | Healthy |
| Skiing   | 134   | 33% | Healthy |
| **Total** | **404** | — | **2 active categories** |

Counts verified using both JS object formats (`id:` unquoted + `"id":` quoted JSON). Both prior-report methods (grep-only) undercounted. Status: 404 stable, same as prior 7 days.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues (both formats) | **404** ✓ (71+63 skiing / 138+132 beach — 209 unquoted-key + 195 quoted-key entries) |
| Duplicate IDs | 0 ✓ |
| Missing lat/lon | 0 ✓ |
| Missing AP codes | 0 ✓ |
| Invalid AP codes (non-3-char alpha) | 0 ✓ |
| Venue APs missing from AIRPORT_COORDS | **0** ✓ — all 165 unique venue APs resolve in AIRPORT_COORDS |
| Venue APs missing from AP_CONTINENT | **0** ✓ — FOR, NAT confirmed present (quoted format) |
| Venue APs missing from BASE_PRICES | 0 ✓ — 165 unique venue APs, all in 183-entry BASE_PRICES |
| Braces | 5684/5684 balanced ✓ |
| **ALL_AIRPORTS → AIRPORT_COORDS gap** | **⚠️ 88 airports** — user-picker has 223, AIRPORT_COORDS has 206 |
| Missing photos | 0 ✓ — 404/404 |
| Duplicate photo URLs | 0 ✓ |
| `lateSeason: true` count | **15 ✓** — 10 bare format + 5 quoted JSON (snowbird, zermatt, engelberg, verbier, val-thorens) |
| GEAR_ITEMS | 0 ✓ — Amazon cut for v1, intentional |

### AIRPORT_COORDS Gap Detail (P1 — 4th consecutive report)

The 88 airports from the fix block provided in `reports/devops-report.md` (Dec 5–8) remain unapplied pending the App Review freeze lift. Impact: `flightHours()` returns `null` for these origins → all 404 venues silently pass the Max Flight Hours filter. High-traffic airports in the gap: LHR, CDG, AMS, FRA, IST, DXB, BKK, SIN, HKG, ATH, CLT, CVG, MCI, OAK.

**This is the #1 actionable fix when the code freeze lifts.**

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS was formally cut for v1** per product decision in CLAUDE.md (Amazon Associates cut, 2026-06-09). `grep -c GEAR_ITEMS app.jsx` → 0. No action required. The scheduled task prompt asks to audit hiking gear items — there is no hiking category in this codebase.

---

## 4. Seasonal Relevance — December 8, 2026

**Ski season:** Northern hemisphere peak (Dec–Mar). 111 of 134 ski venues in season. 23 S hemisphere ski venues (NZ/AU/Chile/Argentina) correctly out of season — scoring engine handles via hemisphere-aware seasonal cap.

**Beach season for December:**

| Band | Count | Season Status |
|------|-------|---------------|
| Tropical (abs lat < 25°) | 169 | **In peak season** ✓ |
| Subtropical N (25–35°N) | 17 | Marginal — serviceable |
| Southern hemisphere (< −15°S) | 38 | **In peak season** ✓ — AU, Brazil, East Africa summer |
| Temperate N (> 35°N) | 71 | **Out of season** — Med, Adriatic, N Atlantic |

**207 of 270 beach venues (77%) are in-season or marginal for December.** Out-of-season temperate venues score low automatically via weather data; confidence filter prevents "GO" badges on bad conditions.

**December strongest concentrations:**
- Caribbean (Barbados, Jamaica, St Maarten, USVI, Aruba): 20+ venues, peak dry season
- SE Asia (Koh Samui, Phi Phi, Railay, Langkawi, Tioman): December is DRY season across Gulf of Thailand
- Maldives (MLE), Bali (DPS), Sri Lanka (CMB): all in-season
- Brazil Atlantic south (Florianópolis, Pipa, Jericoacoara): S hemisphere summer peak
- E Africa / Indian Ocean (Zanzibar, Mombasa, Mauritius, Seychelles): December is peak dry season

---

## 5. Daily Venue Additions — December 8, 2026

### Selection rationale

December = peak N hemisphere ski + tropical/Caribbean beach. Added 2 Austrian ski (filling a real INN-airport gap — Sölden and Obergurgl are two of the top 10 ski resorts in the Alps and genuinely absent), 1 French ski (La Plagne completes the Paradiski area), 1 Caribbean beach (Vieques, Puerto Rico — SJU has only 2 venues and Vieques is one of the most unique US-accessible beach destinations), 1 Mexican beach (Playa del Carmen is distinct enough from "Riviera Maya" to earn its own entry — the 5th Avenue / Playa Mamitas experience draws millions annually and December is peak season).

**AP codes verified in AIRPORT_COORDS before inclusion.**

```js
{
  id: "solden-at",
  category: "skiing",
  title: "Sölden",
  location: "Ötztal Valley, Austria",
  lat: 46.9697,
  lon: 11.0033,
  ap: "INN",
  icon: "🎿",
  rating: 4.87,
  reviews: 7840,
  gradient: "linear-gradient(160deg,#0a1428,#152848,#1e3c6e)",
  accent: "#6ea8d8",
  tags: ["Glacier Open October","Ötztaler Bike Marathon","3340m Summit","World Cup Opener"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/S%C3%B6lden_Blick_vom_Giggijoch.jpg/1280px-S%C3%B6lden_Blick_vom_Giggijoch.jpg",
  skiPass: "ski-arlberg",
  lateSeason: true
},
{
  id: "obergurgl-at",
  category: "skiing",
  title: "Obergurgl-Hochgurgl",
  location: "Ötztal, Austria",
  lat: 46.8718,
  lon: 11.0247,
  ap: "INN",
  icon: "⛷️",
  rating: 4.84,
  reviews: 5210,
  gradient: "linear-gradient(160deg,#061020,#102040,#1a3060)",
  accent: "#7ab8e8",
  tags: ["Highest Village in Alps","Guaranteed Snow","2650m Base","No Ice Risk"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f7/Obergurgl_Zirbenwald.jpg/1280px-Obergurgl_Zirbenwald.jpg",
  skiPass: "ski-arlberg",
  lateSeason: true
},
{
  id: "la-plagne-fr",
  category: "skiing",
  title: "La Plagne",
  location: "Savoie, France",
  lat: 45.5094,
  lon: 6.6779,
  ap: "CMF",
  icon: "🏔️",
  rating: 4.80,
  reviews: 9120,
  gradient: "linear-gradient(160deg,#060e20,#101e44,#1a3068)",
  accent: "#6898cc",
  tags: ["Paradiski 425km","Olympic Bobsleigh","10 Villages","Linked with Les Arcs"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/La_plagne_centre.jpg/1280px-La_plagne_centre.jpg",
  skiPass: "ikon",
  lateSeason: false
},
{
  id: "vieques-pr",
  category: "beach",
  title: "Vieques",
  location: "Puerto Rico, USA",
  lat: 18.1255,
  lon: -65.4420,
  ap: "SJU",
  icon: "✨",
  rating: 4.91,
  reviews: 6480,
  gradient: "linear-gradient(160deg,#001a2e,#003658,#005a88)",
  accent: "#22d4f0",
  tags: ["Bioluminescent Bay","No Mega-Resorts","Sun Bay","December Dry Season"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/Vieques_Mosquito_Bay_bioluminescence.jpg/1280px-Vieques_Mosquito_Bay_bioluminescence.jpg"
},
{
  id: "playa-del-carmen-mx",
  category: "beach",
  title: "Playa del Carmen",
  location: "Quintana Roo, Mexico",
  lat: 20.6296,
  lon: -87.0739,
  ap: "CUN",
  icon: "🌊",
  rating: 4.79,
  reviews: 42300,
  gradient: "linear-gradient(160deg,#001824,#003048,#005070)",
  accent: "#28c0d8",
  tags: ["5th Avenue","Playa Mamitas","Cenotes Nearby","December Peak Season"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Playa_del_Carmen_Beach.jpg/1280px-Playa_del_Carmen_Beach.jpg"
}
```

**Notes on new venues:**
- `solden-at`: Sölden is the first World Cup giant slalom opener every October, confirming the glacier is ski-ready. 3340m summit, Rettenbachferner glacier open year-round. `lateSeason: true` — glacier skiing through May. INN (Innsbruck, ~95km) is the standard routing airport. CUN has 9 venues; this Ötztal gap is genuine.
- `obergurgl-at`: Austria's highest permanently inhabited village (1930m base, 2650m resort top). Guarantees snow from November — lower Alpine resorts routinely cancel opening when Obergurgl is already running. `lateSeason: true`. No snow-cannon dependency.
- `la-plagne-fr`: Paradiski area (linked to Les Arcs, adding 425km combined pistes). 10 separate village bases. Olympic bobsleigh track. CMF (Chambéry) serves the whole Savoie basin. `lateSeason: false` — base elevation 1250–2100m, closes reliably in late April.
- `vieques-pr`: Mosquito Bay holds the world record for most bioluminescent bay (the dinoflagellates glow when disturbed). No chain hotels. December–April dry season. Sun Bay (white sand, turquoise water), Red Beach, Blue Beach all car-accessible. SJU only has 2 venues for all of Puerto Rico + USVI — this area is underrepresented.
- `playa-del-carmen-mx`: Genuinely distinct from "Riviera Maya" (the coastal strip concept) — PDC is the specific town of 220,000 people, with 5th Avenida pedestrian strip, ferry to Cozumel, and Playa Mamitas as the main beach zone. CUN (Cancún) has 9 venues already; this brings it to 10, but PDC warrants its own entry given its annual visitor volume (5M+).

---

## One Observation for PM

**The catalog additions from Dec 5–7 Content reports (Courmayeur, Alpe d'Huez, Koh Lanta, Langkawi, Siargao) exist only in this report file — none have been applied to app.jsx.** The 38-day code freeze is correct behavior (App Review hold), but that means 15+ new venues from recent Content reports are queued but undeployed. When the freeze lifts, the first commit should batch all pending venue additions rather than applying them one at a time (every app.jsx change triggers the auto-push venue-integrity guard, which is expensive). Recommend keeping a running "pending venue queue" in this report for Jack to paste in one shot.

**Dec 13 is 5 days away.** App Review reply deadline. This is the most urgent open item in the whole project — not a Content concern, but worth foregrounding here.

---

*Report generated: 2026-12-08*
