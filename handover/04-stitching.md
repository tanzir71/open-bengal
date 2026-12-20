# How eight games are one

**The save is the seam.** All eight keep their whole run as plain JSON, through the same save module, and come back exactly where they were. So nobody has to merge eight engines. Open Bengal hands each game its own shelf in one save, opens it in a frame, and takes it down again.

```
Open Bengal (index.html)
  the country, the road, the map            src/
  one save: purse, shelves, floats, road    src/life/
    └─ a trade, in a frame                  places/<id>/index.html
         bridge.js runs first               public/places/bridge.js
         then the game, as it always was
```

Closing the frame frees everything that game ever made: its scene, its sounds, its timers. Nothing is torn down by hand, and a fault in one game cannot hurt another.

## A visit, step by step

1. `stage.show(id)` leaves the last trade, opens the frame, hidden, and the lift covers it.
2. `bridge.js` runs before the game. It asks the host for this trade and gets its shelf, its first buttons and your clothes.
3. The game's `localStorage` is now that shelf. Its player model is now you, dressed for the trade.
4. **If there is a run:** your purse goes into its pocket, the run's player is made the man or woman you are, and the bridge presses "resume".
5. **If there is none:** the bridge presses the game's own new-run buttons, has it saved, and starts again from 4.
6. The frame is shown. The title screen was never seen.
7. **K**, or the game going back to its title, brings up the regional map. While the game's pause card is up the bridge says so, and the host shows the goal. Every key and tap is passed on too, so the host can tell when someone is lost. See `01-game.md`.
8. `stage.close()`: save, shut the shelf, take the frame down, then move the money. **In that order.** A page saves once more as it goes, and that late save must not undo the move.

## Money

`enter()` and `leave()` in `src/life/life.ts`.

- On the way in, the whole purse goes into the trade's pocket, so its shops and prices simply work.
- On the way out, everything above the trade's **float** comes back. The float is what its first run started with.
- If a trade is poorer than its float when you leave, nothing comes back and nothing is taken.
- If its run ended while you were there, the float is forgotten, and the next visit starts a fresh one.
- Taka and rupees never mix. Only the border changes them.

Purse plus pockets is the same before and after any switch. It was checked through all eight, twice round.

## One person

- `npm run places` ends with `dress.mjs`: one man's head and one woman's head, put on each game's own player model, with the same skin and height. Every joint and socket the game animates is kept.
- They are in `public/person/<id>_m.glb` and `_f.glb`, and `road` and `helper` for the two of you out here.
- `bridge.js` swaps the file as the game loads it. The games' own copies are untouched.
- `lead()` in each adapter also sets the run's own choice, because Sonargaon and Sylhet start as a woman and the others as a man.

## What one save holds

```
{ version, seed, who, purse: { Tk, ₹ }, role, float: { id: n },
  shelves: { id: { the game's own keys } },
  road: { t, stop, ride } }
```

Two slots written in turn, each with a checksum, by `src/life/save.ts`. With all eight trades started it is about 110 KB a slot, far under the 5 MB a browser gives. `leave()` keeps only the newest of a game's two slots.

## When a game needs to be different here

In this order:

1. Its `adapter.ts` or `cousin.json`.
2. `public/places/bridge.js`, for that id, with a comment on why.
3. Its own repo, with the owner's yes, then a new commit in `cousin.json`.

Never in `places/`. It is overwritten.

## Size

Three.js is built once and shared: 164 KB. Each game adds 50 to 100 KB of code. `docs/` is about 112 MB in all, nearly all of it maps and models that load only when you go there.
