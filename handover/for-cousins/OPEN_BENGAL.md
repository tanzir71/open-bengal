# This game will join Open Bengal

**Copy this file into the handover of any game that should later become a place in Open Bengal**, and point to it from its `AGENTS.md`. Then build the game as a game of its own. These rules cost little now and save a rewrite later.

Open Bengal is one country made of the owner's games. You ride a bus or truck on the real roads, get down, and take up a trade: a whole game like this one, running untouched inside it. The player stays the same person, with the same purse. Only their clothes change. Everything here exists so that this game can be one of those trades.

Open Bengal is in `C:\Users\tanzir\Desktop\game-stack\open-bengal`, and will be at `https://github.com/tanzir71/open-bengal`. Nothing in this game needs to know about it, import from it or link to it.

## The rules

1. **It builds the family way.** Vite, strict TypeScript, Three.js 0.187.0, started by `/src/main.ts` from `index.html`. No other run-time package unless Open Bengal has it too.
2. **It loads by relative path.** `./world/map.json`, never `/world/map.json`. It will live one folder down.
3. **Its title screen has `data-act="new"`**, and `data-act="resume"` when there is a run to go on with. No screen in play shows "new" without also showing "play". `data-do`, `data-menu` and `data-action` are read the same way.
4. **The whole run is plain JSON**, saved by the family's `save.ts`: keys `<key>.run.a` and `.run.b`, each `{ v, n, sum, body }`. Nothing that matters lives anywhere else. Resuming puts the player where they stopped, somewhere safe.
5. **It saves when the page is hidden** (`pagehide`).
6. **One pocket.** Money is one number in the run, in taka (or rupees, outside Bangladesh). What a new run starts with stays with the trade. Everything above it goes home with the player.
7. **K is never used.** It opens Open Bengal's map everywhere.
8. **The player is loaded by name** from `models/manifest.json` (or another folder in `public`, named in `cousin.json`), has nodes called `head`, `arm_l` and `arm_r`, and comes as a man and a woman, chosen at the start and kept in the run. People from the family's model kit already have all of this.
9. **It stays in its page.** No navigating away, no reaching for `parent` or `top`, no second window.
10. **Its pause card has one button back to play** and leaves the lower left of the screen free. Open Bengal shows the goal there.
11. **The `tanziro.com` link has the class `mark`.**
12. **It is light.** Under 10 MB in `public/`, first view within 5 MB.

## Also

- **The same family.** Build the interface with the family's pixel kit (`pixel.ts`, `pixel.css`, `icons.ts`) and the people from its model kit, in the look of the other games. Open Bengal's `handover/07-reuse-map.md` says where each piece is.
- **A real place, with its spot.** Write down where its 0, 0 is, in longitude and latitude, and how many real metres one game metre is, so it can stand in the right place on the country map.
- **Names that do not change.** The storage key, the `data-act` names and the player model names are how Open Bengal finds things. Changing one later means changing Open Bengal too.
- **One line for what to do.** In at most 60 letters, what a new player does there, and the three keys that matter. Open Bengal shows them as the player arrives.
- **Progress in plain fields.** Jobs done, stage, money: in the run, by name. Open Bengal reads them to notice when a player is lost, and to say what to do next.

## When it is built

In Open Bengal, an agent follows `ADDING_A_GAME.md`, part B then C. With these rules kept, that is two small files and a few minutes.
