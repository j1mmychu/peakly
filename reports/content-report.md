# Content & Data Report — 2026-12-31

Run against `origin/main` @ `0f9a6e0` (fetched first). Catalog unchanged: **404 venues** (134 ski / 270 beach), eval-counted.

## Data health score: 96/100

The prompt baseline (182 venues, 12 categories, hiking zero gear) is stale. Scope is ski + beach only. Amazon gear is CUT for v1 (CLAUDE.md #13/#16), so no GEAR_ITEMS code was written (`grep -c GEAR_ITEMS app.jsx` = 0). No stub categories.

## Integrity (all 404)
- Duplicate IDs 0; duplicate photo URLs 0; duplicate title+location 0.
- Missing/invalid lat/lon 0; missing `ap` 0; missing tags 0; every `ap` is in both `AP_CONTINENT` and `AIRPORT_COORDS`; every venue airport has a `BASE_PRICES` entry (Open #22 is closed in the data).
- Venues >300 km from their airport: 5, all plausible (Nevados de Chillán 395, Thredbo 386, Perisher 371, Perhentian 368, Sugarloaf 302). Not errors.
- Schema has no `description` or difficulty field, so the word-count and difficulty checks don't apply. Only `tags` (2+ each) carry content.
- Photos: not checked for dead links (no network probe this run). ~346 are still generic stock (Open #20).

## Seasonal (today 2026-12-31)
- In season: 111 northern-hemisphere ski resorts. Beach: 69 southern-hemisphere beaches are in peak summer; 201 northern beaches are mostly shoulder or off-season, except tropical and year-round places.
- Off-season: all 23 southern-hemisphere ski venues (Remarkables, Portillo, Thredbo, Perisher, Cardrona, Mt Hutt, Valle Nevado and the rest) are closed until about June. The scoring season gates should keep them off the front page. Spot-check that none surface.

## Gear gaps
None to fix. Amazon is cut, and there are no live gear modules to audit.

## 5 new venues (paste-ready, all unique IDs, airports already in both maps)
Targets the Alps gap (Mayrhofen, Sölden, Laax, Kaprun are absent from the catalog) plus Kauai. `photo` is a placeholder. Source real photos via `scripts/photos-fetch.mjs` before paste. Run `node scripts/validate-venues.mjs` first.

```js
{id:"mayrhofen-at",category:"skiing",title:"Mayrhofen",location:"Zillertal, Tyrol, Austria",lat:47.1655,lon:11.8572,ap:"INN",icon:"⛷️",gradient:"linear-gradient(160deg,#0e1630,#1e3272,#2e5eb4)",accent:"#6ea0d4",tags:["Zillertal Arena","Hintertux Glacier Nearby","Après-Ski"],photo:"TODO-photo",skiPass:"none"},
{id:"soelden-at",category:"skiing",title:"Sölden",location:"Ötztal, Tyrol, Austria",lat:46.9656,lon:11.0078,ap:"INN",icon:"⛷️",gradient:"linear-gradient(160deg,#0e1630,#1e3272,#2e5eb4)",accent:"#6ea0d4",tags:["Glacier Skiing","3,000m+ Lifts","Early Season"],photo:"TODO-photo",skiPass:"none",lateSeason:true},
{id:"laax-ch",category:"skiing",title:"Laax",location:"Graubünden, Switzerland",lat:46.8056,lon:9.2588,ap:"ZRH",icon:"⛷️",gradient:"linear-gradient(160deg,#0e1630,#1e3272,#2e5eb4)",accent:"#6ea0d4",tags:["Freestyle Park","Glacier Access","Flims-Laax-Falera"],photo:"TODO-photo",skiPass:"none"},
{id:"kaprun-at",category:"skiing",title:"Kaprun – Kitzsteinhorn",location:"Salzburgerland, Austria",lat:47.1928,lon:12.6881,ap:"SZG",icon:"⛷️",gradient:"linear-gradient(160deg,#0e1630,#1e3272,#2e5eb4)",accent:"#6ea0d4",tags:["Glacier Skiing","Year-Round Snow","Zell am See Region"],photo:"TODO-photo",skiPass:"none",lateSeason:true},
{id:"hanalei-bay-kauai",category:"beach",title:"Hanalei Bay",location:"Kauai, Hawaii",lat:22.2036,lon:-159.5019,ap:"LIH",icon:"🏖️",gradient:"linear-gradient(160deg,#002244,#004488,#0077cc)",accent:"#33bbff",tags:["Mountain Backdrop","Calm Summer Bay","Pier Sunsets"],photo:"TODO-photo"}
```
Check `skiPass` values against existing entries ("ikon"/"epic"/other) before paste. Verify the Kaprun coordinates (Kitzsteinhorn base) and drop `lateSeason` on Sölden or Kaprun if that is unwanted.

## PM observation
Catalog data is clean. The remaining content gaps are photo accuracy (about 346 generic photos) and the missing Austrian and Swiss resorts. Today is peak northern ski season, and four of the five picks above cover that gap. The southern-hemisphere ski venues need a visible off-season guard now that it's January.
