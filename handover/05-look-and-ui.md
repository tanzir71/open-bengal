# Look and UI

A calm low-poly world, and a crisp pixel-art interface on top. The same as the eight games, so nothing seems to change when you switch.

Figma: https://www.figma.com/design/Y8kwqM9epUuyx4ZvSnOUiW/Open-Bengal. 21 screens in rows of five, the five phone layouts below them.

The same screens are live HTML in `reference/ui`. **Where Figma and the HTML differ, follow the HTML.** Pictures are in `handover/screens`.

## Screens

| | | Milestone |
|---|---|---|
| 01 Title | Continue says where you are | 1 |
| 02 Regional map | Places left to right by pin. Yellow: be there now. White: go there by road | 1 |
| 03 Your trades | One card for yourself and one for each cousin, 1 to 9 for the first nine | 1 |
| 04 The lift | Two seconds over the map while a trade loads | 1 |
| 05 At the terminal, 06 On the bus | | 2 |
| 07 Someone aboard, 08 Tea break | | 4 |
| 09 Asking for a lift, 10 Calling the gap | | 3 |
| 11 Padma Bridge, 12 Road meets river, 13 The border | | 5 |
| 14 Work for the road, 15 Delivered | | 4 |
| 16 In a place, 17 Pause, 18 New life | Pause shows the goal | 1 |
| 19 Arriving, 20 Looking lost, 21 Arriving on foot | Working today in `src/ui/lower-third.ts`. The screens are the target for its look | 1 |
| p1 to p5 | Phone layouts | 1 and 7 |

Text in `screens.js` is sample text. The numbers in it came from the real rules (`reference/ui/data.mjs`), so they are the right size and shape.

### Room for more trades

There are nine cards today. Chittagong, Bogura and Rajshahi make twelve, and there will be more.

- **Your trades** is a row that scrolls sideways, 142 px a card, nine in view at 1440 px, the chosen one always in view. Number keys reach the first nine.
- **The map** draws a pin for each cousin. If two pins are under 30 px apart, the one you are not on steps aside.
- **New life** shows "at work" as a row that takes what fits and leaves the rest out.
- Portraits are `person_<id>_m.png` and `_f.png`. If one is missing, draw `person_road_m.png`: a card is never empty.

## The pixel UI

Port `pixel.css`, `pixel.js`, `parts.js` and `icons.js`. A typed `pixel.ts` is in `places/rivers/src/ui`.

- **Grid.** One UI pixel is 2 CSS px. On screens under 900 px wide, use the phone layouts. Over 2,200 px, scale the whole UI by 1.5 or 2.
- **Size.** Panels hug their content. Make room by cutting words. On the road the HUD is four corner pieces, the journey strip and one line of keys.
- **Type.** Jersey 10 at 18.667 for detail, 37.333 for card titles, 56 for page titles, 74.667 for the title. Jersey 15 at 27 for names, labels and buttons. No other sizes, no italics.
- **Bangla.** `bangla()` draws a bold font at 14, 18 or 20 px, keeps only solid pixels and scales them up. Cache it. Always set `aria-label`.
- **Panels.** `panelCss()` makes nine 9-slice borders once at start.
- **Centring.** Flat panels (ink, line, pick, slot) get equal padding above and below. Bevelled ones (paper, mustard, red, teal, mint) get 4 px more below. `pd()` does it. Text goes in a flex row, never bare.
- **Icons** are 24 px on a 12 x 12 grid. **Sprites** are shown at their own size and never scaled.
- **Motion.** Steps, not easing: 2 to 4 frames.

| Colour | Hex | Use |
|---|---|---|
| ink | #0E2A2E | Panels, outlines |
| raise | #1B464A | Insets |
| paper | #F1EDDD | Cards, main text |
| shade | #CFC7A6 | Lower edge of paper |
| muted | #A3BDB5 | Second text on ink |
| muted on paper | #4F6966 | Second text on paper |
| mustard | #F0B32E | The one main action, rewards, the road on the map |
| red | #E2502F | Danger only. You, on the map and the journey strip |
| teal | #1E7A78 | Water on the map, numbers on paper |
| mint | #86C5AE | Safe, full |
| sky | #58B0D0 | Water to drink |

**Watermark.** `tanziro.com`, bottom right of every screen, 24 px from the side, 12 px from the bottom. In play, `K Map and trades` stands to its left.

## The road in 3D

`src/render` runs today, at 43 to 74 draw calls. `reference/lookdev` is the picture to match: stalls, people, lamps, ferry, border. It is not optimised and is not the way to draw it.

- Camera: orthographic, from +x +z, looking down at 35 degrees. View height 62 m aboard, 46 to 52 m at stops, 74 to 84 m at a ghat or a great bridge.
- Moods: day, dawn, fog, night. Headlights are flat additive cones on the road.
- You ride near the middle of the frame with a little more road ahead than behind.

### Models

553, from all eight games, listed in `public/models/index.json` with their file. Load by name with `load()` in `src/render/models.ts`.

| For | Use |
|---|---|
| Rides | `bus_red`, `bus` (coaches), `bus_green`, `bus_blue` (local), `truck`, `leguna` |
| Around them | `cng`, `rickshaw`, `motorbike`, `suv_white`, `car_silver`, `car_black`, `car_white`, `double_decker` |
| Stops | `shop_row`, `tea_stall`, `coconut_cart`, `milestone`, `border_post`, `barrier` |
| Water | `k_type_ferry`, `passenger_launch`, `bulkhead`, `engine_nouka`, `dingi` |
| You | `public/person/road_m.glb`, `helper_m.glb` and the two `_f` |

There is one `truck` and it is already painted. There is no inter-city coach, toll plaza or highway hotel of their own yet: see `open-gaps.md`.
