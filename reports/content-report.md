# Content & Data Report — 2026-12-29

Run against `origin/main` @ `a024998` (fetched and fast-forwarded first).

## Data health score: 96/100

The prompt's baseline ("182 venues, 12 categories, hiking has zero gear") is stale. Scope is skiing + beach only, and Amazon gear is **CUT for v1** (CLAUDE.md Open #13/#16). `GEAR_ITEMS` does not exist by design, so no gear code was written. Catalog is unchanged since the 2026-12-28 report.

## Category breakdown (eval-counted)

| Category | Venues | Stub? |
|---|---|---|
| skiing | 134 | no |
| beach | 270 | no |
| **Total** | **404** | matches CLAUDE.md |

## Integrity checks (all 404 venues)

- Duplicate IDs: **0**. Duplicate photo URLs: **0**.
- Missing lat/lon, `ap`, or `tags`: **0**.
- Airports missing from `AIRPORT_COORDS`: **0**.
- No `description` field exists in the schema (keys: id, category, title, location, lat, lon, ap, icon, gradient, accent, tags, photo, skiPass, lateSeason), so the word-count check is N/A.
- Open nits (unchanged): `skiPass` has `"indy"` on `mthood` and `""` on `mount-shasta-ski-s26`, next to `"independent"` elsewhere. `location` mixes states and countries in the country slot.
- Not run: geocoder coordinate check (no egress to a geocoder; the 2026-07-24 reverse-geocode pass covered the catalog).

## Seasonal relevance (Dec 29, 2026)

- In season: all N-hemisphere ski venues (Dec–Mar peak); Caribbean, Mexico, Hawaii, Indian Ocean, SE Asia, and Australia beaches.
- Out of season: S-hemisphere ski venues (until ~June); N-Mediterranean, Pacific NW, and NE US beaches. Scoring gates both (hemisphere-aware season check, 18°C water cap).

## Gear items

Intentionally none (Amazon cut for v1).

## 5 new venue objects

Yesterday's 5 (Jay Peak, Mt. Baker, Brian Head, Hanalei Bay, Sandy Beach) are still not in `VENUES`; they remain valid. These 5 are additional, with ids and titles absent from the catalog. All airports (BTV, OGG, HNL) exist in both airport maps. `photo` is a placeholder: run `scripts/photos-fetch.mjs` (needs `UNSPLASH_KEY`), then `node scripts/validate-venues.mjs`.

```js
{id:"whiteface-ny",category:"skiing",title:"Whiteface Mountain",location:"New York, USA",lat:44.3659,lon:-73.9026,ap:"BTV",icon:"🏔️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Olympic Vertical","Steepest in the East","Lake Placid","Icy Classics"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"smugglers-notch-vt",category:"skiing",title:"Smugglers' Notch",location:"Vermont, USA",lat:44.5885,lon:-72.7906,ap:"BTV",icon:"🏔️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Family Favorite","Three Mountains","Tree Skiing","Snow Reliable"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"kaanapali-beach-maui",category:"beach",title:"Kaanapali Beach",location:"Maui, Hawaii",lat:20.9261,lon:-156.6957,ap:"OGG",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Black Rock Cliff Dive","Whale Watching","Sunset Strolls","Calm Water"],photo:"TODO_PHOTO"},
{id:"napili-bay-maui",category:"beach",title:"Napili Bay",location:"Maui, Hawaii",lat:20.9967,lon:-156.6684,ap:"OGG",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Sea Turtles","Snorkeling","Sheltered Cove","Golden Sand"],photo:"TODO_PHOTO"},
{id:"waikiki-beach-oahu",category:"beach",title:"Waikiki Beach",location:"Oahu, Hawaii",lat:21.2766,lon:-157.8275,ap:"HNL",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Learn to Surf","Diamond Head Views","City Beach","Walkable"],photo:"TODO_PHOTO"}
```

Note: Whiteface is ~1.5h from BTV by road, so flight-time ranking may overstate convenience. Gradient/accent for beaches are generic; copy house values from an existing beach entry if they differ.

## Observation for the PM

The "fill stub categories with 5 venues a day" mandate is obsolete: no stubs, zero integrity errors. Two days of proposed venues are still unpasted and unphotographed, so more additions have no value until the photo pipeline runs (Open #20, ~346 generic photos). Recommend updating `tasks/agents/content-data.md` to the 2-category, no-gear scope.
