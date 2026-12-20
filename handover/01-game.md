# The game

You have one life in one country. You travel, you work, you change your work, and the country stays joined up underneath.

## The loop

1. You are somewhere on the road: at a terminal, in a window seat, on the step of a truck.
2. You go somewhere. Because there is a job to deliver, because a trade is waiting there, or to see it.
3. You get down and take up a trade, or press **K** and switch to one from anywhere.
4. You work in that game for as long as you like, with your own purse.
5. What you earned comes away with you, and the road goes on from where you left it.

There is no end and no losing. Each trade still has its own ways of going wrong.

## Two ways to get anywhere

| | By road | By the map |
|---|---|---|
| How | Buy a seat, thumb a lift, cross by ferry, walk in at the stop | **K**, pick a place or a trade, **Be there** |
| Takes | A bus ride of 1 to 9 minutes of play, less if you sleep | About 2 seconds |
| Gives | Work, pay, people, the country | Nothing. It is never punished |

**Switching is always free, from anywhere, at any time.** Never charge for it, lock it or make it wait. It is there because the owner asked for it.

## You

- One person, chosen once at New life: Rahim or Rima. The same head, skin, hair and build on the road and in every game. Only the clothes change with the trade.
- **One purse**, in taka, and a second fold of rupees for Kolkata. It goes into the trade's own pocket when you arrive and comes out when you leave.
- **What a trade was lent to start with stays there** (its float): Tk 800 in the ambulance, Tk 3,000 in the shampan's tin, ₹1,800 on the cart. So a trade never opens empty, and nobody carries its stake away.
- **Each trade keeps its own clock.** It stops when you leave and goes on when you return. The road has its own clock too.

## Being told what to do

Every place has a different game in it, so the player is told what to do **every time the goal changes**, and never stopped to be told. It works today, over the road and over all eight games, from `src/life/notes.ts`, `src/life/lost.ts` and `src/ui/lower-third.ts`.

| When | What | How long |
|---|---|---|
| **Arriving** in a trade for the first time | The lower third: badge, the place in both scripts, the job, the goal in one line, the three keys that matter | 9 s |
| Arriving **again** | Where you left it: its clock, what you were doing, the one key for it | 5 s |
| A new goal **on the road**: getting on, getting down, the step of a truck, the ferry, the border | The same lower third with the road's words, from `ROAD` in `notes.ts` | 7 s |
| Looking **lost** | One quiet line: what to do now. From the second time, with its key | 6 s |
| **Paused**, here or inside a game | The same lower third, at the bottom, for as long as the pause is up | Until play |

**Lost** means one of these, and only after 40 s in a place:

- No key and nothing gained for 25 s. Someone who has left the keys for 2 minutes is away: say nothing.
- Playing for 80 s with nothing gained, and ending up within a third of the ground they covered: going round in circles.
- Nothing gained for 5 minutes, whatever they do.

At most 3 reminders in a visit, 3 minutes apart. A map, a card or a pause stops the clock. "Gained" is any change in what the trade's `progress()` reads from its saved run, so a long drive that is going somewhere is never mistaken for being lost.

The words come from each trade's `cousin.json` (`goal`, `keys`) and `adapter.ts` (`now()`), so a new game brings its own. Lower left, where none of the games has anything but its gauges, above them. On a phone: centred, words only. It never takes a click. A setting turns reminders off.

## On the road

One second is one minute. A coach at 54 km/h is 90 metres of game road a second. Every time and distance shown is true.

| Aboard | What you do |
|---|---|
| Window seat | Look out. `C` looks round. `Z` sleeps to your stop, or to the next thing that happens |
| Someone aboard | A hawker at the step, a man beside you with something to send, a photo. You have 6 to 20 seconds. Letting it pass is fine |
| Tea break | Coaches stop for 20 minutes about every 130 km. Walk about, eat, ask for work |
| A truck, as helper | Free ride and food. Call the gap: hold him back or wave him past. Watch the ropes. Wrong calls cost the load, never the crash |
| A truck, driving | After 3 trips with a driver who knows you. You steer, at the same speeds |
| Get down | `E` at any stop. From a truck, anywhere |

- **Food, water and sleep** run down slowly. Empty means slower walking and a darker edge to the screen, nothing worse.
- **No one dies on these roads.** No crashes, no bodies. Near misses, horns, a driver's word.

## Between places

- **The ghat.** At Paturia the bus goes onto the ferry and you can walk its deck. Or take the nouka tied up below, and you are the majhi.
- **Padma Bridge.** The first crossing is a moment. Launches pass under you.
- **The border at Benapole.** Open 06:00 to 18:00. A passport, money changed, a walk across, and the Kolkata coach.
- **The rest of your life is in sight.** Where a trade stopped near the road, it is there as you pass: your ambulance at Gabtoli, your shampan at anchor off Kuakata.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Map and trades | K | The map button, top right |
| Walk | WASD or arrows | Left thumb |
| Do, board, get down | E | Right button |
| Sleep | Z | Moon button |
| Look round | C, then drag | Drag |
| Choose | 1 to 5, Enter | Tap |
| Work, your load | J | Bag button |
| On a truck: hold, go, ropes | A, D, R | Two side buttons, and one on the ropes panel |
| Pause | Esc | Pause button |

Inside a trade, its own keys work, and K.

## Never

- No real accident, strike, shortage, party or person. No real bus company or transport union: buses have colours, not names.
- No bribes, no police as a threat, no smuggling. The border is only slow.
- Truck drivers and helpers are skilled people with names, not comic relief.
