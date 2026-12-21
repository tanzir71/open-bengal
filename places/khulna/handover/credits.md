# Credits and licences

## On the title screen

`Map: OpenStreetMap and Overture Maps, ESA WorldCover, EC JRC/Google` (the `credit` line in `reference/ui/game.js`). The full lines below go on the credits screen.

## Map data

| Source | Used for | Licence | Line to show |
|---|---|---|---|
| OpenStreetMap, through Overture Maps (release 2026-12-16.0): transportation, base water, land use, infrastructure, divisions | Roads, lanes, rivers, ponds, the district boundary | ODbL 1.0 | © OpenStreetMap contributors, available under the Open Database License. Overture Maps Foundation, overturemaps.org |
| Overture Maps places | Place names checked against it | CDLA Permissive 2.0 | Overture Maps Foundation, overturemaps.org |
| ESA WorldCover 10 m 2021 v200 | Land cover: fields, trees, towns, mangrove, wetland | CC BY 4.0 | © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium |
| JRC Global Surface Water 1.4, occurrence | Dry-season and monsoon water edges | Copernicus, free with acknowledgement | Source: EC JRC/Google |

The baked world in `public/khulna/world` is a derived database of ODbL data. Publishing it in the game is fine; the credit line must stay, and anyone may ask for the derived data, which is already in the repo.

## Everything else

- Type: Jersey 10 and Jersey 15 by Sarah Cadigan-Fried, Anek Bangla by Ek Type, under the SIL Open Font License
- Icons: pixelarticons by Gerrit Halfmann, MIT. Firefly, jar, egg, duck, fish, coconut, sprout, snail, sack, net, van, pot, spray, tide, salt, sun up and bed drawn for this game
- Models: made for this game with `handover/tools/models` in Blender's Python, no third-party meshes
- Three.js, MIT
- Music and sounds are detailed below.
## Game audio

Original arrangements for morning, night and storms use Web Audio, with a 146.88-second six-beat cycle. No music files or external music service are required.

The duck, hen, cricket, frog, van bell, chain, splash, sack, rain, launch horn, market murmur, firefly and picking cues are synthesized with original parameters in [audio.ts](../src/host/audio.ts) using [ZzFX 1.4.0 by Frank Force](https://github.com/KilledByAPixel/ZzFX), MIT. Each uses the [ZzFX licence](../public/khulna/licences/zzfx.txt). No recorded samples are used.

[Font, icon, Three.js and sound licences](../public/khulna/licences/) are included with the static game.
