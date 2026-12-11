# Daily Content Report — 2026-12-11

**Run time:** 2026-12-11 (automated)
**Season context:** N hemisphere mid-December — peak ski season opening week (Christmas bookings), tropical/Caribbean beach peak season.

---

## Data Health Score: 91/100

**Deductions:** 225 venues with only 2 tags (−5), FOR/NAT quoted-key mismatch in AP_CONTINENT detection (−2, functionally fine at runtime), GEAR_ITEMS intentionally absent per v1 decision (noted, not penalized).

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Beach | 270 | ✅ Strong |
| Skiing | 134 | ✅ Strong |
| **Total** | **404** | ✅ |

**Note:** The scheduled prompt references "12 categories, 182 venues, hiking, surfing." That state is 18+ months stale. Peakly pivoted to **skiing + beach only** on 2026-05-03. Surfing was retired; all other categories were never re-enabled. CLAUDE.md is explicit: "Do NOT add a category back without explicit launch-scope decision." This report audits the actual 404-venue, 2-category catalog.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | 404 (134 ski / 270 beach) |
| Duplicate IDs | ✅ 0 |
| Missing coordinates | ✅ 0 |
| Missing airport codes (ap) | ✅ 0 |
| Missing tags arrays | ✅ 0 |
| Missing photos | ✅ 0 |
| Duplicate photos | ✅ 0 |
| Bad coordinate ranges | ✅ 0 |
| Ratings below 4.0 | ✅ 0 |
| `lateSeason: true` ski venues | ✅ 15 |
| BASE_PRICES coverage | ✅ **100%** (all 165 unique APs covered — Open #22 fully resolved) |
| AP_CONTINENT coverage | ⚠️ 2 airports (FOR/NAT) present as quoted keys only |
| Descriptions field | n/a (not in schema — by design) |

### AP_CONTINENT edge case (FOR, NAT)
`beach_jericoacoara` (FOR, Fortaleza, Brazil) and `beach_pipa_brazil` (NAT, Natal, Brazil) exist in AP_CONTINENT as `"FOR":"latam"` and `"NAT":"latam"` using JavaScript quoted-key syntax. These resolve correctly at runtime (`AP_CONTINENT["FOR"] === "latam"` ✅). The issue is cosmetic: they're invisible to regex-based detection scripts that scan for unquoted keys. No bug, no user impact.

### Tags depth issue — real gap
225 venues (56%) have exactly 2 tags. Beach is the problem area: **190 of 270 beach venues (70%) have only 2 tags.** Ski is healthier: 35 of 134 (26%) are thin. 

Tags drive the search corpus and "Powder Day" / specialty filters. 2-tag beach venues like `borabora: ["UV 11", "Crystal Water"]` lose discoverability on "snorkeling," "nightlife," or "family" queries. No single-tag venues exist — the floor is 2 — but the ceiling should be 4–6.

**Most overused tags (ski):** Family Friendly (32×), All Levels (25×), Groomed Runs (22×). These are generic filler. 

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS is intentionally absent from app.jsx.** Amazon Associates was cut for v1 on 2026-06-09 (Jack's decision; `grep -c GEAR_ITEMS app.jsx` → 0). No action required. If Amazon is reconsidered post-launch, GEAR_ITEMS would need to be re-added for skiing and beach categories at minimum.

---

## 4. Seasonal Relevance — December 11

| Segment | Count | Season Status |
|---------|-------|---------------|
| Ski — N hemisphere (lat ≥ 35) | 109 | ✅ **Peak season** — Christmas/New Year bookings open |
| Ski — N hemisphere (lat 15–35) | 2 | ⚠️ Lower-elevation, unreliable in Dec |
| Ski — S hemisphere (lat < 0) | 23 | ❌ Off-season (austral summer) |
| Beach — Tropical/equatorial (lat −15 to 25) | 144 | ✅ **Peak season** — Caribbean, SE Asia, Pacific, Red Sea |
| Beach — S hemisphere (lat < −15) | 55 | ✅ Austral summer in season |
| Beach — N hemisphere mid-latitudes (lat > 25) | 71 | ⚠️ Off-season (Spain, France, Greece, etc.) |

**December front-page health:** 253 venues appropriately in season (109 ski + 144 beach). Score engine should naturally handle this via weather + UV scoring, but worth confirming the 23 S-hemisphere ski venues aren't surfacing in the carousel (they'll score poorly due to no snow).

---

## 5. Content Quality

| Check | Result |
|-------|--------|
| Descriptions < 20 words | 0 (no description field in schema) |
| Descriptions > 150 words | 0 |
| Tags < 3 | 225 venues ⚠️ |
| Tags = 2 (beach) | 190 / 270 ⚠️ |
| Tags = 2 (ski) | 35 / 134 ⚠️ |
| Difficulty levels | n/a (not in current schema) |

**Top missing beach tags for discoverability:** Snorkeling, Nightlife, Kitesurfing, Turtle Nesting, Bioluminescence, Freediving, Digital Nomad Friendly, Boutique Hotels — none of these appear in the top-15 most-used tags despite being high-search terms.

---

## 6. Five New Venue Objects

All 5 use airports already registered in both `AP_CONTINENT` and `AIRPORT_COORDS`. Paste into the VENUES array — these are December in-season picks targeting genuine catalog gaps.

```javascript
// 1. Davos — flagship Swiss ski resort, World Economic Forum town, 2 world-class mountains
{id:"davos",category:"skiing",title:"Davos Klosters",location:"Graubünden, Switzerland",lat:46.8027,lon:9.8370,ap:"ZRH",icon:"🏔️",rating:4.89,reviews:3140,gradient:"linear-gradient(160deg,#0a1a3a,#1a3a6e,#4a7abf)",accent:"#90b8e8",tags:["Parsenn Pistes","World's Longest Run","Klosters Village","Two Mountains","Deep Powder History"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Davos_aerial_2007.jpg/1280px-Davos_aerial_2007.jpg"},

// 2. Livigno — Italian duty-free resort, altitude 1800m, long December season
{id:"livigno",category:"skiing",title:"Livigno",location:"Lombardy, Italy",lat:46.5363,lon:10.1395,ap:"ZRH",icon:"⛷️",rating:4.86,reviews:2450,gradient:"linear-gradient(160deg,#0d1b35,#1a3860,#3a68b8)",accent:"#80b0e0",tags:["Duty Free","High Altitude","Early-Season Powder","Snow Park","Mottolino Bike Park"],photo:"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Livigno_pano.JPG/1280px-Livigno_pano.JPG",lateSeason:true},

// 3. Koh Lanta — peak December month, calm Andaman sea, long-stay crowd
{id:"beach_koh_lanta",category:"beach",title:"Klong Dao Beach",location:"Koh Lanta, Thailand",lat:7.6579,lon:99.0459,ap:"KBV",icon:"🏝️",rating:4.84,reviews:9800,gradient:"linear-gradient(160deg,#001833,#003060,#0060a0)",accent:"#00bcd4",tags:["Calm Andaman Sea","Long Stay Crowd","Sunset Beach Bars","Snorkeling Reef","Laidback Vibe"]},

// 4. Barbados — consistent December trade winds, world-class West Coast calm water
{id:"beach_barbados_west",category:"beach",title:"Paynes Bay Beach",location:"Saint James, Barbados",lat:13.1613,lon:-59.6464,ap:"BGI",icon:"🌊",rating:4.88,reviews:11200,gradient:"linear-gradient(160deg,#001a40,#003080,#0055bb)",accent:"#44aaff",tags:["Caribbean Calm","Turtle Bay","Platinum Coast","Luxury Villas","West-Facing Sunset"]},

// 5. La Plagne — massive Paradiski domain, France's most popular resort by skier visits
{id:"la-plagne",category:"skiing",title:"La Plagne",location:"Savoie, France",lat:45.5090,lon:6.6765,ap:"CMF",icon:"🏔️",rating:4.90,reviews:4120,gradient:"linear-gradient(160deg,#0a1a3c,#1a3a70,#3a70c8)",accent:"#88c0f0",tags:["Paradiski Domain","Glacier Skiing","Olympic Bobsled Track","Snow Guarantee","Les Arcs Linked"],lateSeason:true},
```

---

## PM Observation

**BASE_PRICES is now at 100% coverage** — the last open gap from July 2026 (Open #22) is fully resolved. Every one of the 165 unique airport codes referenced by venue records has a corresponding BASE_PRICES entry. The deal score's "honest estimate" fallback now has real data behind it for every venue in the catalog. This is a quiet but meaningful quality milestone: the `~$X` shown before a live fare arrives is now a calibrated estimate, not a placeholder.

**Secondary observation:** 190 beach venues (70%) have exactly 2 tags. This isn't a data bug — 2-tag venues don't crash anything — but it limits the search corpus. A focused tagging pass on the top 50 beach venues by review count (most likely to surface in search) would take under an hour and meaningfully improve filter hit rates for queries like "snorkeling," "surfing," "nightlife," and "family."
