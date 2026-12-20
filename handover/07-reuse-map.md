# Reuse map

Read this before writing anything. It says which file, in which game, already solves each thing.

Paths that start with `places/` are in this folder: copies of the games' real source, brought in by `npm run places`. They are the fastest to read. The games themselves are beside this project and on GitHub:

| id | Folder on this computer | Repo | Plays at |
|---|---|---|---|
| dhaka | `C:\Users\tanzir\Desktop\game-stack\ambulance` | https://github.com/tanzir71/make-way-dhaka | https://tanzir71.github.io/make-way-dhaka/ |
| rivers | `C:\Users\tanzir\Desktop\rivers` | https://github.com/tanzir71/thirteen-rivers | https://tanzir71.github.io/thirteen-rivers/ |
| kuakata | `C:\Users\tanzir\Desktop\game-stack\kuakata` | https://github.com/tanzir71/kuakata | https://tanzir71.github.io/kuakata/ |
| sylhet | `C:\Users\tanzir\Desktop\game-stack\sylhet` | https://github.com/tanzir71/two-leaves | https://tanzir71.github.io/two-leaves/ |
| rangamati | `C:\Users\tanzir\Desktop\game-stack\rangamati` | https://github.com/tanzir71/rangamati | https://tanzir71.github.io/rangamati/ |
| sonargaon | `C:\Users\tanzir\Desktop\game-stack\sonargaon` | https://github.com/tanzir71/sonargaon | https://tanzir71.github.io/sonargaon/ |
| kolkata | `C:\Users\tanzir\Desktop\game-stack\kolkata` | https://github.com/tanzir71/garam-tawa | https://tanzir71.github.io/garam-tawa/ |
| sky | `C:\Users\tanzir\Desktop\game-stack\pilot` | https://github.com/tanzir71/pokkhiraj | https://tanzir71.github.io/pokkhiraj/ |

What is **not** copied here is only there: each game's `tests/`, its offline script, and on this computer its `handover/` with the reasons behind the code. From this folder they are at `../ambulance`, `../../rivers` and so on.

## How to reuse

1. **Import it as it is** when it is pure and needs no change: `import { ride } from '../../places/rangamati/src/jobs/comfort'`.
2. **Copy it** into `src/` when it must change. First line: where from, and what changed. `src/world/world.ts` shows how.
3. **Read it** when the idea fits and the code does not.

Never edit it where it lies: `places/` is overwritten.

## Already done here

| What | File | Came from |
|---|---|---|
| Land, streaming, heights | `src/world/world.ts` | rivers and sky |
| What stands on the land | `src/world/props.ts` | sky |
| Roads | `src/world/roads.ts` | `reference/lookdev/roads.js` |
| Terrain tiles, water | `src/render/terrain.ts` | sky |
| Palette, moods, fog, lamp pools | `src/render/look.ts` | sky, unchanged |
| Loading, batching, far models | `src/render/models.ts` | sky |
| Scene, tile queue, culling, camera | `src/render/scene.ts` | sky, moods from rivers |
| Tar, paint, rails, piers | `src/render/roads.ts` | `reference/lookdev/main.js` |
| A ride, and traffic as a function of time | `src/sim/ride.ts` | new: nothing else runs on rails at 90 m/s |
| The one save | `src/life/save.ts` | dhaka |
| A map drawn from land data | `src/ui/chart.ts` | sky, unchanged |
| Pixel kit, typed | `src/ui/pixel.ts`, `pixel.css`, `icons.ts` | rivers, and the newer icons from `reference/ui` |
| What to do here: lower third, reminders, goal on pause | `src/life/notes.ts`, `src/life/lost.ts`, `src/ui/lower-third.ts` | new: no game had to say this for another |

## Still to take

### Interface

| Need | Take | How |
|---|---|---|
| Screen parts | `reference/ui/parts.js` | Port. Newer than any game's |
| Updating a HUD without rebuilding it | `places/sky/src/ui/parts.ts` | Copy: keeps buttons and focus while numbers change |
| Keyboard, touch stick, pad | `places/sonargaon/src/ui/input.ts`, `places/sylhet/src/ui/input.ts` | Copy. Sylhet's has on-screen pads |
| Settings, remapping keys | `places/dhaka/src/ui/settings.ts` | Copy |
| Share card, picture | `places/dhaka/src/ui/share.ts`, `places/sky/src/ui/png.ts` | Copy |
| Photos and an album | `places/rangamati/src/ui/photo.ts`, `places/sylhet/src/ui/album.ts` | Copy |
| Saves in and out as a file | `places/kolkata/src/ui/export.ts` | Copy |
| Choosing a person | `places/dhaka/src/ui/setup.ts` | Read |
| Lakh and crore | `places/sonargaon/src/jobs/money.ts` | Import |

### On foot and at the wheel

| Need | Take | How |
|---|---|---|
| Walking about a place | `places/sonargaon/src/sim/walk.ts` | Copy. Street speed, running, stops at walls |
| Walking a shore, making camp | `places/kuakata/src/sim/walking.ts` | Copy |
| People on a street | `places/sonargaon/src/sim/street.ts`, `places/sonargaon/src/render/street.ts` | Copy the crowd, leave the eras |
| Driving a truck | `places/dhaka/src/sim/van.ts` | Copy. `drive()` is the whole feel. Heavier numbers |
| Traffic that gives way | `places/dhaka/src/sim/traffic.ts` | Copy `clearance()` and the lane packing. It keeps left already |
| A road you drive at a lower speed | `places/rangamati/src/sim/motion.ts`, `places/sylhet/src/sim/road.ts` | Read |
| How a load or a passenger takes it | `places/rangamati/src/jobs/comfort.ts` | Import |
| Keeping open ground in the frame | `places/sylhet/src/render/framing.ts`, `places/rivers/src/world/framing.ts` | Copy. Both pull in their own world and tuning files, so an import fails the type check |

### Rules

| Need | Take | How |
|---|---|---|
| Departures, fares, plans, work, events | `reference/journey/` | Port as it is |
| Stages of a job, score, past runs | `places/rivers/src/jobs/run.ts` | Copy the shape |
| Things met on the way, from a seed | `places/rangamati/src/jobs/encounters.ts`, `places/kuakata/src/rules/adrift.ts` | Read |
| Regular people who remember you | `places/kolkata/src/jobs/regulars.ts` | Copy for truck drivers |
| Seasons, tide, wind, storms | `places/kuakata/src/rules/sky.ts` | Import for the coast |
| Boats on the rivers you cross | `places/rivers/src/sim/traffic.ts`, `public/places/rivers/world/routes.json` | Copy, boats only |
| Way-finding on the land grid | `places/sky/src/world/route.ts` | Copy |
| Random numbers | `places/rivers/src/jobs/rng.ts` | Import. Never `Math.random()` for anything a save must repeat |

### Drawing

| Need | Take | How |
|---|---|---|
| A far version of any model | `places/rivers/src/render/detail.ts`, `places/sylhet/src/render/lod.ts` | Copy. Sky's drawn `far_*` models first |
| People at a distance | `places/sylhet/src/render/lod.ts` | `compactPerson()` |
| Rain, storm, day turning to night | `places/sky/src/render/weather.ts`, `places/rangamati/src/render/weather.ts` | Copy |
| Street lamps at night | `places/kolkata/src/render/look.ts` | Copy the light pools |
| Wakes, boats rocking | `places/rivers/src/render/scene.ts`, `places/rivers/src/render/models.ts` | Copy |
| Birds | `places/rivers/src/render/wildlife.ts` | Copy |

### Sound and shipping

| Need | Take | How |
|---|---|---|
| Sound engine, crossfading music | `places/rivers/src/audio/sound.ts` | Copy |
| Horns, rickshaw bells, a train, rain, made in the browser | `places/dhaka/src/audio/sound.ts` | Copy. No files needed |
| Music patterns made in the browser | `places/sylhet/src/audio/music.ts` | Copy if there is no Suno track |
| Playing offline | `offline.mjs` in the make-way-dhaka repo, `places/dhaka/src/ui/offline.ts` | Copy. One worker for everything, prefix `open-bengal-`. The games' own workers are blocked by the bridge |
| Bots, resume and storage tests | `tests/` in every repo. `thirteen-rivers/tests/browser.mjs`, `make-way-dhaka/tests/journey.mjs` | Milestone 8 |

## Learned the hard way in those games

- Anything big that moves reserves its whole footprint before it moves, or two launches sail through each other.
- Build terrain from a queue, at most 2 to 3 ms a frame, two tiles ahead.
- `Batches` grows by itself. Do not cap it: hill forest needs 700 of one tree.
- A cache read can fail on a `Vary` header. Use `ignoreVary`.
- Load music and the big map after the first playable view.
- Long Bangla names run into other text on phones. Wrap them.
- Resume somewhere safe, or the run ends the moment it comes back.
- Page title, description and share text in English, so people can find it.
