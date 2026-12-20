# Daily Content Report — 2026-12-20

**Run:** 2026-12-20 15:09 UTC (automated). Fresh `git fetch` done; main == origin/main (`3bd2c53`). No app.jsx change since 12-19 (last: `04484fd`). Catalog unchanged: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos (404 distinct), 0 missing lat/lon/ap/tags/photo, 0 airports missing from BASE_PRICES.
**Season:** N-hemisphere ski in season (Christmas week); Caribbean/SE Asia/Pacific beach peak; S-hemisphere ski (NZ/AUS/Chile/Argentina) out of season; S-hemisphere beach (Australia, Brazil, S. Africa) in summer.

## Data health score: 94/100 (unchanged)
Deduction: venues with sparse tags (~225/404 have ≤2 tags, −4); cosmetic (−2). The stored prompt (182 venues, 12 categories, hiking gear) is stale: catalog is skiing + beach only; GEAR_ITEMS intentionally absent (Amazon cut for v1). Venues carry no description field, so description-length checks don't apply.

## Category breakdown (eval-counted)
| Category | Count | Status |
|---|---|---|
| Skiing | 134 | OK |
| Beach | 270 | OK |
| **Total** | **404** | no stub categories |

## Gear items
None by design. Nothing to paste.

## 5 new venue objects (the same 5 reported 12-18/12-19 are STILL not added to app.jsx — all IDs still absent; re-validated: none duplicate an existing id/title, all APs exist in AP_CONTINENT + BASE_PRICES)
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
Third day running the same 5 venues sit unapplied. Photos are `PHOTO_TODO`, which is the real blocker (catalog policy needs a verified real photo), so a fresh report adds nothing until someone applies them or supplies photos. Recommend Jack either run `scripts/photos-fetch.mjs` (needs `UNSPLASH_KEY`) for these 5 plus the tag backfill, or tell this agent to stop proposing venues. Content is otherwise a no-change day.
