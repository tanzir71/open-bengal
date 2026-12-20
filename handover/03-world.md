# World data

One country, already baked. Load it, do not make it again. `src/world/world.ts` reads the land, `src/world/roads.ts` the roads.

## Scale

- **1 game metre = 10 real metres.** x runs east, z south. 59,392 x 77,824 m, Kolkata to the Myanmar coast, the Assam plain to the Bay.
- Show players real kilometres: game metres / 100.
- `x = (lon - 87.6) * 10220.34`, `z = (26.6 - lat) * 11119.5`. Use `country(lon, lat)` in `src/life/roles.ts`.
- The road, the river and the air share this ground. Thirteen Rivers and Pokkhiraj run on the same 866 chunks, byte for byte, so what you see from the bus is what the majhi sails past.

The other games have maps of their own, each a closer look at one spot. `from()` in their `adapter.ts` says where on the country they lie:

| Trade | One of its metres is | Its 0, 0 |
|---|---|---|
| Dhaka, Sonargaon | 2 real metres | 90.33 E 23.885 N, 90.604 E 23.656 N |
| Rangamati | 5 | 92.025 E, 22.998 N |
| Kolkata | 6 | 88.3515 E, 22.5645 N |
| Kuakata | 10 | 90.1197 E, 21.8211 N |
| Sylhet | about 10, swollen round its places | 90.955 E, 25.262 N |

That change of scale is why a trade is entered through a lift or a gate, not by driving over an edge.

## Files in `public/world`

| File | What |
|---|---|
| `manifest.json`, `chunks/{cx}_{cz}.rvc` | The land: 866 files. 236 more are open sea, marked `s`, with no file |
| `roads.json` | 107 junctions and 111 roads, 2,742 real km, 81 bridges |
| `stops.json` | 76 stops: 15 terminals, 45 town stands, 7 highway food stops, 6 ghats, 2 at the border, 1 beach. 4 are in India |
| `places.json`, `routes.json`, `rivers.json`, `bridges.json`, `mission_sites.json` | From Thirteen Rivers: river towns, shipping lanes, named rivers, river bridges, job sites |

The coarse planes the road uses (country, water type) are in `public/places/sky/world/region`, 32 m to a pixel.

### Land chunks

Gzip. Three planes of 258 x 258 bytes: 256 cells and one of overlap on each side. A cell is 8 m, a chunk 2,048 m.

| Plane | Meaning |
|---|---|
| R | Distance to the shore in metres: `(R - 128) / 2`. Over 128 is water |
| G | On water: depth in decimetres. On land: height in metres x 2 |
| B | On water: water type. On land: 1 paddy, 2 grove, 3 hill forest, 4 mangrove, 5 reed wetland, 6 sand char, 7 grass, 8 town, 9 beach, 10 flood field |

### roads.json

`{ a, b, ref, lanes, m, bridges, p }`: the two junctions, "N1", lanes on each side (1 or 2), metres, `[from, to]` metres along it for each bridge, and the line as `x0, z0, x1, z1, ...`.

`openRoads()` gives you:

| | |
|---|---|
| `near(x, z)` | The nearest road within about 64 m: which, how far along, how far off |
| `point(road, s, off)` | A spot on it and which way it runs. `off` is metres to the right of the way it was drawn |
| `deck(road, s)` | How high it stands there. Bridges 5.2 m, the great ones 11 m, so launches pass under |
| `way(from, to)` | The roads between two stops, each with the way it is driven |

A road has no fixed direction. Anything that should face the camera or stand on a certain side must work it out, as `front` does in `reference/lookdev/main.js`.

### stops.json

`{ id, en, bn, kind, node, x, z, country, links }`. `links` are the next stops along the road and the metres to them. The journey rules need nothing else.

## Rules

- **The land meets the tar.** `world.ground()` is level under a road, banks down to the field and ramps up to a bridge. Ask it for every height.
- **Props keep off the road and never stand between it and the camera.** `scatterTile()` does both.
- **Roads were moved off rivers.** Rivers are wider here than in life, so a road that runs beside one in life was pushed to its bank.
- **Nothing about the land is stored.** Trees and houses come from a hash of where they stand, so everyone sees the same ones.
- Borders follow the country plane. A game map, not a legal one.

To add a stop or a road: `handover/tools/map/README.md`.
