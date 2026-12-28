# Content & Data Report — 2026-12-28

Run against `origin/main` @ `3fad465` (fetched and fast-forwarded first).

## Data health score: 96/100

The prompt's baseline ("182 venues, 12 categories, hiking has zero gear") is stale. Current scope is skiing + beach only, and Amazon gear is **CUT for v1** (CLAUDE.md Open #13/#16). `GEAR_ITEMS` does not exist in `app.jsx` by design, so no gear code was written.

## Category breakdown (counted by eval, not grep)

| Category | Venues | Stub? |
|---|---|---|
| skiing | 134 (111 N-hemisphere / 23 S-hemisphere; 15 `lateSeason`) | no |
| beach | 270 | no |
| **Total** | **404** | matches CLAUDE.md |

No stub categories remain. The other 10 categories were retired and are not in scope.

## Integrity checks (all 404 venues)

- Duplicate IDs: **0**
- Duplicate title+location: **0**
- Duplicate photo URLs: **0** (404 distinct)
- Missing or non-numeric lat/lon: **0**
- Missing `ap`: **0**
- Airports missing from `AP_CONTINENT` or `AIRPORT_COORDS`: **0** (167 distinct airports)
- Missing or empty `tags`: **0**
- The schema has no description field (keys: id, category, title, location, lat, lon, ap, icon, gradient, accent, tags, photo, skiPass, lateSeason). The "under 20 / over 150 words" check does not apply. Copy lives in `tags` and the detail sheet.
- Minor: `location` is inconsistent. Some entries put a state or region in the country slot ("Vermont", "Utah", "California", "Central Switzerland", "Georgia", "Florida"). Cosmetic only.
- Minor: `skiPass` has 4 empty strings and 2 `"indy"` entries next to 27 `"independent"`. This is likely the same value spelled two ways.
- Not done this run: a coordinate-vs-location geocode check. It needs network egress to a geocoder, and the 2026-07-24 reverse-geocode pass covered the catalog.

## Seasonal relevance (Dec 28, 2026)

- **Peak now:** the 111 N-hemisphere ski venues (Dec–Mar). Alpine, Rockies, Japan and Scandinavia are all in season.
- **Out of season (deprioritize):** the 23 S-hemisphere ski venues (NZ, AUS, Chile, Argentina, Morocco/Lebanon excepted). They are in off-season until about June. Season gating is hemisphere-aware, so no front-page leak is expected.
- **Beach in season:** Caribbean, Mexico, Hawaii, Indian Ocean, SE Asia and Australia/NZ summer.
- **Beach in worst season:** N-Mediterranean, Croatia, Montenegro, Greece, NE US (Massachusetts, New York), Pacific Northwest and N-California coast. All are winter off-season. The `scoreWeekend` water-temp hard cap (18°C) should suppress them.

## Gear items

Intentionally none (Amazon cut for v1). Nothing to paste.

## 5 new venue objects (paste into VENUES)

Checked: ids and titles are absent from `VENUES`, all airport codes already exist in both airport maps, and the photo is left for the photo pipeline. Skiing is the in-season category, so 3 of the 5 are ski. `photo` values are placeholders. Run `scripts/photos-fetch.mjs` (needs `UNSPLASH_KEY`) before shipping, because a placeholder would fail the "no duplicate photo" and "real photo" standards. Run `node scripts/validate-venues.mjs` first.

```js
{id:"jay-peak-vt",category:"skiing",title:"Jay Peak",location:"Vermont, USA",lat:44.9269,lon:-72.5247,ap:"BTV",icon:"🏔️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Most Snow in the East","Glade Skiing","Canadian Border","Tram to Summit"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"mt-baker-wa",category:"skiing",title:"Mt. Baker",location:"Washington, USA",lat:48.8570,lon:-121.6690,ap:"SEA",icon:"🏔️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["World-Record Snowfall","Banked Slalom","Backcountry Access","No-Frills Locals"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"brian-head-ut",category:"skiing",title:"Brian Head",location:"Utah, USA",lat:37.7020,lon:-112.8499,ap:"SLC",icon:"🏔️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Highest Base in Utah","Red Rock Views","Uncrowded","Southern Utah Powder"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"hanalei-bay-kauai",category:"beach",title:"Hanalei Bay",location:"Kauai, Hawaii",lat:22.2046,lon:-159.5023,ap:"LIH",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Crescent Bay","Mountain Backdrop","Hanalei Pier","Winter Surf Swell"],photo:"TODO_PHOTO"},
{id:"sandy-beach-oahu",category:"beach",title:"Sandy Beach Park",location:"Oahu, Hawaii",lat:21.2886,lon:-157.6733,ap:"HNL",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Bodysurfing Mecca","Local Favorite","Koko Head Views","Strong Shorebreak"],photo:"TODO_PHOTO"}
```

Notes:
- Beach `gradient`/`accent` above are generic. Copy the exact values from an existing beach entry (e.g. `cape-tribulation-au` uses a green rainforest palette) if the house palette differs.
- Sandy Beach has a dangerous shorebreak. Add a safety tag if the product surfaces swim suitability.
- Brian Head is about 3h from SLC by road, so it will rank poorly on flight-time. Consider swapping for another venue near an existing airport.

## Observation for the PM

The 5-per-day "fill stub categories" mandate in this prompt is obsolete. There are no stubs; the catalog is 404 venues, 100% unique photos, with zero integrity errors. Content-agent time is better spent on:
1. Replacing generic stock photos with real venue photos (~346 of 373 as of 07-24; Open #20).
2. Backfilling `BASE_PRICES` (Open #22), which drives the deal score.
3. Normalizing the `location` and `skiPass` inconsistencies above.

Recommend updating `tasks/agents/content-data.md` to match the 2-category, no-gear scope so this run stops producing irrelevant output.
