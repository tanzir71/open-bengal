# Open Bengal · মুক্ত বাংলা

[Play in your browser](https://tanzir71.github.io/open-bengal/)

Open Bengal is a browser game about travelling through Bangladesh and working along the way. Start at Mohakhali bus terminal in Dhaka. Choose a bus, ask a truck driver for a lift, or earn your fare by taking a delivery. The roads connect 76 stops and cross the border to Kolkata.

## Your first journey

Choose **New life** and start as Rahim or Rima. Open **Departures**, pick Kuakata and buy a seat. You can watch the road from the window or sleep between stops. When you reach the coast, walk up to the fishing sign or tap the job to take a shampan out to sea.

Press **J** or tap **Take a job** at a stop. The button turns yellow when a local trade is available. In Kolkata, choose **Food vendor** to pick a pitch, buy ingredients and cook to order. Deliveries and trades in other places appear further down the board.

Press **K** anywhere to open the map. You can take up another trade in the middle of a journey. When you return, your bus is where you left it and the money you earned travels with you.

| On the road | Keyboard |
|---|---|
| Walk or steer | WASD or arrow keys |
| Board, get down or use a nearby entrance | E |
| Map and trades | K, then Tab to change views |
| Choose a trade | Left or right, then Enter |
| Local trades, deliveries and past journeys | J |
| Ask for a truck | T |
| Sleep or wake up | Z |
| Look around or take a photo | C and drag, or P for a photo |
| Pause, settings and album | Esc |

On a phone, turn the screen sideways. Use the thumb pad to walk, drag the view to look around and tap **Map and trades** to switch.

## Saves and offline play

This browser saves your life on this device. Choose **Save a copy** on the pause screen to download a backup. **Bring old saves** on the title screen can restore a life or copy one of your standalone games into an unused trade. Photos and settings stay on the original device.

Keep the page open while the road and the trades you visit download in the background. Check **Settings** for offline readiness.

## About me

I’m [Tanzir Rahman](https://tanziro.com/). I make browser games about places and the work people do there. I built Open Bengal because I wanted to finish an ambulance shift in Dhaka, catch a bus to the coast and go fishing as the same person. The stretch of road between those two jobs became a game of its own.

## Run locally

With a current Node.js installation, run `npm ci` and `npm run dev`. The game copies and world data are included. `npm run build` type-checks the host and builds the static site in `docs/`. GitHub Pages serves that folder from `main`.

## Check a build

After `npm run build`, run `npm run check:road` for the 7,200-job simulation and `npm run check:journey` for routes, deliveries, crossings, truck driving and reminders. `npm run check:cousin` checks the standalone source folders.

With Chrome installed, `npm run check:stitch` opens each trade twice. `npm run check:play` covers keyboard and touch journeys. `npm run check:switch` visits every pair of trades with both characters. `npm run check:offline` covers interrupted saves, backup restoration and offline play.

`npm run check:frame` measures how much of the rendered scene shows unobstructed ground or water before the controls are drawn. It checks all 76 stops and samples the roads. Set `ALL=1` for extra road samples or `VIEW=desktop` for the wider layout. `npm run check:mobile` measures the first download and a minute on a coach in a touch viewport. Both checks use the computer's GPU. Use a physical phone to verify device performance.

[Adding a game](ADDING_A_GAME.md) · [Development status](handover/STATUS.md) · [Credits and data licences](handover/credits.md)

Map data © OpenStreetMap contributors. Water data from EC JRC/Google and land cover from ESA WorldCover. Routes are simplified. Fares, timetables and border rules are fictional and unsuitable for planning travel.
