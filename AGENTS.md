# Open Bengal: rules for coding agents

A browser game made of other finished games. A country you cross by bus and truck, and twelve games that are the trades you take up on the way.

**Building it?** `handover/02-milestones.md`. **Asked to add a game, a place or a trade?** `ADDING_A_GAME.md`, and nothing else first.

## 1. Reuse before you write

Nearly everything this game needs has been written, played and fixed once already. Before writing a file, look in `handover/07-reuse-map.md`, then search `src/`, `reference/` and `places/*/src`. Copy the file, change what must change, and say on its first line where it came from. Write new code only when nothing fits, and note in `STATUS.md` what you looked at. Never write a second save module, random generator, pixel kit, terrain, water, LOD, settings page or offline worker.

## 2. Where everything is

This project: `C:\Users\tanzir\Desktop\game-stack\open-bengal`. Games marked `game-stack\` are its neighbours there.

| id | Game | Folder on this computer | Repo (github.com/tanzir71/) |
|---|---|---|---|
| dhaka | Make Way Dhaka | `game-stack\ambulance` | make-way-dhaka |
| rivers | Thirteen Rivers | `C:\Users\tanzir\Desktop\rivers` | thirteen-rivers |
| kuakata | Kuakata | `game-stack\kuakata` | kuakata |
| sylhet | Two Leaves | `game-stack\sylhet` | two-leaves |
| rangamati | Rangamati | `game-stack\rangamati` | rangamati |
| sonargaon | Sonargaon (Tana Poren) | `game-stack\sonargaon` | sonargaon |
| kolkata | Garam Tawa | `game-stack\kolkata` | garam-tawa |
| sky | Pokkhiraj | `game-stack\pilot` | pokkhiraj |
| rajshahi | Madhumas | `game-stack\rajshahi` | madhumas |
| bogura | Doi Pata | `game-stack\bogura` | doi-pata |
| khulna | Jonaki | `game-stack\khulna` | khulna |
| chittagong | High Water | `game-stack\chittagong` | chittagong |

Khulna and Chittagong were built as "districts" with a small host of their own, before this project had a contract. That host is what runs here, untouched. Their district interface is not used.

Each plays at `https://tanzir71.github.io/<repo>/`. The exact path, commit and link are in `src/cousins/<id>/cousin.json`. Those folders are **read only**: never edit, build or commit in them. Copies are already in `places/` and `public/places/`.

## 3. Must hold at all times

- **Runs fully in the browser.** Static files, GitHub Pages in a subfolder. No server, login or paid service.
- **Build first, test last.** No unit, end-to-end or screenshot tests before the last milestone. Before a push, only confirm that the build finishes and the page plays without console errors.
- **Always playable.** Every push to `main` can be played. Hide what is half done.
- **Keep going.** Do not stop to ask. Take the simplest reading and write it in `STATUS.md`.
- **The games stay as they are.** Never edit `places/` or `public/places/<id>/`: `npm run places` overwrites them. What a game must do differently here goes in `public/places/bridge.js`.
- **No list of games anywhere.** Screens, map, build and tools read `ROLES`, which comes from the folders in `src/cousins`. A ninth folder must need no other change. Layouts must hold 9 to 20 trades.
- **One person.** The player is one man or one woman for a whole life. Only clothes change. Use `public/person`, never another model.
- A small `tanziro.com` link, `.mark`, bottom right on every screen, always, once.
- **K** opens the map and trades everywhere. Nothing else may use it.
- **Say what to do here.** The goal changes from place to place, so every arrival and every new goal gets the lower third, a lost player gets a quiet reminder, and every pause shows the goal. `handover/01-game.md`, "Being told what to do". Never a tutorial that stops play.

## 4. Stack

- Vite 8, TypeScript strict, Three.js 0.187.0 pinned, `WebGLRenderer`. No WebGPU, physics library or UI framework.
- DOM and CSS for all UI, from `reference/ui`.
- Fixed 60 Hz step, drawing once a frame. `src/sim`, `src/life` and `src/road` never import Three.js.
- Every number a designer may change is in a tuning file, with its unit in the name.

```
src/life/      the one save, the purse, entering and leaving a trade   (done)
src/cousins/   one folder for each game                                (done)
src/world/     land, props, roads                                      (done)
src/render/    terrain, water, batches, road meshes, scene             (done)
src/sim/       ride and traffic                                        (started)
src/road/      port of reference/journey: departures, fares, work, events
src/ui/        port of reference/ui
src/audio/
```

## 5. Publishing

Build into `/docs` on `main`, `base: './'`. `public/.nojekyll` goes along with every build. Push straight to `main` after every milestone. Never use GitHub Actions.

## 6. Look

- World: flat-shaded low poly, vertex colours, one material, calm natural colours. `src/render/look.ts` as it is.
- UI: pixel art, one UI pixel is 2 CSS px. Only the sizes in `pixel.css`. No rounded corners, blur, gradients or italics. Panels hug their content. Mustard marks the one main action. Red means danger only. Add no decoration.
- At least 70% of the frame is ground or water the player can enter. Never an empty frame.

## 7. Targets

Phone: 60 fps, 120 draw calls, 200k triangles. The road runs at 43 to 74 calls and 150k to 165k today: keep it there. First playable view within 5 MB. Nothing allocates per frame.

## 8. Known traps

- `THREE.Timer`, not `Clock`. `PCFShadowMap`, not the soft one. Models have the front at +Z.
- Water is `R > 128` in chunk data. Chunks marked `s` are open sea and have no file.
- A place is saved **after** its last frame, so always leave through `stage.close()`, never by removing the iframe.
- All games share one origin with this one on GitHub Pages: storage keys start with `open-bengal.`, caches with `open-bengal-`.
- Traffic keeps left.

## 9. Keep current

Write `handover/STATUS.md` after every milestone: done, reused from where, changed, next. After a break, read it first.
