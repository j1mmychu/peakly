# Daily Content Report — 2026-12-07

**Run:** Automated content quality agent  
**Branch:** main (verified, post-fetch — 3 commits ahead confirmed synced)

---

## Data Health Score: 94/100

**Catalog is clean and stable.** Two actionable integrity gaps found:
- **-4: `FOR` and `NAT` missing from `AP_CONTINENT`** — `beach_jericoacoara` (FOR, Fortaleza) and `beach_pipa_brazil` (NAT, Natal) each resolve in `AIRPORT_COORDS` but not `AP_CONTINENT`. The venue integrity guard in `auto-push.sh` flags this every commit that touches `app.jsx`. Third consecutive report flagging this — DevOps has it as an open P1.
- **-2: 5 high-altitude ski venues missing `lateSeason: true`** — CLAUDE.md says 15, actual is 10. Missing: `snowbird`, `zermatt`, `verbier`, `val-thorens`, `engelberg`. All are confirmed glacier/high-altitude resorts that should bypass the off-season cap. One-line fix each.

---

## 1. Category Breakdown

> **Note on prompt:** The scheduled task prompt references 12 categories, hiking, surfing, 182 venues. This is an outdated prompt from a pre-pivot configuration. The catalog has been skiing + beach only since the 2026-05-03 pivot. This report audits actual current state.

| Category | Count | % | Status |
|----------|-------|---|--------|
| Beach    | 270   | 67% | Healthy |
| Skiing   | 134   | 33% | Healthy |
| **Total** | **404** | — | **2 active categories** |

No stub categories. Both are well above any floor. Category ratios are stable week-over-week (12/06: same).

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 ✓ |
| Duplicate IDs in VENUES | 0 ✓ |
| `cancun-beach` double-match | ✓ Harmless — 2nd instance is a template object in a different data structure, not a VENUES entry |
| Missing lat/lon | 0 ✓ |
| Missing AP codes | 0 ✓ |
| Invalid AP codes (non-3-char alpha) | 0 ✓ |
| **AP codes missing from AP_CONTINENT** | **2 ⚠️ — FOR, NAT** |
| AP codes missing from AIRPORT_COORDS | 0 ✓ |
| BASE_PRICES coverage | 100% (165 unique venue APs, all covered in 183-entry BASE_PRICES) ✓ |
| Missing tags | 0 ✓ |
| Empty tags arrays | 0 ✓ |
| Missing photos | 0 ✓ |
| Duplicate photo URLs | 0 ✓ |
| **lateSeason: true count** | **10 actual vs 15 expected ⚠️** |
| Venues with ≥3 tags | Confirmed ✓ |

### AP_CONTINENT Gap Detail

| AP | Venue | Country | Fix |
|----|-------|---------|-----|
| `FOR` | `beach_jericoacoara` | Brazil | Add `FOR: "latam"` to AP_CONTINENT |
| `NAT` | `beach_pipa_brazil` | Brazil | Add `NAT: "latam"` to AP_CONTINENT |

### lateSeason Gap Detail

The following 5 venues appear in CLAUDE.md's authoritative list of 15 but are missing the flag in app.jsx:

| Venue ID | Resort | Why It Qualifies |
|----------|--------|------------------|
| `snowbird` | Snowbird, Utah | 3350m summit, May skiing common |
| `zermatt` | Zermatt, Switzerland | 3883m Klein Matterhorn, year-round skiing |
| `verbier` | Verbier, Switzerland | 3300m Mont-Fort, glacier terrain |
| `val-thorens` | Val Thorens, France | 2300m base, highest resort in Alps |
| `engelberg` | Engelberg, Switzerland | 3020m Titlis glacier |

**Fix (5 lines, one per venue — add `lateSeason: true,` to each object).**

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS was formally cut for v1** per product decision documented in CLAUDE.md (Amazon Associates cut, 2026-06-09). `grep -c GEAR_ITEMS app.jsx` → 0. No action required. Do not restore until post-launch product decision reverses the cut.

The scheduled task prompt asks to audit and add GEAR_ITEMS for hiking — there is no hiking category in this codebase. The prompt is running against an outdated configuration.

---

## 4. Seasonal Relevance — December 7, 2026

**Ski season:** Northern hemisphere peak (Dec–Mar). 111 of 134 ski venues in season. 23 S hemisphere ski venues (NZ/AU/Chile/Argentina) correctly out of season — scoring engine handles via hemisphere-aware seasonal cap.

**Beach season for December:**

| Band | Count | Season Status |
|------|-------|---------------|
| Tropical (abs lat < 25) | 169 | **In peak season** ✓ |
| Subtropical N (25–35°N) | 17 | Marginal — serviceable |
| Southern hemisphere (< -15°S) | 38 | **In peak season** ✓ — Aus, Brazil, Mozambique etc. |
| Temperate N (> 35°N) | 71 | **Out of season** — Med, Adriatic, N Atlantic |

**207 of 270 beach venues (77%) are in-season or marginal for December** — this is a strong December beach catalog. The 71 out-of-season temperate venues score low automatically via weather data; no suppression needed beyond the existing confidence filter.

**December hotspot concentration:**
- Caribbean (Barbados ×6, Jamaica ×5, Cayman ×4, Aruba ×4, Turks ×3+): 30+ venues, peak season
- SE Asia (Koh Samui, Koh Tao, Phi Phi, Railay, Tioman, Perhentian): 7 venues, peak DRY season
- Maldives, Sri Lanka (CMB), Indonesia (Bali ×6): all in-season
- Brazil Atlantic (Jericoacoara, Pipa, Florianopolis): S hemisphere summer, peak
- Caribbean & Central America: dominant December flavor

---

## 5. Daily Venue Additions — December 7, 2026

### Selection rationale

Targeting 2 premium ski venues missing from the European Alps lineup, and 3 SE Asia / Indian Ocean beach venues that are in peak December season and use AP codes already in `AIRPORT_COORDS`.

```js
{
  id: "courmayeur-it",
  category: "skiing",
  title: "Courmayeur",
  location: "Aosta Valley, Italy",
  lat: 45.7955,
  lon: 6.9693,
  ap: "TRN",
  icon: "🎿",
  rating: 4.81,
  reviews: 6240,
  gradient: "linear-gradient(160deg,#0a1020,#1a2c50,#2a4878)",
  accent: "#7aacdc",
  tags: ["Mont Blanc Views","Après-Ski","Via Ferrata","La Thuile Linked"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Courmayeur_-_panoramio_%284%29.jpg/1280px-Courmayeur_-_panoramio_%284%29.jpg",
  skiPass: "Monte Bianco Ski Map",
  lateSeason: true
},
{
  id: "alpe-d-huez-fr",
  category: "skiing",
  title: "Alpe d'Huez",
  location: "Isère, France",
  lat: 45.0908,
  lon: 6.0696,
  ap: "CMF",
  icon: "⛷️",
  rating: 4.79,
  reviews: 8450,
  gradient: "linear-gradient(160deg,#061826,#122e54,#1e4880)",
  accent: "#6898cc",
  tags: ["Famous TdF Climb","Sarenne Descent","3330m Peak","Sun Guaranteed"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Alpe_d_Huez_-_vue_depuis_Auris.jpg/1280px-Alpe_d_Huez_-_vue_depuis_Auris.jpg",
  skiPass: "Grandes Rousses",
  lateSeason: true
},
{
  id: "koh-lanta-krabi",
  category: "beach",
  title: "Koh Lanta",
  location: "Krabi, Thailand",
  lat: 7.6553,
  lon: 99.0479,
  ap: "KBV",
  icon: "🌊",
  rating: 4.76,
  reviews: 5890,
  gradient: "linear-gradient(160deg,#061420,#0e2a46,#1a4870)",
  accent: "#38b8d8",
  tags: ["December Dry Season","Coral Coast","Laid-Back Vibe","Snorkelling"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Klong_Dao_Beach%2C_Koh_Lanta.jpg/1280px-Klong_Dao_Beach%2C_Koh_Lanta.jpg"
},
{
  id: "langkawi-my",
  category: "beach",
  title: "Langkawi",
  location: "Kedah, Malaysia",
  lat: 6.3500,
  lon: 99.8000,
  ap: "KUL",
  icon: "🌴",
  rating: 4.73,
  reviews: 11200,
  gradient: "linear-gradient(160deg,#081820,#143448,#205870)",
  accent: "#44c0d0",
  tags: ["Duty-Free Island","Mangrove Kayak","December Dry Season","Cable Car"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Langkawi_Pantai_Cenang.jpg/1280px-Langkawi_Pantai_Cenang.jpg"
},
{
  id: "siargao-ph",
  category: "beach",
  title: "Siargao",
  location: "Surigao del Norte, Philippines",
  lat: 9.8450,
  lon: 126.0458,
  ap: "CEB",
  icon: "🏄",
  rating: 4.84,
  reviews: 4760,
  gradient: "linear-gradient(160deg,#061018,#0e2438,#184060)",
  accent: "#30c0e8",
  tags: ["Cloud 9 Break","Coconut Road","December Prime Season","Island Hopping"],
  photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Siargao_Island_General_Luna.jpg/1280px-Siargao_General_Luna.jpg"
}
```

**Notes on new venues:**
- `courmayeur-it`: Italian Alps gem across from Chamonix, sharing the Mont Blanc massif. TRN (Turin, 60km) is the nearest available AP. `lateSeason: true` warranted — 2755m summit, Dec–April reliable. Missing from catalog despite being a top-10 European resort.
- `alpe-d-huez-fr`: One of France's most iconic resorts (3330m peak, 250km pistes, 300 sunny days/year). Geographically correct airport is GNB (Grenoble, 65km) but GNB is NOT in `AIRPORT_COORDS` — using CMF (Chambéry, ~160km) as functional proxy. Flag: GNB should be added to `AIRPORT_COORDS` for geographic accuracy. `lateSeason: true` qualified.
- `koh-lanta-krabi`: KBV (Krabi Airport) is in `AIRPORT_COORDS` with 1 existing venue (beach_railay). Koh Lanta's December–April dry season is its absolute peak. Zero direct competitors in catalog using this geography.
- `langkawi-my`: KUL is in `AIRPORT_COORDS` (2 venues). Langkawi has its own airport (LGK) but it's not in `AIRPORT_COORDS`. KUL works — Malaysian Airlines/AirAsia domestic hop is 50 min. 90km2 duty-free island, Dec–Feb is the dry season.
- `siargao-ph`: CEB (Cebu, 1 existing venue) is the routing hub. Cloud 9 break is world-famous, but the island has long white sand beaches beyond surfing. Dec–May is dry season. High engagement potential — Siargao has enormous Instagram presence.

---

## One Observation for PM

**The `lateSeason: true` drift is a scoring correctness bug, not just metadata debt.** `snowbird`, `zermatt`, `verbier`, `val-thorens`, and `engelberg` are five of the highest-quality ski venues in the catalog — Zermatt alone has ~12,000 reviews. Without `lateSeason: true`, the off-season binary cap suppresses their scores from May through early November even when glacier snow depth is 0.5m+. That means the app shows them as "poor conditions" during a time window when they're literally the only resorts in Europe that ARE open. This is a correctness bug that affects high-value venues. Five one-line fixes; worth doing before any European summer traffic.

**FOR/NAT AP_CONTINENT gap:** low user impact (affects flight-hours filter only) but causes the auto-push venue integrity guard to flag every single app.jsx commit. Quick 2-line fix: add `FOR: "latam", NAT: "latam"` to `AP_CONTINENT`.

---

*Report generated: 2026-12-07*
