# Milestones

Each one ends with a push to `main` and a page that plays. Nothing is tested properly until milestone 8; until then, only check that the build finishes and the page plays without console errors.

Do them in order. If something fights back for long, ship the simple version, note it in `STATUS.md` and move on. Each milestone lists what to reuse. Start there.

Before milestone 1: `npm ci`, `npm run places`, `npm run dev`. What you see already works: a coach on the real road, eight trades behind K, one purse, one save. **Do not rebuild it. Grow it.**

---

## 1. One country, eight trades

**You can now:** open the link, choose who you are, ride a coach out of Mohakhali, open the map of the whole country, be the fisher at Kuakata two seconds later, and come back to your seat with what you earned.

- Publish: repo, `/docs`, GitHub Pages
- Port the pixel kit and these screens: title (01), New life (18), regional map (02), Your trades (03), the lift (04), in a place (16), pause (17). They replace the list in `src/main.ts`
- The map and the trades read `ROLES` and `stage.peek()`. Pins, cards and the line under each card come from there, never from the sample text in `screens.js`
- The lift covers the load: a dotted line to the place, its name in both scripts. It goes when `ready` fires. If `failed` fires, say so plainly and stay where you were
- In a trade, show only `K Map and trades` and the link, bottom right. They let the pointer through. On a phone K is a button
- The lower third, reminders and the goal on pause already work. Keep them working as the screens arrive, and add a line to `ROAD` in `src/life/notes.ts` for every new road moment from here on
- Other trades' cards read their runs without opening them. Opening the map from inside a trade saves it first
- New life keeps the old one until the new one has begun

Reuse: everything in `src/`. `reference/ui`. `places/dhaka/src/ui/setup.ts` for choosing a person

## 2. Buses that go where they say

**You can now:** walk into a terminal, read the board, buy a seat to any of 76 stops, sleep through the night and step down at dawn in another town.

- Port `reference/journey` (`net`, `rides`, `rng`, `tuning`, `goods`) to `src/road` without changing its logic
- Terminal (05), on the bus (06), arriving
- Walking at stops: 15 terminals with shop rows and buses waiting, smaller ones with a stall and a bench. Place them with `front` as in `reference/lookdev/shots.js`, so shops face the camera whichever way a road was drawn
- Local buses stop everywhere on the way, coaches only in towns. Pull in, people get down, pull out
- Changing buses where `plan()` says so. "Go by coach" on the map buys the whole way
- Day, dawn, night and fog by the road's clock. Headlights
- Traffic: more kinds, slower ones on the outer lane, buses pulling in. Keep it a function of the flow: nothing stored
- Food, water and sleep

Reuse: `src/sim/ride.ts`. `reference/lookdev/main.js` for lamps, stalls and people. `places/kuakata/src/sim/walking.ts` and `places/sonargaon/src/sim/walk.ts` for walking. `places/dhaka/src/ui/hud.ts` for needs

## 3. Trucks

**You can now:** flag down a truck at a tea stall, ride the step as helper, call the gaps, save the load in the rain, and after three trips take the wheel.

- Asking for a lift (09): who he is, what he carries, how well he knows you
- Calling the gap (10), ropes, rain on the load, the horn in answer
- Riding on the sacks: cheap, cold, only sleep
- Trust with each driver, kept in the life. The wheel at 3
- Driving: your own steering on the same road, at the same speeds, with traffic that makes room
- Trucks may be inside Dhaka only from 22:00 to 06:00

Reuse: `places/dhaka/src/sim/van.ts` for driving, `sim/traffic.ts` for how others give way. `places/rangamati/src/jobs/comfort.ts` for rough driving and the load

## 4. Work for the road

**You can now:** live off the road. Carry hilsa on ice to Bogura, curd to Rangpur, a lunch box to a brother two stops on, and be paid for being in time.

- Port `hauls.js` and `goods.js`. Work (14), delivered (15)
- What you carry is seen: on your lap, on the roof, in the truck
- Someone aboard (07): hawkers, the person beside you, small errands
- Tea breaks (08) and what happens on the way: crossings, punctures, fog, from `events()`
- Past journeys: best trips, kilometres, stops seen

Reuse: `reference/journey`. `places/rivers/src/jobs/run.ts` for stages and past runs. `places/kuakata/src/sim/voyage.ts` for things met on the way

## 5. Walking into a trade

**You can now:** reach every trade on your own feet: down from the bus, along the lane, into the clothes, and at work.

- At each stop in a cousin's `stops`, a way in: a lane, a jetty, a gate, with its sign and your clothes on a peg. Built from `cousin.json` alone, so a ninth one has its way in without new code
- Leaving a trade by its own "Quit to title" puts you back at that stop
- Road meets river (12): Paturia and Daulatdia by ferry, with the deck to walk on. Boats at Mawa, Mongla, Teknaf and Sunamganj
- Padma Bridge (11)
- The border (13): hours, passport, changing money, Petrapole, the coach to Kolkata

Reuse: `places/rivers/src/render/scene.ts` and `sim/traffic.ts` for boats under bridges. Models: `k_type_ferry` and the rest in `public/models/index.json`

## 6. The rest of your life, in sight

**You can now:** see from the bus window the ambulance you parked, the shampan you left at anchor and the stall you shut, each where it really is.

- For every trade whose `at()` is near the road, its vehicle or place stands there, in its state
- Seasons on the road: fog, flood fields, paddy colours, mangoes
- Bring old saves: the eight games keep theirs on the same web address, under `saveKey`. Offer to take them in. Read only, and only when asked. A file or pasted text for anywhere else
- Photos from the window, kept as an album

Reuse: `places/rangamati/src/ui/photo.ts`, `places/sylhet/src/ui/album.ts`. `places/sky/src/world/props.ts` for field colours by season

## 7. Sound, phone and finish

**You can now:** hear it, play it on a phone, and hand it to a friend.

- Sound: engine, horn, hawkers, rain on a tin roof, the azan far off. One slow theme each for day, night and arriving. Fade out as a trade fades in
- Phone layouts p1 to p4, safe areas, landscape
- Settings: sound, clear type, less motion, colour-safe, keys
- Works offline after the first visit: the country and the trades you have opened. One worker, prefix `open-bengal-`
- Credits screen from `handover/credits.md`, share card, page title and description in English
- Detail levels up to the targets in `AGENTS.md`

Reuse: `places/dhaka/src/ui/settings.ts`, `share.ts`, `offline.ts` with `offline.mjs` in its repo. `places/rivers/src/audio/sound.ts`

## 8. Test everything

Now, and only now.

- `npm run check:road` against the TypeScript version, and `npm run check:stitch`
- Playwright: open, ride 60 s, switch twice, reload, resume, on desktop and phone sizes
- **Prove it is still open to new games.** Make a ninth one with `new-cousin.mjs`, take it through `ADDING_A_GAME.md`, see it on the map, on the trades screen and at its stop, then take it out again. If any shared file had to change, fix that file. Bring `ADDING_A_GAME.md` up to date with what is true now
- Go through the list below by playing
- Fix, balance, push

### Checklist

| Check | Pass |
|---|---|
| Switching | Every trade from every other, twice round. Under 3 s on a laptop, 6 on a phone |
| Money | Purse plus pockets is the same before and after any switch |
| One person | The same face on every card, on the road and in every game, for the man and the woman |
| Told what to do | Every arrival, every new goal on the road, every pause. A bot that stands still is reminded within 45 s, one that plays well never |
| Saves | Kill the tab on a bus, in a trade and in the lift: nothing lost, nothing doubled |
| Storage blocked | It still plays, and says it cannot save |
| Memory | After 20 switches, no more than 50 MB above the start |
| Endless | 7,200 jobs by the bot without a dead end |
| Ground you can enter | At least 70% of the frame on the road, terminals and ghats |
| Speed | 60 fps on a mid-range phone, at most 120 draw calls and 200k triangles |
| A new game | Added with no shared file changed |
| Watermark | On every screen, once |
| Browsers | Chrome, Safari, Firefox, Edge; Android Chrome, iPhone Safari |
