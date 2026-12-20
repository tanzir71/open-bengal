# Open Bengal (মুক্ত বাংলা)

[Play Open Bengal](https://tanzir71.github.io/open-bengal/) · [Current setup and controls](README.md) · [Milestone log](handover/STATUS.md)

The original build handover follows. The repository and GitHub Pages site are already live.

One country to live in. Ride a bus or hop on a truck anywhere between Tetulia, Teknaf, Kuakata and Kolkata, on the real highways. Where you get down, you can take up a trade: drive the ambulance in Dhaka, fish from a shampan at Kuakata, pick tea in Sylhet, weave in Sonargaon. Every trade is one of your finished games, running inside this one. You stay the same person with the same purse. Only your clothes change.

The name lives in `reference/ui/game.js`.

## Start Codex

1. Open this folder in Codex: `C:\Users\tanzir\Desktop\game-stack\open-bengal`. It reads `AGENTS.md` by itself.
2. Make an empty GitHub repo called `open-bengal` and tell Codex its address if it asks.
3. Paste:

```
Read AGENTS.md, then handover/07-reuse-map.md, then handover/02-milestones.md. Reuse the code that is already in this folder and in the games it lists before you write anything new. Build milestone 1 now and push it to main so I can play it on GitHub Pages. Then carry on through milestones 2 to 7 without stopping, pushing each one. Do not write tests or polish checks until milestone 8. After each push, tell me the link, what I can play now, which files you reused, and anything you changed from the handover.
```

For a long unattended run, put the same text after `/goal`.

## See it before any code is written

This already runs. In this folder: `npm ci`, then `npm run dev`, and open the address it prints. You are on a coach from Mohakhali to Cumilla, and a lower third says what you can do. Press **K**, pick a trade: it tells you its goal as you arrive, reminds you if you look lost, and shows it again when you pause. Press **K** and come back. The list is plain on purpose: milestone 1 gives it the real screens.

Run `npx serve .` for the two references:

- `reference/ui/index.html`: 21 screens and 5 phone layouts, as live HTML and CSS
- `reference/lookdev/index.html?shot=highway`: the look of the road. Other shots: padma, night, terminal, teabreak, ghat, border, hills

Figma: https://www.figma.com/design/Y8kwqM9epUuyx4ZvSnOUiW/Open-Bengal

## Adding another small game later

Tell any coding agent, in this folder:

```
Read ADDING_A_GAME.md and add <game> to Open Bengal.
```

It works for a game that exists and for one that does not yet.

## What is here

| Folder | What |
|---|---|
| `AGENTS.md` | Rules, and where every project is |
| `ADDING_A_GAME.md` | How a new game becomes a place |
| `handover/` | Game, milestones, world, stitching, look, road and work, reuse map, credits, open gaps |
| `src/` | The part that runs today: the country, the road, the switch, the purse, the save |
| `src/cousins/` | One folder for each game: what it is, where it lives, how to read its run |
| `places/`, `public/places/` | The eight games, copied in by a script. Never edited by hand |
| `public/person/` | You, in ten sets of clothes, as a man and as a woman |
| `public/world/` | The country: 866 land chunks, 111 roads, 76 stops |
| `reference/` | Screens, look and road rules to port |
