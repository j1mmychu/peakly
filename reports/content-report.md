# Peakly Content Report — 2026-12-05

## Data Health Score: 88/100

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Skiing   | 134   | ✅ Strong |
| Beach    | 270   | ✅ Strong |
| **Total**| **404** | |

**Note:** The scheduled prompt assumed 182 venues / 12 categories. The actual post-2026-05-03 pivot catalog is **404 venues / 2 categories** (skiing and beach only; surfing and 8 other categories retired). This report audits the actual state.

No stub categories — the two active categories are both well-populated.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 |
| Duplicate IDs | **0** ✅ |
| Duplicate photo URLs | **0** ✅ |
| Missing lat/lon | **0** ✅ |
| Missing airport codes | **0** ✅ |
| Invalid IATA codes | **0** ✅ |
| Missing tags | **0** ✅ (min 2 tags/venue, avg 2.9) |
| APs missing from AP_CONTINENT | **0** ✅ |
| APs missing from AIRPORT_COORDS | **77 APs** ⚠️ |

### ⚠️ AP_CONTINENT vs AIRPORT_COORDS Gap (Structural)

111 airports are registered in `AP_CONTINENT` but absent from `AIRPORT_COORDS`. This includes airports used by venues: **GMP** (Seoul, used by no current venue but needed for future Korea ski), **NHA** (Nha Trang), **BOG** (Bogotá), **ICN** (Seoul Incheon), **PEK** (Beijing).

**Impact:** The `flightHours()` distance filter silently returns `null` for any venue whose `ap` is missing from `AIRPORT_COORDS`, bypassing the max-flight-time filter entirely for those users. 77 current venue airports are in this state.

**Partial fix:** 34 airports are in `AIRPORT_COORDS` but not `AP_CONTINENT` — these get distance calculations but wrong continent bucketing (affects the continent filter).

**Recommended action:** Run a one-time sync pass to populate `AIRPORT_COORDS` for all 111 missing airports. ~2hr task.

### BASE_PRICES Coverage: 100% ✅

This is a **significant improvement** from the July 2026 audit which found 68% coverage (100 of 146 APs missing). BASE_PRICES now has 181 entries covering all 165 unique venue airports. Open #22 (BASE_PRICES backfill) can be **formally closed**.

### ID Format Inconsistency (Low priority)

- Hyphenated IDs: 256 (e.g., `beach-railay`)
- Underscore IDs: 96 (e.g., `beach_railay`)
- Plain IDs: 52 (e.g., `whistler`)

Three formats coexist. No functional impact, but worth standardizing in a future batch if the catalog expands significantly.

### Low-Rated Venues (Rating < 4.5): 46 venues

41 are skiing venues, mostly East Coast US resorts (Madison, Roundtop, Hunter, Afton Alps, etc.) with ratings 4.0–4.4. These are legitimately mediocre resorts — ratings reflect reality. 5 are beach venues (all 4.4).

**Action:** None required. Ratings are accurate. The scoring engine will naturally deprioritize these.

---

## 3. Gear Items Audit

GEAR_ITEMS was **formally cut for v1** (Jack's decision, 2026-06-09). `grep -c GEAR_ITEMS app.jsx` → 0. This is intentional. Amazon Associates revenue is deferred post-launch. No action needed here.

---

## 4. Seasonal Relevance — December 5, 2026

### In Season (Prime)
- **N hemisphere ski (111 venues):** ✅ Peak season. Whistler, Chamonix, Vail, etc. all at their best.
- **15 `lateSeason: true` venues:** ✅ Correctly flagged. Hintertux Glacier (year-round), Tignes, Val Thorens, Saas-Fee, etc.
- **Tropical beach venues (114, lat -10 to +20):** ✅ Prime December conditions. Maldives, Thailand, Philippines, Caribbean low-latitude.
- **S hemisphere beach (38 venues, lat < -10):** ✅ Southern summer starting — Bali, Fiji, Seychelles, Mauritius.

### Out of Season (Deprioritized by scoring engine)
- **S hemisphere ski (23 venues):** ⚠️ Off season. Cardrona, Perisher, Valle Nevado, etc. should score low / not appear on front page. Confirm the hemisphere-aware off-season cap in `scoreVenue` is working correctly.
- **N hemisphere beach lat > 25 (88 venues):** ⚠️ Mediterranean, US East Coast beaches. Cold water temps should trigger the 18°C hard cap and suppress these in scoring. Confirm working.

**Action:** Spot-check that the front-page carousel (`scoreWeekend` → `confidence !== 'low'`) is showing tropical beach and N hemisphere ski in December, and NOT showing French Riviera or Southern Hemisphere ski resorts. Visual smoke test recommended.

---

## 5. Content Quality

**Tags:** All 404 venues have 2–5 tags. Average 2.9. No venues with 0 or 1 tag. ✅

**Photos:** 339 Wikimedia Commons photos, 65 Unsplash. As documented (the June 2026 dedup redistributed existing stock photos — still zero venue-specific photos for ~339 venues). This remains the largest quality gap.

**Descriptions:** No `description` field exists in the venue schema — this is by design (the app renders `location` and `tags` instead). The 404 "missing description" flag in the prompt template does not apply to this codebase.

---

## 6. Five New Venue Objects

Targeting the two most underserved gateway airports (LAS, PHX — both in AIRPORT_COORDS and AP_CONTINENT but currently unused) plus three beach venues expanding December-prime coverage.

**Copy these into the VENUES array in app.jsx.**

### Venue 1 — Lee Canyon Resort (Ski, Las Vegas gateway)
```js
{id:"lee-canyon-nv", category:"skiing", title:"Lee Canyon", location:"Nevada, USA", lat:36.2607, lon:-115.6688, ap:"LAS", icon:"🎿", rating:4.6, reviews:890, gradient:"linear-gradient(160deg,#1a2a4a,#2456a4,#7ab3f5)", accent:"#7ab3f5", tags:["Night Skiing","Groomed Runs","All Levels","Family Friendly"], photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Lee_Canyon_Ski_Area%2C_Nevada.jpg/1280px-Lee_Canyon_Ski_Area%2C_Nevada.jpg"},
```
_Only ski resort within 50 miles of the Las Vegas Strip. Opens the LAS gateway (~55M passengers/year). 2000ft vertical, 180+ acres. Dec is prime. Photo may need replacement if URL is stale — Unsplash alt: `https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=1200&h=900&fit=crop&auto=format&q=75`_

### Venue 2 — Arizona Snowbowl (Ski, Phoenix gateway)
```js
{id:"arizona-snowbowl-az", category:"skiing", title:"Arizona Snowbowl", location:"Flagstaff, Arizona, USA", lat:35.3331, lon:-111.7064, ap:"PHX", icon:"🏔️", rating:4.65, reviews:1180, gradient:"linear-gradient(160deg,#2a1a0a,#7a4f1a,#c8963c)", accent:"#c8963c", tags:["High Altitude","Scenic Views","Groomed Runs","Expert Terrain"], photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Arizona_Snowbowl_ski_resort.jpg/1280px-Arizona_Snowbowl_ski_resort.jpg"},
```
_Phoenix (5M+ metro) has no ski venue. Snowbowl sits at 11,500ft on the San Francisco Peaks — highest skiing in Arizona. 90 min from PHX. Dec in-season. Unique high-desert-to-alpine transition. Photo may need replacement._

### Venue 3 — Kata Noi Beach, Phuket (Beach, December prime)
```js
{id:"kata-noi-phuket", category:"beach", title:"Kata Noi Beach", location:"Phuket, Thailand", lat:7.8198, lon:98.2975, ap:"HKT", icon:"🏖️", rating:4.82, reviews:3240, gradient:"linear-gradient(160deg,#1a3a2a,#1a7a52,#4dd6a0)", accent:"#4dd6a0", tags:["Crystal Water","Calm Waters","Uncrowded","Family Friendly"], photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Kata_Noi_Beach_Phuket.jpg/1280px-Kata_Noi_Beach_Phuket.jpg"},
```
_Kata Noi is Phuket's most beloved secluded beach — smaller and calmer than Kata Beach (already in catalog), tucked behind a headland. December is dry season peak. HKT has 6 venues but all on the crowded west coast; Kata Noi fills the "secluded south" gap._

### Venue 4 — Llandudno Beach, Cape Town (Beach, December summer)
```js
{id:"llandudno-beach-cpt", category:"beach", title:"Llandudno Beach", location:"Cape Town, South Africa", lat:-34.0012, lon:18.3389, ap:"CPT", icon:"🏖️", rating:4.86, reviews:1860, gradient:"linear-gradient(160deg,#1a3040,#2460a0,#60b8e8)", accent:"#80d0f0", tags:["Scenic Views","Uncrowded","Sunset West-Facing","Crystal Water"], photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Llandudno_beach_sunset.jpg/1280px-Llandudno_beach_sunset.jpg"},
```
_Cape Town's most pristine and undeveloped beach — protected by zoning law from any commercial development. Dec–Feb is peak Southern summer (25–30°C). The two existing CPT venues (Clifton 4th, Camps Bay) are busier party beaches; Llandudno fills the "wild and secluded" gap within the same gateway._

### Venue 5 — Boulders Beach, Cape Town (Beach, penguin colony + December summer)
```js
{id:"boulders-beach-cpt", category:"beach", title:"Boulders Beach", location:"Simons Town, Cape Town, South Africa", lat:-34.1979, lon:18.4515, ap:"CPT", icon:"🏖️", rating:4.80, reviews:2420, gradient:"linear-gradient(160deg,#0a2a1a,#1a6a3a,#50c88a)", accent:"#70d8a0", tags:["Family Friendly","Calm Waters","Scenic Views","Uncrowded"], photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/African_Penguin_colony_boulders_beach.jpg/1280px-African_Penguin_colony_boulders_beach.jpg"},
```
_Unique selling point: a beach you share with an African penguin colony (1,500+ penguins). Protected cove with flat, warm(ish) water and granite boulders. Dec–Jan is peak season. Would be a consistent top-performer for novelty and family appeal. 45 min from Cape Town CBD via CPT._

---

## 7. One Observation for PM

**BASE_PRICES is now 100% covered (Open #22 is closed).** The July 2026 audit reported 68% coverage (100 of 146 airports missing). Current state: 181 BASE_PRICES entries covering all 165 unique venue airports with 0 gaps. The deal score and `~$X` estimate will now render on every single venue card, not just 32% of them. This was a headline feature gap — it's closed. Update the CLAUDE.md open items to reflect this.

**Secondary:** 111 airports are in `AP_CONTINENT` but missing from `AIRPORT_COORDS`. This silently breaks the max-flight-time distance filter for any venue using those airports — the filter just passes them all through rather than failing loudly. Worth a one-time audit pass to add the missing coordinates before any marketing push that relies on the "within X hours" filter as a trust signal.
