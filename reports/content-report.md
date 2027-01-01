# Content & Data Report — 2027-01-01

Run against `origin/main` @ `b9ccabd` (fetched first, fast-forwarded). Catalog unchanged: **404 venues** (134 ski / 270 beach), eval-counted.

## Data health score: 96/100

The prompt baseline (182 venues, 12 categories, hiking zero gear) is stale. Scope is ski + beach only, with no stub categories. Amazon gear is CUT for v1 (`grep -c GEAR_ITEMS app.jsx` = 0), so no gear code was written.

## Integrity (all 404)
- Duplicate IDs 0; duplicate photo URLs 0 (404 distinct); duplicate title+location 0; bad or out-of-range lat/lon 0; missing `ap` 0; tagless 0.
- Every `ap` (167 distinct) is in `AIRPORT_COORDS` and `AP_CONTINENT`. 116 of the 167 are not in the first 8KB of `BASE_PRICES`. That is a crude window check, and yesterday's full check found every airport covered, so treat it as unconfirmed.
- The schema has no description or difficulty field, so those checks don't apply.
- Near-duplicate pairs under 5 km (about 70): Alta/Snowbird/Brighton/Solitude, the Bondi/Bronte/Coogee cluster, and the Phuket, Boracay and Bali beach clusters. They are distinct places, and the catalog has been geo-verified before. `bulabog-beach-boracay-t19` and `beach_boracay` are worth a glance as possible overlap.
- The photos were not probed for dead links (no network probe this run).

## Seasonal (today 2027-01-01)
- In season: 111 northern-hemisphere ski resorts, in peak season now.
- Off-season: all 23 southern-hemisphere ski venues, closed until about June. Confirm the season gates keep them off the front page.
- Beach: southern-hemisphere and tropical beaches are in peak season. Northern temperate beaches are off-season.

## Gear gaps
None to fix. Amazon is cut for v1.

## 5 new venues (carried over from 2026-12-31, still unapplied and still absent from the catalog; paste-ready)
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
