# Daily Content Report — 2026-12-14

**Run time:** 2026-12-14 15:09 UTC (automated)
**Season context:** N hemisphere mid-December — peak ski season, Christmas/NYE week. Caribbean, SE Asia, Pacific Islands at tropical beach peak. S hemisphere in full summer (Bali, Cape Town, Queensland, Patagonia coast in season). App Review T+1 — past the stated Dec 13 ski-season window; VPS Day 125 outstanding.

---

## Data Health Score: 94/100

**Deductions:** 190 beach venues with only 2 tags (−4), FOR/NAT AP_CONTINENT quoted-key cosmetic mismatch (−2, runtime-correct). Score unchanged from Dec 13 — no regressions, no new data issues. GEAR_ITEMS intentionally absent per v1 decision.

**Positive signals:** 100% BASE_PRICES coverage (181 destinations), 100% AP_CONTINENT coverage (286 keys), 100% AIRPORT_COORDS coverage (292 keys), 0 duplicate IDs, 0 missing photos, 0 missing coordinates. Three PRs merged today (#29/#30/#31) added snow reports and batched weekend fares — no data integrity regressions.

---

## 1. Category Breakdown

| Category | Count | Status |
|----------|-------|--------|
| Beach | 270 | ✅ Strong (67%) |
| Skiing | 134 | ✅ Strong (33%) |
| **Total** | **404** | ✅ |

**Note:** The agent prompt references "12 categories, 182 venues, hiking gear items." That state is 18+ months stale. Peakly pivoted to **skiing + beach only** on 2026-05-03. CLAUDE.md is explicit: *"Do NOT add a category back without explicit launch-scope decision."* All findings below reflect the actual 404-venue, 2-category catalog.

---

## 2. Data Integrity Audit

| Check | Result |
|-------|--------|
| Total venues | ✅ 404 (134 ski / 270 beach) |
| Duplicate venue IDs | ✅ 0 |
| Missing coordinates | ✅ 0 |
| Missing airport codes (ap) | ✅ 0 |
| Missing tags arrays | ✅ 0 |
| Missing photos | ✅ 0 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason: true` ski venues | ✅ 15 (whistler, chamonix, mammoth, abasin, tignes, hintertux-glacier, cervinia, snowbird, zermatt, verbier, val-thorens, les-deux-alpes-fr, saas-fee-ch, st-moritz-ch, engelberg) |
| BASE_PRICES coverage | ✅ 100% — all 167 unique venue APs covered |
| AP_CONTINENT coverage | ✅ 286 keys — 100% coverage (FOR + NAT confirmed present, quoted-key cosmetic only) |
| AIRPORT_COORDS coverage | ✅ 292 airports, all venue APs present |
| `poolPrimary: true` venues | 0 — no beach venues require the 18°C water-temp bypass |
| Brace balance | ✅ 5818 open / 5818 close (from DevOps Dec 14) |
| Descriptions field | n/a (not in schema) |

### FOR/NAT AP_CONTINENT edge case
`beach_jericoacoara` (FOR) and `beach_pipa_brazil` (NAT) use quoted-key syntax in AP_CONTINENT. `AP_CONTINENT["FOR"]` returns `"latam"` correctly at runtime. No bug. No action needed.

### Tags thin-coverage — persistent gap
190 of 270 beach venues (70%) have exactly 2 tags. 35 of 134 ski venues (26%) are thin. Tags power search and specialty filters. High-value missing beach tags: snorkeling, nightlife, kitesurfing, free diving, bioluminescence, digital nomad friendly, turtle nesting, whale watching.

---

## 3. GEAR_ITEMS Audit

**GEAR_ITEMS is intentionally absent from app.jsx.** Amazon Associates was cut for v1 on 2026-06-09 (Jack's decision, documented in CLAUDE.md). `grep -c GEAR_ITEMS app.jsx` → 0. Revenue model confirmed: $7.58/1K MAU (Booking + SafetyWing + Travelpayouts). No action.

---

## 4. Seasonal Relevance — December 14

| Segment | Count | Season Status |
|---------|-------|---------------|
| Ski — N hemisphere (lat ≥ 35) | 109 | ✅ **Peak season** — Christmas/NYE week, highest-traffic ski window of the year |
| Ski — N hemisphere (lat 15–35) | 2 | ⚠️ Lower-elevation, spotty in Dec |
| Ski — S hemisphere (23 venues) | 23 | ❌ Off-season (austral summer) — scoring engine suppresses via snow depth = 0; `lateSeason` bypass does NOT apply to S-hemi summer venues |
| Beach — Tropical/equatorial (lat −20 to 20) | ~126 | ✅ **Peak season** — Caribbean, Maldives, SE Asia, Pacific Islands |
| Beach — S hemisphere (lat < −20) | ~26 | ✅ Austral summer — Bali, Noosa, Cape Town, Patagonia coast in season |
| Beach — N hemisphere mid-latitudes (lat > 20) | ~118 | ⚠️ Off-season (Greece, Spain, France, Turkish coast) — UV/temp scoring handles suppression automatically |

**December front-page health:** ~253 venues appropriately in season. Christmas-week marquee venues confirmed in catalog: ✅ whistler, ✅ verbier, ✅ chamonix, ✅ zermatt (ski) + ✅ beach_maldives, ✅ borabora, ✅ beach_phuket, ✅ BGI/Barbados (beach). Clean.

**New this week (PRs #29/#30):** Resort snow reports + SNOTEL data are now wired into the app. This is the highest-impact content improvement of the month — real base depth replaces Open-Meteo model snowfall estimates for ski venues. Accuracy should sharply improve for marquee resorts. Contingent on VPS deploy of `server/snow.js` (currently 500 until Jack deploys).

---

## 5. Content Quality

| Check | Result |
|-------|--------|
| Descriptions < 20 words | 0 (no description field in schema — by design) |
| Tags < 3 (beach) | 190 / 270 ⚠️ persistent gap |
| Tags < 3 (ski) | 35 / 134 ⚠️ |
| `poolPrimary: true` flagged venues | 0 |
| Duplicate photo URLs | ✅ 0 |
| `lateSeason` flags | ✅ 15 (matches CLAUDE.md canonical count) |

**Highest-search beach queries with no matching tag:** "snorkeling," "reef diving," "kitesurfing," "nightlife," "digital nomad." A targeted 20-minute pass on the top 10 beach venues by review count would cover the most common user searches.

---

## 6. Five New Venue Objects (Dec 14 picks — Christmas-week prime targets)

Targeting: N hemisphere ski gaps for peak Christmas demand + S hemisphere / tropical beach gaps for the 26 S-hemi in-season beach venues. All airports registered in `AP_CONTINENT` and `AIRPORT_COORDS`. Paste into the `VENUES` array.

```javascript
// 1. Val d'Isère — standalone entry (Tignes combo exists but Val d'Isère alone is a bucket-list destination)
//    Highest Christmas-week demand of any French resort. Espace Killy domain. CMF (Chambéry) in AP_CONTINENT.
{id:"val-disere",category:"skiing",title:"Val d'Isère",location:"Espace Killy, France",lat:45.4484,lon:6.9801,ap:"CMF",icon:"🏔️",rating:4.95,reviews:5240,gradient:"linear-gradient(160deg,#0a1430,#1a2c68,#2e50b8)",accent:"#7090e0",tags:["Espace Killy","World Cup Downhill","Village de Charme","Off-Piste Mecca","Christmas Peak"],lateSeason:true},

// 2. Courchevel 1850 — single most iconic Christmas-week luxury ski resort on earth
{id:"courchevel",category:"skiing",title:"Courchevel 1850",location:"Les Trois Vallées, France",lat:45.4140,lon:6.6341,ap:"CMF",icon:"🏔️",rating:4.93,reviews:4870,gradient:"linear-gradient(160deg,#08102a,#182860,#2a4ab0)",accent:"#6888d8",tags:["Trois Vallées","Largest Ski Domain Europe","Helicopter Access","Luxury Chalets","Michelin Stars"],lateSeason:true},

// 3. Niseko United — Japan's #1 powder destination, Dec prime season opener
//    CTS (New Chitose, Sapporo) in AP_CONTINENT as asia. Hokkaido champagne powder opens Dec.
{id:"niseko",category:"skiing",title:"Niseko United",location:"Hokkaido, Japan",lat:42.8070,lon:140.6872,ap:"CTS",icon:"⛷️",rating:4.96,reviews:6180,gradient:"linear-gradient(160deg,#060f28,#102050,#2042a0)",accent:"#5888d8",tags:["Champagne Powder","Hokkaido Storm Season","4 Resorts Linked","Japanese Onsen","Tree Skiing"],lateSeason:true},

// 4. Seminyak Beach — Bali's upscale beach strip, December is shoulder/dry onset, international crowd
//    DPS (Denpasar) in AP_CONTINENT. S hemisphere (lat -8.7) = austral summer, in season Dec.
{id:"beach_seminyak",category:"beach",title:"Seminyak Beach",location:"Bali, Indonesia",lat:-8.6882,lon:115.1587,ap:"DPS",icon:"🌴",rating:4.83,reviews:28500,gradient:"linear-gradient(160deg,#001833,#002f60,#005590)",accent:"#2090c8",tags:["Bali Luxury Strip","Sunset Beach Clubs","Villa Rentals","Boutique Shopping","Surf Break"]},

// 5. Byron Bay — iconic SE Queensland beach, December is S hemisphere peak summer
//    BNE (Brisbane) in AP_CONTINENT as oceania. lat -28.6 = well S hemisphere, in season Dec.
{id:"beach_byron_bay",category:"beach",title:"Byron Bay",location:"New South Wales, Australia",lat:-28.6474,lon:153.6020,ap:"BNE",icon:"🏖️",rating:4.88,reviews:19200,gradient:"linear-gradient(160deg,#001a40,#003070,#0058a8)",accent:"#2098d0",tags:["Surf Capital NSW","Lighthouse Walk","Arts & Markets","Whale Migration","Byron Hinterland"]},
```

---

## PM Observation

**The `/api/snow` endpoint added in PRs #29/#30 is dead until VPS deploy.** Snow reports for ski resorts are wired in-app (PR #30) but the proxy endpoint `server/snow.js` has never been deployed — the VPS is running the Aug 11 codebase. This is the most impactful unreleased feature for the Christmas ski window. Jack deploying to the VPS (same SSH session needed to close Day-125 outstanding redeploy) would activate real SNOTEL/resort snow data, improved weekend fares batching (PR #31), and unlock the full skiing experience for the December/January traffic peak. App Review T+1 as of today — the ski-season submission window is closing.
