# Daily Content Report — 2026-12-27

**Run:** 2026-12-27 15:09 UTC (automated). Fresh fetch + ff-pull done. Eval-counted: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos, 0 missing lat/lon/ap/tags/photo. Identical to 12-26; app.jsx last changed in `04484fd`.
**Season (Dec 27):** N-hemisphere ski in season (holiday peak); Caribbean/SE Asia beach peak; 23 S-hemisphere ski out of season.

## Data health score: 93/100 (unchanged)
Deductions: sparse tags (-4), unresolved Gili Trawangan duplicate (-1), cosmetic (-2). Stored prompt (182 venues / 12 categories / hiking gear) is stale: catalog is skiing + beach only, GEAR_ITEMS cut by design.

## Open items (carried)
- `beach_gilit` vs `gili-trawangan` possible duplicate. Needs a call.
- 5 proposed venues (La Plagne, Megève, Seminyak, Ko Lanta Long Beach, Tanote Bay) not added; objects are in the 12-22 section below. Blocker: `PHOTO_TODO` policy.

## Observation for the PM
Tenth day with no catalog change. Content has nothing new until `UNSPLASH_KEY` is supplied or this agent's prompt is updated.

---
# Daily Content Report — 2026-12-26

**Run:** 2026-12-26 15:09 UTC (automated). Fresh fetch + ff-pull done. Eval-counted: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos (404 distinct), 0 missing lat/lon/ap/tags/photo. Identical to 12-25; no app.jsx change.
**Season (Dec 26):** N-hemisphere ski in season (holiday peak); Caribbean/SE Asia beach peak; 23 S-hemisphere ski out of season; S-hemisphere beach in summer.

## Data health score: 93/100 (unchanged)
Deductions: sparse tags (-4), unresolved Gili Trawangan duplicate (-1), cosmetic (-2). Stored prompt (182 venues / 12 categories / hiking gear) is stale: catalog is skiing + beach only, no description field, GEAR_ITEMS cut by design.

## Open items (carried)
- `beach_gilit` vs `gili-trawangan` possible duplicate. Needs a call.
- 5 proposed venues (La Plagne, Megève, Seminyak, Ko Lanta Long Beach, Tanote Bay) not added; objects are in the 12-22 section below. Blocker: `PHOTO_TODO` policy.

## Observation for the PM
Ninth day with no catalog change. Content has nothing new until `UNSPLASH_KEY` is supplied or this agent's prompt is updated.

---
# Daily Content Report — 2026-12-25

**Run:** 2026-12-25 15:09 UTC (automated). Fresh fetch + ff-pull done. Eval-counted: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos (404 distinct), 0 missing lat/lon/ap/tags/photo. Identical to 12-24; app.jsx last changed in `04484fd`.
**Season (Dec 25):** N-hemisphere ski (111) in season; Caribbean/SE Asia beach peak; 23 S-hemisphere ski out of season; 69 S-hemisphere beach in summer.

## Data health score: 93/100 (unchanged)
Deductions: sparse tags (-4), unresolved Gili Trawangan duplicate (-1), cosmetic (-2). Stored prompt (182 venues / 12 categories / hiking gear) is stale: catalog is skiing + beach only, venues have no description field, GEAR_ITEMS is cut by design (nothing to paste).

## Open items (carried)
- `beach_gilit` vs `gili-trawangan` possible duplicate (same island, ~1.5 km). Needs a call.
- 5 proposed venues (La Plagne, Megève, Seminyak, Ko Lanta Long Beach, Tanote Bay) still not added; paste-ready objects are in the 12-22 section below. Blocker: `PHOTO_TODO` policy (needs a verified real photo).

## Observation for the PM
Eighth day with no catalog change. Content has nothing new until someone supplies `UNSPLASH_KEY` for `scripts/photos-fetch.mjs` or tells this agent to stop proposing venues.

---
## Previous run (2026-12-24)

**Run:** 2026-12-24 15:10 UTC (automated). Fresh `git fetch` + ff-pull done. Last app.jsx change is still `04484fd`. Eval-counted: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos (404 distinct), 0 dup title+location, 0 missing lat/lon/ap/tags/photo; every `ap` is in AIRPORT_COORDS + AP_CONTINENT. Identical to 12-23.
**Season (Dec 24):** N-hemisphere ski in season (Christmas peak); Caribbean/SE Asia beach peak; the 23 S-hemisphere ski venues are out of season; S-hemisphere beach is in summer.

## Data health score: 93/100 (unchanged)
Deductions: sparse tags (-4), unresolved Gili Trawangan duplicate (-1), cosmetic (-2). The stored prompt's 182 venues / 12 categories / hiking gear is stale: the catalog is skiing + beach only, there is no description field (description-length checks don't apply), and GEAR_ITEMS is cut by design, so there is nothing to paste.

## Open items (carried)
- Possible duplicate: `beach_gilit` vs `gili-trawangan` (same island, ~1.5 km apart). Needs a call; not auto-fixed.
- The same 5 proposed venues (La Plagne, Megève, Seminyak, Ko Lanta Long Beach, Tanote Bay) are still not added. Their paste-ready objects are in the 12-22 section below. All are still absent from app.jsx. The blocker is `PHOTO_TODO` (catalog policy needs a verified real photo).

## Observation for the PM
Seventh day with no catalog change. Content has nothing new to add until someone supplies `UNSPLASH_KEY` for `scripts/photos-fetch.mjs` or tells this agent to stop proposing venues.

---
## Previous run (2026-12-23)

**Run:** 2026-12-23 15:19 UTC (automated). Fresh `git fetch` + ff-pull done. No app.jsx change since `04484fd`. Re-eval-counted: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos, 0 missing lat/lon/ap/tags/photo. Identical to 12-22.
**Season (Dec 23):** N-hemisphere ski in season (Christmas peak); Caribbean/SE Asia beach peak; S-hemisphere ski (23 venues) out of season; S-hemisphere beach in summer.

## Data health score: 93/100 (unchanged)
Deductions: sparse tags (-4), unresolved Gili Trawangan duplicate (-1), cosmetic (-2). The stored prompt's 182 venues / 12 categories / hiking gear is stale: the catalog is skiing + beach only, and GEAR_ITEMS is cut by design (nothing to paste).

## Open items (carried, unchanged — details and the 5 paste-ready venue objects are in the 12-22 section below)
- Possible duplicate: `beach_gilit` vs `gili-trawangan` (same island, ~1.5 km apart). Not auto-fixed.
- The same 5 proposed venues (La Plagne, Megève, Seminyak, Ko Lanta Long Beach, Tanote Bay) are still not added; blocker is `PHOTO_TODO` (needs a verified real photo).

## Observation for the PM
Sixth day with no catalog change. Content has nothing new to add until someone supplies `UNSPLASH_KEY` for `scripts/photos-fetch.mjs` or tells this agent to stop proposing venues.

---
## Previous run (2026-12-22)

**Run:** 2026-12-22 15:09 UTC (automated). Fresh `git fetch` + ff-pull done; main == origin/main (`562f20b`). Re-eval-counted: identical to 12-21. No app.jsx change since `04484fd`. Catalog unchanged: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos, 0 missing lat/lon/ap/tags/photo, all 167 airports present in AIRPORT_COORDS + AP_CONTINENT + BASE_PRICES.
**Season (Dec 21):** N-hemisphere ski (111 venues) in season for Christmas; Caribbean/SE Asia/Pacific beach peak; S-hemisphere ski (23: NZ/AUS/Chile/Argentina) out of season and should rank low; S-hemisphere beach (69) in summer.

## Data health score: 93/100 (-1)
Deductions: sparse tags (225/404 have <=2 tags, -4); NEW possible duplicate venue (Gili Trawangan, -1); cosmetic (-2). Stored prompt (182 venues, 12 categories, hiking gear) is stale: catalog is skiing + beach only; GEAR_ITEMS intentionally absent (Amazon cut for v1). Venues carry no description field, so description-length checks don't apply.

## Category breakdown (eval-counted)
| Category | Count | Status |
|---|---|---|
| Skiing | 134 | OK |
| Beach | 270 | OK |
| **Total** | **404** | no stub categories |

## New finding: probable duplicate venue
`beach_gilit` ("Gili Trawangan", Lombok, ap LOP, -8.352,116.05) and `gili-trawangan` ("Gili Trawangan", West Lombok, ap DPS, -8.35,116.0353) are the same island, about 1.5 km apart. Same title, different id/airport, so the id and title+location guards miss it. Suggest deleting one (keep the one with the better photo/airport; LOP is closer but DPS is the common fare route). Not auto-fixed: it is a catalog edit and needs a call.

## Gear items
None by design. Nothing to paste.

## 5 new venue objects (the same 5 reported 12-18/12-19/12-20 are STILL not added to app.jsx — all IDs still absent; re-validated: none duplicate an existing id/title, all APs exist in AP_CONTINENT + BASE_PRICES)
Photos are left as `PHOTO_TODO` — they need a verified real photo of the place (catalog policy). Run through `node scripts/validate-venues.mjs` before pasting.
```js
{id:"la-plagne",category:"skiing",title:"La Plagne",location:"Savoie, France",lat:45.5069,lon:6.6786,ap:"GVA",icon:"🎿",gradient:"linear-gradient(160deg,#0a1a3a,#1a3a6e,#3a6ebf)",accent:"#90caf9",tags:["Paradiski","Glacier Skiing","Family Friendly"],photo:"PHOTO_TODO",skiPass:"independent"},
{id:"megeve",category:"skiing",title:"Megève",location:"Haute-Savoie, France",lat:45.8567,lon:6.6173,ap:"GVA",icon:"🎿",gradient:"linear-gradient(160deg,#0a1a3a,#1a3a6e,#3a6ebf)",accent:"#90caf9",tags:["Mont Blanc Views","Chic Village","Tree-Lined Runs"],photo:"PHOTO_TODO",skiPass:"independent"},
{id:"beach_seminyak",category:"beach",title:"Seminyak Beach",location:"Bali, Indonesia",lat:-8.6913,lon:115.1682,ap:"DPS",icon:"🏖️",gradient:"linear-gradient(160deg,#1a3a00,#2e7d32,#66bb6a)",accent:"#a5d6a7",tags:["Sunset Bars","Beach Clubs","UV 10"],photo:"PHOTO_TODO"},
{id:"beach_ko_lanta",category:"beach",title:"Long Beach, Ko Lanta",location:"Krabi, Thailand",lat:7.5806,lon:99.0394,ap:"KBV",icon:"🏖️",gradient:"linear-gradient(160deg,#1a3a00,#2e7d32,#66bb6a)",accent:"#a5d6a7",tags:["Quiet Sands","Dry Season","Island Vibe"],photo:"PHOTO_TODO"},
{id:"beach_tanote_bay",category:"beach",title:"Tanote Bay, Ko Tao",location:"Surat Thani, Thailand",lat:10.0786,lon:99.8409,ap:"USM",icon:"🏖️",gradient:"linear-gradient(160deg,#1a3a00,#2e7d32,#66bb6a)",accent:"#a5d6a7",tags:["Snorkeling","Granite Coves","Calm Water"],photo:"PHOTO_TODO"}
```
(Swapped yesterday's `beach_ko_tao` for Tanote Bay — `koh-tao-sairee-t25` already exists. Coordinates are from memory; confirm by reverse geocode per VENUE-INTEGRITY process before shipping.)

## Observation for the PM
Fifth day running the same 5 venues sit unapplied. Photos are `PHOTO_TODO`, which is the real blocker (catalog policy needs a verified real photo), so a fresh report adds nothing until someone applies them or supplies photos. Recommend Jack either run `scripts/photos-fetch.mjs` (needs `UNSPLASH_KEY`) for these 5 plus the tag backfill, or tell this agent to stop proposing venues. Content is otherwise a no-change day.
