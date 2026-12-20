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
