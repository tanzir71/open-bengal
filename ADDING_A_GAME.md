# Adding a game to Open Bengal

For any coding agent asked to "add a game", "add a place", "add a trade" or "make a small cousin". Follow it in order. It was tried with a ninth game made from nothing: no shared file had to change.

Building a game somewhere else that should join later? Copy `handover/for-cousins/OPEN_BENGAL.md` into its handover first.

A **cousin** is a small game that stands on its own, in its own folder and repo. Open Bengal shows it as a place: a pin on the map, a trade you can take up, your own face in its clothes, your purse in its pocket. The cousin does not know this. It only keeps the contract in `handover/for-cousins/OPEN_BENGAL.md`.

## Waiting to join

Being built in their own folders, to be brought in here when they are done. **Do not build them from this project**, and do not make `src/cousins` folders for them until they are.

| id | Folder | Nearest stop | When it is built |
|---|---|---|---|
| chittagong | `C:\Users\tanzir\Desktop\game-stack\chittagong` | `chattogram` | B, then C |
| bogura | `C:\Users\tanzir\Desktop\game-stack\bogura` | `bogura` | B, then C |
| rajshahi | `C:\Users\tanzir\Desktop\game-stack\rajshahi` | `rajshahi` | B, then C |

Their handovers should carry `handover/for-cousins/OPEN_BENGAL.md`. If one was built without it, B says what to change.

## Which of the three is it?

| They want | Do |
|---|---|
| **A game that does not exist yet** ("a small game about running a tea stall") | Start at A |
| **A game that exists** in another folder or repo | Start at B |
| **Something to meet on the road**, not a trade: a new stop, cargo, vehicle, event | Not a cousin. Go to "Smaller than a game" at the end |

Ask the owner only what you cannot work out: what you do there, and where it is. Everything else has a default.

## A. Start a new one

```
node handover/tools/new-cousin.mjs <id> "<Name>" "<what you do there>" <longitude> <latitude> <stop id>
node handover/tools/new-cousin.mjs chaa "Chaa" "Tea stall keeper" 91.735 24.308 sreemangal
```

It makes two folders and overwrites nothing. An empty folder made ahead of time, like `game-stack\bogura`, is used as it is:

- `../<id>`: a project of its own that already runs, already fits, and already has the family's save code, random numbers, pixel kit, fonts and person. You walk about and find things. Replace that with the game. Keep every line marked `CONTRACT`.
- `src/cousins/<id>`: how Open Bengal knows it.

Build the game in `../<id>` until it is fun by itself, with its own repo and its own page. For a full design handover, use the same rules as the other games: their `handover/` folders are the pattern, and `handover/07-reuse-map.md` says which code to start from. Then go to C.

## B. Bring in one that exists

1. `node handover/tools/check-cousin.mjs ../<folder>`. It changes nothing. Each line marked FIX says what does not fit and what to do. Make those changes **in the game's own folder**, and only with the owner's yes: it is a finished game with its own players. If a change there is not wanted, handle it in `public/places/bridge.js` for that id and write down why.
2. Make `src/cousins/<id>/cousin.json` and `adapter.ts`. Copy the nearest one: `kuakata` for a game with its own map, `rivers` for one on the country map itself, `sky` for one without money.

### cousin.json

| Field | What to put |
|---|---|
| `id` | Lower case, one word, never changed later: saves are filed under it. The folder has the same name |
| `order` | The next free number. Decides the place in the row of trades |
| `job`, `place`, `bn` | "Tea stall keeper", "Sreemangal", "শ্রীমঙ্গল". Job at most three words |
| `goal` | What to do there, for somebody who has never been, in one line of at most 60 letters. It is the first thing they read |
| `keys` | The three keys that matter first: `["E", "Work the net"]`. At most 26 letters each |
| `pause` | The `data-act` of the button on its pause card that goes back to play |
| `icon` | Use an existing icon name from `src/ui/icons.ts`, such as `pin` |
| `pin` | Longitude, latitude. Nudge it if it covers a neighbour on the map |
| `stops` | Stops from `public/world/stops.json`. Each gets a sign and an entrance. The first is the destination for map bookings |
| `first` | The `data-act` names that start a first run, in the order they are pressed |
| `source` | `folder` from here, `onOwnersPc` in full, `repo`, `commit` in full, `live` |
| `saveKey` | The start of its storage keys |
| `person` | The names of its man and woman models. `grow` if its people stand shorter than 1.97 m, `dye` to change cloth colours if another trade already wears them |
| `country` | Only for a game on the country map itself: `"shares"` |

### adapter.ts

Six fields describe its saved run. Open `<saveKey>.run.a` in the browser's storage to see what the run looks like.

| | |
|---|---|
| `money` | `pocket('Tk', (r) => r, 'money')`: where the one pocket is. Leave it out if there is none |
| `at` | Where they are on the country map. `from(longitude, latitude, scale)` gives you that for its own 0, 0. Scale is the real metres in one of its metres, divided by 10 |
| `when` | What their card says: `dayAndTime(minutes)`, or a few words |
| `lead` | Makes the run's own player a man or a woman, as this life is |
| `now` | What to do right now, from the run, and the one key for it: `{ text: 'Sell the catch before the ice melts', key: 'M' }`. Shown when they come back, when they look lost, and on pause |
| `progress` | A few values from the run that change whenever they get somewhere: jobs done, stage, money. If none changes for a while, they may be lost |

## C. Bring it in

Replace `<id>` with the folder name in the following commands. Run them from the Open Bengal root with Chrome installed.

```sh
node handover/tools/check-cousin.mjs <id>
npm run places
node handover/tools/portraits.mjs <id>
npm run build
npm run check:stitch -- <id>
npm run check:play
```

`npm run places` copies each game, indexes the models and dresses the player. Generate portraits **before** building so the two `person_<id>_*.png` files in `public/img` are included in `docs/`. The tool also updates `reference/ui/img` when present. Put the game’s credits in its own `handover/credits.md`. The importer copies them and the Credits screen reads them automatically.

`check:stitch` opens the game twice. It checks the starting position, guidance, purse, saved run and K. `check:play` takes a bus, switches trades and resumes on desktop and touch layouts. Check the new arrival yourself too.

1. Travel to one of its stops. Check the sign and use **E** beside it or tap the job.
2. Press **K** and choose the new pin. Check the name, goal and route to its first stop when boarding from elsewhere.
3. Press **Tab**. Scroll the trade cards, check the clothes on each character and switch into the new trade. Return to the road.
4. Record the source, commit and checks in `handover/STATUS.md`. Push the adapter, game copies, portraits and built `docs/` to `main`.

The map, trades, entrances, credits and offline worker discover the new game automatically. Keep shared code independent of individual ids.

## The contract

What a game must do so that the bridge can run it untouched is in [`handover/for-cousins/OPEN_BENGAL.md`](handover/for-cousins/OPEN_BENGAL.md). That file is written to be copied into a cousin's own handover before it is built. `check-cousin.mjs` tests most of it.

## Keeping it up to date

When the game gets better in its own repo: pull it there, put the new commit in `cousin.json`, run C again. Old lives keep working as long as its own save module can read its old runs.

To take one out, move `src/cousins/<id>` out of the registry. The importer leaves old files in place. Archive that trade’s generated copies, portraits and wardrobe assets outside the project before running `npm run places` and `npm run build` again. Keep the standalone game and its saves. Check that its pin, trade card and entrance have gone.

## Smaller than a game

| To add | Change |
|---|---|
| A cargo or an errand | One line in `GOODS` or `ERRANDS`, `src/road/goods.ts` |
| Something that happens on the way | One line in `EVENTS` in the road's tuning, and its moment in `src/road` |
| A bus, truck or other ride | One line in `RIDES`, and a model |
| A stop, or a road | `handover/tools/map/README.md`. `stops_in.py` takes one line for each |
| A set of clothes for the road | One line beside `helper` in `handover/tools/dress.mjs` |

After any of these, `npm run check:road` must say "all good".
