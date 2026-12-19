# Daily Content Report — 2026-12-19

**Run:** 2026-12-19 15:09 UTC (automated). Verified against fresh `git fetch` (origin/main `d6bf479`). Catalog unchanged from 12-18: 404 venues (134 ski / 270 beach), 0 dup ids, 0 dup photos, 225 venues ≤2 tags, 0 invalid IATA, all airports in AP_CONTINENT.
**Season:** N-hemisphere peak ski (Christmas week); Caribbean/SE Asia/Pacific tropical peak; S-hemisphere summer.

## Data health score: 94/100 (unchanged)
Deduction: 225/404 venues have ≤2 tags (−4); minor cosmetic (−2). Note: the stored prompt (182 venues, 12 categories, hiking gear) is stale. Catalog is skiing + beach only since 2026-05-03; GEAR_ITEMS intentionally absent (Amazon cut for v1).

## Category breakdown (eval-counted)
| Category | Count | Status |
|---|---|---|
| Skiing | 134 | OK |
| Beach | 270 | OK |
| **Total** | **404** | no stub categories |

## Integrity (eval of VENUES)
- Duplicate IDs: 0. Duplicate photo URLs: 0 (max reuse 1×).
- Missing lat/lon, ap, tags, photo: 0. Venues carry no `desc` field (data model is title/location/tags), so the prompt's description-length checks don't apply.
- ≤2 tags: 225 — still the main content-quality gap.
- Seasonality: ski venues in season N-hemisphere now; S-hemisphere ski (NZ/AUS/Chile/Argentina) is out of season and should rank low. The 15 `lateSeason` flags are unchanged.

## Gear items
None by design (v1 cut). Nothing to paste.

## 5 new venue objects (the same 5 reported 12-18 are STILL not added to app.jsx — all IDs still absent; re-validated: none duplicate an existing id/title, all APs exist in AP_CONTINENT + BASE_PRICES)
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
Two days running, content has produced paste-ready venues that nobody applies, and the tag gap (225 venues ≤2 tags) feeds search/filter quality. A single 30-min batch (apply these 5 plus a tag backfill for the top ~50 venues) would do more than another report. Also: ~346 venues still show generic stock photos (Open #20).
