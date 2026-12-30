# Content & Data Report — 2026-12-30

Run against `origin/main` @ `d5693d9` (fetched and fast-forwarded first). Catalog is unchanged since 2026-12-29.

## Data health score: 96/100

The prompt's baseline ("182 venues, 12 categories, hiking has zero gear") is stale. Scope is skiing + beach only, and Amazon gear is **CUT for v1** (CLAUDE.md Open #13/#16), so no gear code was written.

## Category breakdown (eval-counted)

| Category | Venues | Stub? |
|---|---|---|
| skiing | 134 | no |
| beach | 270 | no |
| **Total** | **404** | matches CLAUDE.md |

## Integrity checks (all 404 venues)

- Duplicate IDs: **0**. Duplicate photo URLs: **0**. Duplicate title+location: **0**.
- Missing/non-numeric lat/lon, `ap`, or `tags`: **0**.
- Airports missing from `AIRPORT_COORDS` or `AP_CONTINENT`: **0**. 167 distinct airports; all present in `BASE_PRICES`.
- No `description` field exists in the schema, so the word-count check is N/A.
- Open nits (unchanged): `skiPass` is `"indy"` on `mthood` and `""` on `mount-shasta-ski-s26`, next to `"independent"` elsewhere.
- Not run: geocoder coordinate check (no egress to a geocoder; the 2026-07-24 reverse-geocode pass covered the catalog).

## Seasonal relevance (Dec 30, 2026)

- In season: N-hemisphere ski (Dec–Mar peak); Caribbean, Mexico, Hawaii, Indian Ocean, SE Asia, Australia beaches.
- Out of season: S-hemisphere ski (until ~June); N-Mediterranean, Pacific NW, NE US beaches. Scoring gates both (hemisphere-aware season check, 18°C water cap).

## Gear items

Intentionally none (Amazon cut for v1).

## 5 new venue objects

All ids and titles verified absent from `VENUES`; airports (BTV, DEN, OGG, LIH) exist in `AIRPORT_COORDS` and `AP_CONTINENT`. `photo` is a placeholder: run `scripts/photos-fetch.mjs` (needs `UNSPLASH_KEY`), then `node scripts/validate-venues.mjs`.

Correction to the 2026-12-29 report: its `kaanapali-beach-maui` proposal duplicates an existing "Ka'anapali" entry (apostrophe spelling). Do not paste that one. Its other four (Whiteface, Smugglers' Notch, Napili Bay, Waikiki) are still absent and valid.

```js
{id:"bolton-valley-vt",category:"skiing",title:"Bolton Valley",location:"Vermont, USA",lat:44.4220,lon:-72.8550,ap:"BTV",icon:"⛷️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Night Skiing","Backcountry Access","Tree Runs","Close to Burlington"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"loveland-co",category:"skiing",title:"Loveland Ski Area",location:"Colorado, USA",lat:39.6800,lon:-105.8979,ap:"DEN",icon:"⛷️",gradient:"linear-gradient(160deg,#1a3a5c,#2e6bbf,#6db3f2)",accent:"#6db3f2",tags:["Continental Divide","Quick from Denver","Uncrowded","Snow Reliable"],photo:"TODO_PHOTO",skiPass:"independent"},
{id:"napili-bay-maui",category:"beach",title:"Napili Bay",location:"Maui, Hawaii",lat:20.9967,lon:-156.6684,ap:"OGG",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Sea Turtles","Snorkeling","Sheltered Cove","Golden Sand"],photo:"TODO_PHOTO"},
{id:"anini-beach-kauai",category:"beach",title:"Anini Beach",location:"Kauai, Hawaii",lat:22.2257,lon:-159.4476,ap:"LIH",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Calm Lagoon","Reef Protected","Windsurfing","Quiet North Shore"],photo:"TODO_PHOTO"},
{id:"keie-beach-kauai",category:"beach",title:"Ke'e Beach",location:"Kauai, Hawaii",lat:22.2201,lon:-159.5857,ap:"LIH",icon:"🏖️",gradient:"linear-gradient(160deg,#0a3a4a,#1a7a8a,#4ac0c8)",accent:"#4ac0c8",tags:["Na Pali Gateway","Snorkeling","Lagoon","Scenic Trailhead"],photo:"TODO_PHOTO"}
```

Notes: Bolton Valley and Loveland are drive-from-airport resorts (BTV ~45 min, DEN ~1h15), so flight-time ranking slightly overstates convenience. Ke'e is usually calm only in summer; winter north-shore swell closes it, so the scorer's season gating should downweight it in Dec–Mar. Gradients copy house values from existing entries.

## Observation for the PM

No stubs and zero integrity errors, so the "5 venues a day for stub categories" mandate is obsolete. Three days of proposed venues are still unpasted and unphotographed (about 13 pending), and one earlier proposal was already a near-duplicate. Further additions have no value until the photo pipeline runs (Open #20, ~346 generic photos). Recommend updating `tasks/agents/content-data.md` to the 2-category, no-gear scope.
