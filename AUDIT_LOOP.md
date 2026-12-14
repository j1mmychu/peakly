# Audit loop — build 20261214b

Independent re-audit follow-up after PR #28. One branch. Not merged.
Playwright/Chromium, iPhone widths 390×844 and 430×844, home airport LAX, web bundle from `scripts/build-ios.mjs`. Screenshots: `/tmp/peakly-loop/iter1/` (`390-feed.png`, `390-ikon.png`, `390-sheet.png`, `390-mammoth.png`, and the 430 set).

Pass tags were checked against the 2026-27 Ikon Pass destination list (ikonpass.com), the Epic Pass resort list (epicpass.com), the Mountain Collective 2026-27 announcement (27 resorts), and the Indy Pass 2026-27 list. Snow inches are not invented: the card says "Base: no report" until a resort report is cached.

## Iteration 1

Verified in the browser. No page errors. `./sw.js` did not 404 (the old `/peakly/sw.js` registration is gone, and the native app skips registration).

| | count |
|---|---|
| Fixed this iteration | 16 |
| Still broken | 8 |
| New bugs | 3 |
| Regressions | 1 |

### Fixed

- **#7** "Flight pricing isn't live yet" renders only when `flight.live !== true`. A live fare that is not a Fri–Mon trip says the fare is on the card and is not mixed into the score.
- **#18** Category pills are on their own row. At 390 and 430, All / Skiing / Beach are fully inside the viewport (right edges 59 / 136 / 213). Photo chips sit `right: 116` so they clear the share, alert, and save buttons, and they wrap instead of drawing through those buttons. The map button moved to the left so it no longer covers the right-hand card.
- **#20** Service worker registers at `./sw.js`. No 404 on launch of the built bundle. Capacitor still skips the worker.
- **#21 (partial)** Every scored card carries an explicit range (`Fri Dec 18 – Mon Dec 21` style) from the weekend that was scored. See "still broken": the header and the card can name different weekends.
- **#31** Ikon filter applies to the hero pool and the grid. With Ikon on, the first screen was Kitzbühel (Ikon). Mt Hood Meadows and Whistler were not in that view.
- **#32 (partial)** Wrong tags from the re-audit are corrected, and a full pass over the 134 ski resorts against the 2026-27 lists changed the ones that disagreed: Alyeska, Appi Kogen, Madarao, Thredbo, Mt Hutt, Mt Buller, St. Moritz → Ikon; Rusutsu, Courchevel, Zell am See, Lech/Zürs, St. Anton, Saalbach, Falls Creek, Mt Hotham → Epic; Sugar Bowl → Mountain Collective; Mt Shasta → Indy; Big White and Engelberg → no major pass. Resorts on both Ikon and Mountain Collective keep Ikon as the primary tag and also match the Collective filter (Alta, Jackson, Snowbasin, Sun Valley, Taos, Aspen, Snowbird, Big Sky, Chamonix, Niseko, Revelstoke, Sunday River, Sugarloaf, Sun Peaks, Lake Louise, Valle Nevado, Remarkables, Coronet Peak, Mt Buller, Grand Targhee, Sugar Bowl).
- **#33 (code)** Mammoth is Bishop (BIH) with no scheduled-flight offer. MMH and BIH are in `NO_SCHEDULED_AIRPORTS`. The card and the detail button show drive hours instead of an Aviasales link. The browser run did not reach that card (see N1).
- **#35** A live fare that is not Fri–Mon is labeled with the weekday span and the night count (`Mon–Thu round trip · N nights`), not as a plain round trip.
- **#36** Map pins and list badges both use `getGoVerdict(conditionScore)` on the same filtered listings.
- **#39** December ski estimates use a 2.6× seasonal multiplier (January–March 1.7×). Estimates stay labeled "estimate".
- **#40 / C4 (partial)** Header has This weekend / Next weekend plus Depart and Return date inputs. Fares and hotel check-in/out follow those dates. Scores still come from the two-weekend picker (see still broken).
- **C5** Onboarding asks for a ski pass (Ikon / Epic / Indy / Mountain Collective / none), the choice is skippable, it is saved on the profile, and it becomes the default Explore filter. Ikon Base and Session blackout dates (Dec 26–30 2026, Jan 16–17 2027, Feb 13–14 2027) show on an Ikon resort when the trip overlaps them, labeled as Base/Session blackouts, not full-pass blackouts.
- **Search sheet** opens from "Search venues". Budget, Max flight time, and Vibe are in the sheet. Vibe runs `scoreVibeMatch` and lists matches. Hotels links append `checkin` and `checkout`.

### Still broken

- **#4** The server prefers the requested depart/return and flags `exact: false` with the dates it actually found. It can still return a different trip when Travelpayouts has no exact Fri–Mon fare. The client prints those dates. Not re-proven against the live VPS, which does not have this `proxy.js` until it is copied and restarted.
- **#8 / #30 / #38 / C1** Thin-snow and lifts-open caps run only when a resort report supplies `reportedBaseIn` or lift counts. There is no resort-report feed yet, so every mountain says "Base: no report" and the caps do not fire. Open-Meteo depth is not shown as base. A closed mountain can still rank high.
- **#9** Live fare coverage was not raised. The first paint is the labeled estimate; live fares are one try, 4s, six at a time. Travelpayouts cache sparsity is unchanged.
- **#12** Calendar `found_at` is `new Date().toISOString()` in `server/proxy.js`. The live VPS still runs the old file, so the one-hour-ahead stamp remains in production until deploy.
- **#21** Header computed "This weekend · Fri, Dec 18 → Sun, Dec 20" while the card score was labeled "Fri Dec 25 – Mon Dec 28". `scoreWeekend` still picks the better of two weekends, so the number and the header are not the same trip.
- **#24 / #25** Hero still has a confidence line ("Forecast still firming up" / "5-day forecast — may shift") in addition to the date range. Not removed this iteration.
- **#34** Not re-timed against the live API from this sandbox (browser calls to the API are blocked by CORS on `127.0.0.1`). Estimates are on the card immediately (`farePending: false`).
- **#37** "Checking conditions…" is still the label until a forecast arrives. `wxGaveUp` flips it to "Conditions unavailable" after 8s. The 2.5s screenshot still showed the loading label, which is expected. Not held to 13s in this run.

### New bugs

- **N1** Applying the search sheet writes `search.fromAirport` onto the profile. The sheet is not seeded with the airport chosen in onboarding, so Apply clears LAX. The feed then says "Pick a home airport" and "Set airport".
- **N2** The hero is filtered by category and pass only. A destination search for Mammoth left Kitzbühel in the hero.
- **N3** The header weekend ends on Sunday (the 7-day index clamp). The product window is Fri–Mon.

### Regressions

- **R1** N1 undoes the onboarding airport for anyone who opens Plan a trip and taps Show. Email-only sign-up, push alert copy, and the Get Started airport requirement itself still hold (Get Started stayed disabled until LAX was tapped).

## Iteration 2

Re-ran the LA shopper path after the iteration 1 findings. Viewport 390×844. No page errors.

| | count |
|---|---|
| Fixed this iteration | 5 |
| Still broken | 6 |
| New bugs | 0 |
| Regressions | 0 |

### Fixed

- **N1 / R1** Plan a trip no longer clears the home airport when Flying from is blank. The search state picks up the airport chosen in onboarding. After Apply, fares still say "from Los Angeles".
- **N2** The hero uses the same `applyFilters` result as the grid (destination, budget, max flight, pass). Searching Mammoth shows Mammoth Mountain, not Kitzbühel.
- **N3 / #21** With "This weekend" selected, the scorer uses that weekend only. Header and card both read `Fri Dec 18 – Mon Dec 21`.
- **#33** Mammoth from LAX shows `Drive · 5h` and does not offer a Flights button. Condition line is `Base: no report`, not a fake base depth. The 8-hour cap keeps it (the drive is about 5 hours).
- **#24 / #25** The medium-confidence chip now names the dates (`Fri Dec 18 – Mon Dec 21 · forecast can still shift`) instead of a dateless "Forecast still firming up" / "5-day forecast — may shift".
- Empty grid copy no longer says nothing is within 8 hours when the hero is that match. The count says "1 spot".

### Still broken

- **#4 / #12** Server date matching and `found_at` are in `server/proxy.js` and are not on the VPS until Jack copies the file and runs `pm2 restart peakly-proxy`.
- **#8 / #30 / #38 / C1** Still no resort snow report. Caps for thin snow and closed lifts do not run. A mountain can rank on the forecast alone.
- **#9** Live fare coverage is unchanged. Cards show a labeled estimate until a live fare arrives.
- **#34** First live fare was not timed against the production API from this sandbox (CORS blocks `127.0.0.1`).
- **#37** "Checking conditions…" remains until the forecast returns, then "Conditions unavailable" after 8 seconds if it never does. Not left on the loading label at 13 seconds in code; not held on screen for 13 seconds in this run.

### Checked, not broken

- Alerts tab does not promise email. Templates are push-style condition alerts. Get Started stays disabled until an airport is chosen.
- Search sheet still opens with Budget, Max flight time, and Vibe.

## Iteration 3

Returning LAX user (onboarding already done), 390×844. No page errors. The splash no longer states a fake fare or temperature.

| | count |
|---|---|
| Fixed this iteration | 4 |
| Still broken | 5 |
| New bugs | 0 |
| Regressions | 0 |

### Fixed

- **Splash** The loading lines were invented conditions and fares (Mykonos 28° and $190 from LHR, Niseko $487, Chamonix $312). They now describe the product and do not state a price or a temperature.
- **Next weekend dates** "Next weekend" had rendered Thu Dec 24 – Sun Dec 27 because the label followed the first forecast day. It now uses the Friday after the coming one: Fri Dec 25 – Mon Dec 28. This weekend stays Fri Dec 18 – Mon Dec 21. A custom depart of Dec 28 labels Mon Dec 28 – Thu Dec 31.
- **#39** December ski estimates now include the 2.6× holiday multiplier. `getFlightDeal` was pricing from the airport code only, so the multiplier never ran. LAX→Redmond (Mt Bachelor) shows `~$468 estimate`, not the $180 annual mean. It is still labeled an estimate.
- **Alta and Jackson Hole** Both show `Base: no report`, a labeled estimate from Los Angeles, and the Fri Dec 18 – Mon Dec 21 window. Neither offers a fake base depth.

### Still broken

- **#30 / #8 / #38 / C1** No resort-reported base, new snow, or lifts. The forecast snow is labeled "Forecast". Closed terrain is not in the score.
- **#4 / #12** In `server/proxy.js`, not on the VPS.
- **#9 / #34** Live coverage and the first-fare timer were not measured against production. The browser on this machine is blocked by CORS, and the cards show the estimate immediately.
- **#37** A just-filtered Bachelor card still said "Checking conditions…" while the estimate was already up. That is the in-flight state, not a 13-second stall. It becomes "Conditions unavailable" if the forecast never arrives.

### Checked

- Map view mounted (Leaflet drew the pins) with no page error.
- Pass counts on the ski row: Ikon 46, Epic 44, Indy 2, Collective 21, None 38. Collective includes resorts that are on both Ikon and Mountain Collective.

## Iteration 4

390×844, returning LAX user, fresh web build. No page errors.

| | count |
|---|---|
| Fixed this iteration | 1 |
| Still broken | 4 |
| New bugs | 0 |
| Regressions | 0 |

### Fixed / verified

- **Budget** Setting the sheet slider to $400 applies a `Max $400` chip. The prices on screen were $396, $224, $361, $378, $241, $258. None were over $400.
- **Hotels** The confirm step's Booking.com URL for the top card was `checkin=2026-12-18&checkout=2026-12-21` (the Fri–Mon window on the card). The flight button read `Flights · ~$988 estimate`.
- **#34 / #37** "Loading live prices…" was gone from the page text 5.5s after the feed mounted. Cards already showed labeled estimates. CORS on this machine blocks the production fare API, so a live upgrade was not observed here.
- **#30** OnTheSnow's Mammoth URL and Mammoth's own snow-report URL both returned 404. api.weather.gov returns a forecast point, not a resort base, lift count, or report date. Wiring that in would repeat the fake-base bug. The card stays on "Base: no report".

The hotel confirm button now carries `data-url` so the dates on the outbound link can be checked without leaving the app.

## Iteration 5

The TestFlight workflow on main (run 49184582380, Dec 13) failed in 9 seconds at `node scripts/asc.mjs self-test` with `Review notes are missing: Unsplash`. PR #28 had already switched the photo credit to Wikimedia Commons. The required phrase is now `Wikimedia`. After that change the same file was 4051 UTF-8 bytes, which the next line of the check would have rejected, so the short notes were tightened (the widget sentence came out, and the how-to no longer tells a reviewer to pick JFK). `node scripts/asc.mjs check-notes` and `node scripts/asc.mjs self-test` both pass. Notes are 3911 characters. The workflow was not dispatched. Signing, secrets, and App Store Connect were not changed.

A 430px confirmation click looked for a button named "Get Started" before an airport was selected. That button correctly reads "Pick a home airport" until one is chosen, then "Get Started". That is the onboarding rule from PR #28, not a new break.

| | count |
|---|---|
| Fixed this iteration | 1 |
| Still broken | 4 |
| New bugs | 0 |
| Regressions | 0 |

### Still broken, carried out of the loop

- **#30 / #8 / #38 / C1** No resort-reported snow. OnTheSnow and Mammoth's snow-report URLs 404. A weather-service point forecast is not a resort base or a lift count, so the card stays on "Base: no report" and the thin-snow and lifts-open caps do not run.
- **#4 / #12** Date matching and `found_at` are in `server/proxy.js`. They do nothing until that file is copied to the VPS and `pm2 restart peakly-proxy` is run.
- **#9** Live fare coverage was not raised. Estimates stay labeled.
- **#34** The first live fare was not timed on a phone. This sandbox cannot call the fare API from the page (CORS). Estimates are on the card immediately, and "Loading live prices…" was absent 5.5s after the feed mounted.




