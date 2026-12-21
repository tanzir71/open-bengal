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
