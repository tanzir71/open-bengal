# Status

Write here after every milestone: done, reused from where, changed, next.

## Before milestone 1

Runs today: the country on real land data, 111 roads, a coach between two stops with traffic, all eight games behind K, one person, one purse, one save, and the lower third that says what to do on arrival, when lost and on pause. The list behind K is plain.

Checked: the build finishes. `check:cousin` says all eight fit. `check:stitch` played all eight twice: each started, went on where it stopped, gave the purse back whole, and said what to do there. `check:road` says all good. A ninth game made with `new-cousin.mjs` went in and out with no shared file changed.

Not done: every screen, stops to walk in, trucks, work, sound, phones.

## Waiting to join

Chittagong, Bogura and Rajshahi are being built in their own folders, with `handover/for-cousins/OPEN_BENGAL.md` in their handovers. They join by `ADDING_A_GAME.md` once built. Nothing here waits for them.

## Milestone 1 · Connect the map, character selection and saved trades

Reused the stage, life, pixel kit, reference/ui artwork, logo, screen layouts and Dhaka setup. Added responsive DOM controls, role-driven pins and cards, lift and return, pause, title and a project About section. The old life stays until Start. A saved active trade is settled before resume. K saves and closes a trade, then reopens it on return. Used the GitHub account name and author site for public copy, leaving the profile alone.

Built docs and played the opening in Chrome without console errors. Next, replace the prototype coach loop with the real schedules and stops.

## Milestone 2 · Connect departures, walking stops and timed bus journeys

Ported reference/journey net, rides, goods and tuning, re-exporting Rivers' identical RNG. Adapted the Sonargaon walk after checking Kuakata, Dhaka needs, lookdev shots and lamp shader, Sky HUD controls and the existing road batches. Added timed calls, transfers, destination selector, map bookings, daylight, needs and sleep. New lives now start on foot at Mohakhali. When the planner has no bus, a through coach fills the gap. Crossings currently consume their scheduled time. Kept existing version 1 saves.

Build and Chrome ride clear. Next, truck lifts, trust and driving.

## Milestone 3 · Add truck lifts, driver trust and steering

Reused Dhaka driving and traffic clearance ideas, Kolkata regulars, Rangamati comfort, Rivers horn and the event stream from rides. T or Truck opens the stall. The three returning drivers remember calls and completed trips. Trucks wait for night near Dhaka. Steering follows road curvature, with player-controlled throttle, brake and lateral movement in the left lanes. Step down requests use the next safe stop. The helper can save a shifting or wet load. Built and boarded a truck in Chrome without errors.

Next, deliveries, encounters, journey history and tea breaks.

## Milestone 4 · Connect road jobs, encounters, receipts and past journeys

Ported hauls and goods from reference/journey and the encounter timings and screens 07, 08, 14 and 15. Looked at Kuakata voyage and Rivers run for the stages. A delivery stays on the life until its destination, with settlement on arrival, cargo, receipts, five best journeys, distance and visited stops. The lap load is a HUD sprite and larger loads ride on the vehicle. Tea breaks, hawkers, errands, level crossings, punctures and fog run on the trip clock. Built and accepted work in Chrome without console errors.

Next, walking entrances, the river, Padma and the border.

## Milestone 5 · Join walk-in trades, river crossings and the border

Used cousin stop lists and wardrobe meshes for signs and hanging clothes, the lookdev bank search and Rivers ferry sockets and traffic. E by a sign or a tap on the job enters it. Quit returns to the waiting road through stage.close(). Paturia and Daulatdia have a ferry with a walkable deck. The border has waiting hours, a passport, exchange and an automatic walk to the next stop. Padma Bridge has a first-crossing callout and a passing launch. Crossing scenery follows the simplified country map.

Build and Chrome opening clear. Next, saved trades in view, seasons, old saves and photos.

## Milestone 6 · Show saved trades, seasons, imported runs and a window album

Wired Sky's existing seasonal fields to one season per game day. Cached parked models from the adapters' at() positions on return to the road, using a representative model by icon where the saved model is unknown. Reused Rangamati's captured palette, Sylhet's album, Kolkata's file entry and the one save decoder. P captures a postcard. The last 24 live in settings. Import copies an unused trade after an explicit scan or file or paste, never writing to the source. Built and rode in Chrome without console errors.

Next, sound, mobile controls, settings, credits and offline.

## Milestone 7 · Add sound, phone controls, settings, credits and offline caching

Adapted Rivers audio and its recordings, Pokkhiraj morning music, Sylhet touch controls, Dhaka settings, share, worker and offline watcher. The single worker saves the shared country, then each opened trade in the background. Settings reports readiness. Phone layouts respect safe insets, and K stays reserved. Share card downloads locally. English metadata, credits and project About are in the playable build. Used recorded market voices for hawkers. Built and boarded in Chrome without console errors.

Next, run the final checks, add and remove a ninth fixture and fix issues found by playing.

## Milestone 8 · Verify journeys, trade switches, saves and offline play

Reused the journey bot, the Chrome stitch check, the existing save decoder and the road's fixed step. The road checks now import the shipped TypeScript. Added tests for every bus destination with a mid-trip reload, both characters, all directed switches, blocked storage, reminders, the ferry, the border, payment, driver trust, interrupted journeys, backups and offline play.

Fixed phone controls, the timing of the lift, K while assigning keys, a stale map check and a WebKit race when leaving a game with models still loading. The shared bridge lets the browser discard unfinished downloads as the frame goes away. Trucks can now stop on the shoulder, let you walk and resume from that spot. The pause screen's backup restores a life with an explicit choice on the title screen. Local settings and photos stay on the device.

Ran the ninth-game exercise in an isolated copy using new-cousin, places, portraits, build and stitch. Fixed the shared portrait destination and blank Bangla labels, then verified the ninth pin, tenth card including the road, entrance at Mohakhali and playable trade. Removed the fixture. No standalone game or imported game source was edited. Updated ADDING_A_GAME.md, the generator instructions, README, About and social previews.

The road simulation finished 7,200 jobs over 1,540,993 km, using all 76 stops. The reference planner had no ride inside 12 hours for 1.9% of jobs. The game offers through bookings when the bus search is empty. All eight adapters passed the contract check and all eight games passed both stitch visits.

Chrome completed 60 seconds on a coach, two trade changes and a reload on keyboard at 1366 × 768 and touch at 844 × 390. Switching covered all 56 directed pairs per character and checked the purse on every return. The final concurrent run measured median switches of 606 and 626 ms, with maxima of 3,525 and 2,064 ms. JavaScript heap growth after 20 switches was 11.6 and 12.1 MiB. One Chrome switch exceeded the three-second target. Offline checks covered the road and one visited trade. A separate local run transferred about 3.5 MiB of resource bodies through the first playable stop with the worker blocked. An opening coach sample used 56 draw calls and 165,184 triangles.

Next verification belongs on devices. Edge, Firefox and WebKit passed short desktop journeys. Some cold WebKit switches under concurrent load took more than the three-second laptop target. WebKit on Windows and the touch viewport cannot certify native Safari, Android Chrome or iPhone Safari. Verify sustained 60 fps, total browser memory, and the exact 70% accessible ground or water target on hardware.

## After milestone 8 · Local trades, faster switches and phone framing

J and the touch Work button now put the local trade above deliveries, including while carrying a parcel. In Kolkata this opens the food vendor's pitch selection. At stops with more than one trade, the first in the existing role order gets the main colour. The other local trades follow before deliveries. The separate entrance stays available. Choosing a trade in Work keeps the seat like K does. The arrival goal names the local job and explains where to find it.

Reused the entrance data in road/crossings, the work and fare controls from reference/ui and the role cards' job, goal and icon. Looked through the reuse map, the stage, save and seam code, the source games' setup and resume paths, and the shared bridge. A fresh visit was starting a game just to save it and load it again. Optional modules in src/starts import the original new-run functions for all current trades. Vite loads them on demand. They use the same initial options as the standalone menus. The stage keeps a new run and its money private until a playable frame. Existing runs still resume normally. A player with records but no active run keeps the game's own new-run steps so saved cards and other unlocks carry over. Games without a module still use their own first buttons. No copied game or cousin folder changed.

Reused the station coordinates in the terrain and walker, the roads' spatial grid approach, lookdev's clearings and the existing scatter, batches and water code. Gave stops a dry boarding area, thinned obstructing buildings, trees and tea rows, and extended walking across the visible yard with a water check. Kept ferry walking on deck. Reduced initial instance buffers, skipped tiles outside the horizontal view, reused road height lookups and lowered phone water texture resolution.

The framing check builds on play-check, reference/lookdev/shots.js and the framing helpers in the source games. It uses the actual camera and depth buffer before the HUD. It counts visible terrain, road surfaces, flat fields and water, with props and vehicles blocking the surface. At stops it also requires dry footing and 70% ground alone. It samples scenes, so it does not prove reachability from every point or measure every frame of a trip.

With ALL=1 the 844 × 390 touch viewport covered all 76 stops and 246 road views. The lowest road ground or water share was 72.97%. The lowest ground alone was 80.64% at terminals and 81.30% at ghats. At 1366 × 768 the corresponding values were 78.10%, 81.64% and 86.21%. The desktop scan peaked at 81 calls and 133,420 triangles. The one-minute Chrome touch ride on the desktop GPU averaged 59.82 fps with a 16.9 ms 95th percentile frame, 42 calls and 49,430 triangles at peak. The first playable stop transferred 3,548,950 bytes with the worker blocked. A physical Android phone and iPhone are still needed for native browser and sustained device results.

Verified both keyboard J and touch Work from the road and a Kolkata arrival. The featured vendor opens the pitch selection screen and the player returns to the same stop with the same purse. The road bot finished 7,200 jobs, every destination passed with reload, and each trade passed both visits with the same person and conserved money. Blocked storage, offline reload, interrupted lifts and backup restoration passed.

The local Chrome desktop run passed all 56 directed pairs for each character. Median and longest were 683 and 2,992 ms for the man, 436 and 684 ms for the woman. JavaScript heap growth after 20 switches was 13.2 and 12.5 MiB. The check starts at selection and waits for a visible game frame after loading. Fresh visits in Windows WebKit took 868–1,667 ms across all eight trades, including 1,442 ms for Kuakata, 1,392 ms for Rangamati and 1,667 ms for Kolkata. Under heavy CPU contention some separate runs took over three seconds. These measurements apply to local builds. Network speed and processor load can change them.

The 844 × 390 Chrome touch run passed the same 112 switches. Median and longest were 488 and 1,537 ms for the man, 444 and 702 ms for the woman. A final 15-second ride after the last launch changes transferred 3,549,915 bytes through the first stop and ran at 59.94 fps. Next, run the ride and switch checks on Android Chrome and iPhone Safari and compare with these desktop measurements.

## Pages follow-up · Prepare the local trade on arrival

A cold visit to the food cart on Pages took 3.48 seconds after the local checks. Reused stage.warm, the existing HTTP cache and the files read by Kolkata loadWorld and View.init. A featured entrance now warms the game page, shared bridge and first-run module on foot. The Kolkata module also requests its four map files and model index together. Browsers reporting Data Saver skip these hints. No game is started or save touched by the hints.

Confirmed that the game reused all five response bodies, that Work opened the pitch board on touch and that a cold first stop stayed within budget at 3,565,436 bytes. Heavy processor load can still delay a launch beyond three seconds. Next, repeat on physical devices over mobile data.

## Road controls · One job button at each stop

Removed the separate top-right trade shortcut. The road now highlights **J · Take a job** on the action bar and the arrival card when the stop has a local trade. On touch the button reads **Take a job**. Departures stays primary at other stops. The job board still lists local trades first. Kept the physical signs and E interaction, the map, and the separate ferry and border controls.

Reused the existing entrance data, the settings key lookup, the road controls from reference/ui and the stable HUD pattern from the pilot game. Checked the reuse map, src/ui, reference/ui and places for a way to keep the arrival card above wrapped controls. The action row now reports its height when it resizes. The browser check covers the highlighted button, ordinary stops, crossing controls, narrow layouts and opening the Kolkata food cart from the board. Next, include portrait and landscape in the physical phone checks.

## J1 · Twelve trades

Applied the supplied joining patch to 7da98ec. Imported only the games below, with the existing importer, model indexer, wardrobe and portrait generator. Each source matched its recorded commit. No builds or edits ran inside the standalone games.

| Game | Commit | Trade | Stops |
|---|---|---|---|
| Madhumas | 7570f3a | Mango grower | Rajshahi, Chapai, Natore |
| Doi Pata | 40cc8a4 | Doi maker | Bogura |
| Jonaki | 666ec7d | Farmer | Khulna |
| High Water | f212faf | Port worker | Chattogram |

Reused the role registry, stage and common purse. The supplied adapters read the original saves. The shared bridge recognises the two additional button attributes. The supplied icon definitions, nested model paths, clothes, scrolling lineup and map pins use the normal UI. The build includes zzfx 1.4.0. Vite serves the port's compressed files unmodified and warns about High Water's nested blink rule.

The build completed with 809 indexed models, 14 outfits per character and eight new portraits. All four individual contract checks reported “fits”. A new life in the Chrome preview showed twelve pins. Entering each trade from K and returning with K worked without console errors. The road purse was Tk 1,500 after each return. Bogura needed Back to play as expected. The supplied reference icons accompany the patch so the contract check also works in a fresh checkout.

Next is J2, covering every trade and switch, journeys, offline play, arrival pictures and remaining gaps.

## J2 · Checking twelve trades

Tested the J1 build at `fcd042d`. Reused the handover checks, the existing journey simulator and the game's own controls. The joining patch and the four source games are unchanged. The public [GitHub Pages build](https://tanzir71.github.io/open-bengal/) opened all four new pins in Chrome. Starting play and returning with K left Tk 1,500 each time, with no console or HTTP errors.

### Trades and journeys

- `check:cousin` found all twelve source games. All twelve fit. Sylhet's Vite plugin reminder is informational.
- `check:stitch` passed two visits per trade, 12 played and 0 to fix. The table shows the first visit. Each pocket included the Tk 1,500 road purse, which came back intact.
- `check:road` simulated 7,200 jobs in 120 runs over 1,540,993 km, reaching all 76 stops, with 19 goods and 486 trips abroad. Late deliveries were 7.8%, mean pay Tk 1,492, two offers 12.8% and no ride within 12 hours 1.9%. The median and 90th percentile were 5 and 11 game minutes for the wait, 179 and 525 seconds of play for the ride. There were 3.1 events per 100 km.
- `check:journey` reached every other destination from Mohakhali with a reload. Crossings, payment, truck trust, driving restrictions and reminders passed.
- `check:play` passed a 60-second bus ride, trade changes, reload, crossings and the Kolkata food vendor through **Take a job** on both layouts. Rahim kept Tk 680 after the fare at 1366 × 768 and Rima kept Tk 675 at 844 × 390. The map showed 12 pins and the deck held 13 cards including the road.

| Trade | Own funds (Tk) | First pocket (Tk) | Start from pin |
|---|---:|---:|---:|
| Rajshahi | 9,000 | 10,500 | 24 km, in Puthia |
| Bogura | 2,400 | 3,900 | 1 km |
| Khulna | 800 | 2,300 | 6 km |
| Chittagong | 900 | 2,400 | 2 km |

### Arrival review

Inspected all eight [arrival pictures](../arrivals/) against screens 25–28 and p7. All eight reported ready. The capture tool printed 4.4–5.1 seconds on desktop and 4.0–4.6 seconds on touch, including its 3.4-second hold and the screenshot. Switch measurements below use the first visible frame.

| Place | 1440 × 810 | 844 × 390 |
|---|---|---|
| Rajshahi | [Puthia orchard](../arrivals/1440-in-rajshahi.png) with the mango goal and three key hints | [The goal](../arrivals/844-in-rajshahi.png) fits between the direction marker and basket. Spray and Trap are clear. |
| Bogura | [The workshop](../arrivals/1440-in-bogura.png) opens paused as in screen 26 | [Back to play](../arrivals/844-in-bogura.png) is clear of the goal and continues the shift. |
| Khulna | [Sahas farm](../arrivals/1440-in-khulna.png) shows the Today panel and the okra direction | [The arrival text](../arrivals/844-in-khulna.png) briefly covers part of “Pick okra”. |
| Chittagong | [Port Gate 1](../arrivals/1440-in-chittagong.png) shows the shift goal, tide and jobs | [The goal](../arrivals/844-in-chittagong.png) brushes the Sampan button as in p7. Jobs remains readable. |

The live desktop **Map and trades** button is larger than the hint in the reference pictures. On touch it sits over part of the top-right display in the farm and port. The scene, trade and objective agree with the references. Clock times and the port tide vary between runs.

### Switches

Both layouts passed 312 directed changes each. With twelve trade folders, `check:switch` covers 12 × 11 pairs per person, or 264 changes for Rahim and Rima combined. Ran it once on desktop and once with `VIEW=phone`. It includes the initial load from the road in the timing sample. Each switch checks identity, and the next map visit checks the purse.

| Chrome layout | Character | Pairs | Median (ms) | Slowest (ms) | Heap change after 20 (MiB) |
|---|---|---:|---:|---:|---:|
| 1024 × 650 | Rahim | 132 | 400 | 1,404 | +12.4 |
| 1024 × 650 | Rima | 132 | 361 | 1,099 | +12.9 |
| 844 × 390 touch | Rahim | 132 | 364 | 1,300 | +11.4 |
| 844 × 390 touch | Rima | 132 | 348 | 796 | +11.8 |

For the 48 remaining changes per layout, reused the play and switch checks' browser controls. From a fresh life for each character, opened **Your trades**, scrolled to each card, entered the trade and returned to the road. Each return kept the same character, Mohakhali stop and Tk 1,500. The longest load after pressing Go was 1,517 ms at 1440 × 810 and 1,002 ms at 844 × 390. The card selection can preload assets before Go. The first animation frame after returning took at most 13 and 18 ms respectively.

The twelve outfits and the road card loaded for each person. The touch deck shows cropped portraits in the available height, with names and jobs below. The desktop port worker card shows the known gap above Rahim's boots. All local switches met three seconds. First visits on Pages can take longer while downloading assets.

### At the stops

Booked the first bus from each new pin at Mohakhali and advanced the normal journey in 1/60-second steps. Checked the pin name, goal, destination, sign and highlighted **Take a job** at the stop. On desktop, positioned Rahim beside the sign and pressed E. On touch, Rima tapped the first trade on the board. All eight visits returned to the correct stop with the post-fare purse intact. The latest save slot after each bus trip and trade visit ranged from 3,625 to 17,634 bytes.

| Stop | Desktop purse (Tk) | Touch purse (Tk) | Desktop ground | Touch ground |
|---|---:|---:|---:|---:|
| Rajshahi | 785 | 785 | 89.12% | 84.61% |
| Bogura | 930 | 930 | 84.27% | 83.61% |
| Khulna | 805 | 835 | 87.46% | 81.12% |
| Chattogram | 785 | 785 | 87.18% | 86.75% |

### Offline and rendering

`check:offline` passed for Dhaka and the road. Repeated the same check with each new trade selected in turn. All five runs covered blocked storage, completed caching, an offline reload and return, interruption during a switch and explicit backup restoration. The opening counters were 641 KB for Dhaka, 671 for Rajshahi, 593 for Bogura, 381 for Khulna and 612 for Chittagong. The cold transfer test below measures the full first stop separately.

Ran `check:frame` with `ALL=1` and `VERBOSE=1` on both layouts. All 76 stops and 246 road views per layout passed. The first three rows use visible ground alone and require dry footing. Roads count visible ground and water together. The measurement uses the scene before the HUD, with buildings, vehicles and other objects blocking the terrain. It samples the camera view and cannot prove that every visible point is reachable.

| Sample | Touch minimum | Desktop minimum | Touch peak calls / triangles | Desktop peak calls / triangles |
|---|---:|---:|---:|---:|
| 15 terminals | 80.64% | 81.64% | 36 / 33,587 | 65 / 72,258 |
| 6 ghats | 81.30% | 86.21% | 30 / 27,361 | 57 / 49,110 |
| 55 other stops | 82.51% | 86.72% | 30 / 27,420 | 57 / 60,218 |
| 246 road views | 72.97% | 78.10% | 39 / 44,835 | 81 / 133,420 |

`check:mobile` used Chrome at 844 × 390 on AMD Radeon graphics with no CPU slowdown. The cold first stop transferred 3,599,335 bytes with the service worker blocked. Over 60 seconds the Cumilla ride averaged 59.94 fps, with median and 95th percentile frames of 16.7 and 16.8 ms, zero frames over 25 ms, 42 peak draw calls and 49,172 peak triangles.

### Changes and next steps

J2 adds the eight captures and these notes. No gameplay, source-game or check code changed. All nine joining items are in [open gaps](open-gaps.md). Next, measure sustained play and cold network loads on Android Chrome and iPhone Safari, review the overlapping controls on those screens and have a native reader check the Bangla signs and goals.

## Mobile trade controls

The arrival goal, reminders, pause goal, **Map and trades** and the tanziro.com link now occupy a row below an open trade on phones. Narrow screens put the goal on its own line. The space stays reserved when the message fades. Short landscape screens scale the embedded view to leave room for the game's controls. The road and desktop keep their existing layouts.

Reused the lower third, mobile safe insets and pixel controls from Open Bengal and the shared bridge's embedded styles. Checked the reuse map, reference phone layouts and the games' existing HUD styles. In [Khulna](../arrivals/844-in-khulna.png) the okra direction and farm controls remain visible. In [Chittagong](../arrivals/844-in-chittagong.png) the rotation hint and joystick clear the job board. The bridge also separates cramped portrait signs, meters, directions and pause messages in Sonargaon, Sylhet, Rajshahi and Bogura. No changes to the original games, imported copies or adapters.

- Built the Pages site and refreshed the four 844 × 390 arrival pictures. The [original J2 captures](https://github.com/tanzir71/open-bengal/tree/de58c61/arrivals) show the earlier overlaps.
- Added `node handover/tools/trade-ui-check.mjs`, based on the arrival and play tools. All 12 trades passed at 844 × 390, 932 × 430, 667 × 375, 568 × 320, 320 × 568, 360 × 740 and 390 × 844. These 84 Chrome touch viewport checks cover shared controls and common HUD elements on entry. Also checked Clear type in both orientations, pause and reminder messages, hiding the goal, the port board and returning to the road.
- Separately tapped pause and the job controls on the farm and at the port at 844 × 390, 568 × 320, 390 × 844 and 320 × 568. The farm pointed to the Sahas board. All three port offers could be selected and **Leave** returned to play. The road purse stayed at Tk 1,500. The desktop and touch play checks passed with four-second rides.

Next, try physical phones with a notch and browser controls visible. Some trades still ask players to turn sideways by design.
