# Open gaps

## Decide

| Gap | What to do |
|---|---|
| **No coach, highway hotel, bus counter or toll plaza of their own.** The road uses buses, trucks and stalls borrowed from the eight games. City buses stand in for chair coaches | It plays without them. The owner decides whether to have them made |
| The name is "Open Bengal", মুক্ত বাংলা. Neither was checked for other games, apps or groups that use it | Search before buying a domain. The name lives in `reference/ui/game.js` |
| Kolkata is in the game and "Bengal" can be read as a claim about a border | The credits say it is a game map. Keep the border drawn |

## Playtesting and devices

| Gap | What to do |
|---|---|
| Automated journeys cannot tell us how the road feels | Ride for an hour. If it drags, raise `cruiseMps` first. Change fares last |
| A ride of 3 minutes may be too long to watch or too short to rest | Sleeping (`Z`) is the answer to the first. Make it good |
| Network speed and CPU load affect cold switches. Local Chrome measurements are in `STATUS.md` | Check fresh visits on the public site over a mobile connection as well as repeat visits |
| A touch viewport still uses the computer's processor and graphics card | Measure sustained frame rate, memory and switch times in Android Chrome and iPhone Safari. Check portrait and landscape controls |
| Calling the gap and the ropes are described, not built | Make the first version in an afternoon and change it by feel |

## J2 · Joining four trades

These are the open items from the joining handover. The four original games are unchanged.

| Where | What remains |
|---|---|
| Port worker on the trades card | The man's legs end at 0.34 m and his shorts start at 0.51 m. The gap is clearest on the card. Any repair to `docker.glb` and `lasher_b` belongs in High Water's model kit, with its owner's decision. |
| Leaving a district | Sonadanga opens Jonaki's “Beyond Khulna” card. The port exit has no road connection. Use K and **Return to road**. Linking either exit to a stop would require work in the shared bridge. |
| Doi Pata | The game opens its own pause card on return. Choose **Back to play** to continue. The arrival goal can appear alongside it. |
| Small screens | At 844 × 390 the arrival goal briefly covers part of Jonaki's “Pick okra” prompt. In High Water it touches the top left of **Sampan**. The **J · Jobs** row was readable in this capture but can overlap at other widths. **Map and trades** also covers part of the games' top-right displays. Check spacing on physical phones. |
| Time away | Each trade waits where it was left. Jonaki's neighbour care through `passTime(..., { away: true })` stays inactive. |
| Port dues | High Water takes dues from the working pocket, which includes the shared purse. Spending time in port can reduce what comes back. |
| Port animation | High Water nests `@keyframes blink` inside `.ctg-port`. Vite warns and browsers drop the animation. The fix belongs in the original stylesheet. |
| Trade shortcuts | Keys 1–9 select the road and first eight trades. Use the arrows or scroll the cards to reach all twelve. |
| Bangla | The four games supply the wording for their signs and arrival goals. A native reader still needs to check it in context. |

## Not checked

| Gap | What to do |
|---|---|
| The Bangla was not read by a second reader: 76 stops, the signs, the name | The owner reads `stops.json` once |
| Fares follow the long-distance rate of Tk 2.40 a km set in September 2026. Coach and truck fares, speeds and waits are estimates | Fine for a game. Never call them real |
| Trucks in Dhaka only from 22:00 to 06:00: the city does limit hours for heavy vehicles, the exact ones today were not confirmed | A rule of the game |
| Benapole's hours and 1.42 taka to a rupee were not confirmed | A rule of the game |
| Who makes and wants each of the 18 goods comes from common knowledge, not from trade figures | Fix any the owner knows to be wrong in `goods.js` |
| Sylhet's place on the country map is right to within a few kilometres, because its own map swells | Only moves a pin |

## Known and accepted

- Each trade keeps its own clock and weather. It can be night on the bus and noon in Sonargaon.
- Roads were moved off rivers that are wider here than in life, and all bridges but their length look alike.
- The pilot's game has one pilot. Her file is swapped for the woman's, but a downed pilot you rescue there wears your face.
- In Kuakata and the rivers, other boatmen are built from the same family of models, so they look like cousins of yours.
- The hill road to Rangamati is forest. The old 38% ground reading no longer reproduced. The lowest of three Ghagra–Rangamati samples in J2 was 85.16% on desktop and 88.64% on touch.
- `reference/lookdev` draws up to 3.3 million triangles. It is a picture. `src/render` is the way to draw.
