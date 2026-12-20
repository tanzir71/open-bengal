# The road and its work

The rules run today in `reference/journey`, plain JavaScript with no page and no Three.js. **Port them to `src/road` without changing their logic.** Every number is in `tuning.js`.

Try them: `node reference/journey/ask.mjs mohakhali kuakata 06:40` plans a trip.

## Clock and speed

1 second of play is 1 minute. Coach 54 km/h on average, local bus 40, truck 42. Aboard you move at 90 m/s, or 26 m/s while someone is talking to you or you are looking round. The road's clock slows with you.

## Rides

| | Local bus | Chair coach | Truck |
|---|---|---|---|
| Fare a km | Tk 2.40, at least 10 | Tk 2.90, at least 60 | Tk 0.90, at least 30. Free as helper |
| One every, by day / night | 12 / 60 min | 35 / 70 min | 40 / 18 min |
| Runs | 05:00 to 23:00, up to 110 km | All day, up to 900 km | All day, up to 600 km |
| Stops | Everywhere | Terminals and towns, food every 130 km | Where you ask |
| You may carry | 2 | 4 | 60 |

Terminals have 1.7 times as many, Dhaka's four 3 times.

- `departures(net, seed, stop, t, span)`: what leaves. The same seed, stop and minute always give the same board, so nothing about it is saved.
- `plan(net, seed, from, to, t)`: up to three ways there. Soonest, cheapest, and by truck.
- `schedule()`: each leg with its times, with the ferry, the border and the food stop in it.
- `events()`: what will happen on a leg, and where.

## What happens on the way

| | Each 100 km | Aboard | Seconds | What you do |
|---|---|---|---|---|
| Hawker | 1.6 | Buses | 6 | Buy, or not |
| Someone beside you | 0.7 | Buses | 10 | Take a small errand |
| Level crossing | 0.35 | All | 9 | Wait. A train goes by |
| Puncture | 0.18 | All | 14 | Get down. Hold the lamp, it goes quicker |
| Fog | 0.5, winter nights | All | 20 | Slow. On a truck, call the edge of the road |
| Rain on the load | 0.7, monsoon | Truck | 12 | Pull the sheet over |
| Load shifts | 1.1 | Truck | 5 | Tighten the ropes |
| A gap | 2.6 | Truck | 4 | Hold him, or wave him past |

Never two at once. None of them ends a journey.

**Calling the gap.** A bar fills while the gap is open. Wave at the right time and he is past. Wave late and he brakes hard: the ropes lose 10%, the horn says what he thinks. Hold him when it was clear and you lose a little time and some trust. He never crashes.

**Trust.** One a trip, 0.08 for a good call, half lost for a spill. At 3 he lets you drive. Drivers are people you meet again: name, age, road, load.

## Work

Three offers at every stop: calm, fair, bold. Where nothing heavy fits, two.

| | How far | Such as |
|---|---|---|
| Calm | 20 to 110 km | A lunch box, exam papers, spectacles |
| Fair | 70 to 280 km | Curd, jamdani, medicine |
| Bold | 220 to 900 km | Hilsa on ice, a truck of mangoes, books from College Street |

- 18 goods with where they are made, who wants them, their season and how long they stay fresh. 10 kinds of errand.
- Pay is a base and an amount for each km, and grows to 1.9 times with trips done. Fresh goods pay 1.35 times.
- Late pays half. Spoiled pays a quarter. Nothing pays nothing.
- Kolkata needs the passport. Trucks of goods never cross.

`offers(net, { seed, at, done, season, keys, recent })` and `settle(job, minutes, whole)`.

## Ferry, border, trucks in Dhaka

- Paturia to Daulatdia: wait 25 minutes, cross in 30, Tk 40.
- Benapole: 06:00 to 18:00, 55 minutes, 1.42 taka to a rupee.
- Trucks are inside Dhaka only from 22:00 to 06:00.

## Checked by the bot

`npm run check:road`: a pretend traveller, 120 lives of 60 jobs.

| | |
|---|---|
| Jobs done without a dead end | 7,200, over 1.54 million km |
| Stops used | 76 of 76 |
| First ride comes in | 5 minutes in the middle, 11 at the worst tenth |
| A ride lasts, in play | 179 seconds in the middle, 525 for the longest tenth |
| Late | 7.8% |
| Pay for a job | Tk 1,492 on average |
| No ride within 12 hours | 1.9%, all at small stops at night |

A bot has played these numbers. No person has.
