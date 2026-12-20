// From reference/journey/test.mjs. Execute the shipped TypeScript rules for 120 lives.
import { readFileSync } from 'node:fs'
import { makeNet } from '../../src/road/net.ts'
import { departures, plan, schedule, events, fare, serves, upTo } from '../../src/road/rides.ts'
import { offers, settle } from '../../src/road/hauls.ts'
import { makeRng } from '../../src/road/rng.ts'
import { LIMITS } from '../../src/road/tuning.ts'
const net = makeNet(JSON.parse(readFileSync(new URL('../../public/world/stops.json', import.meta.url)))),
  N = +(process.argv[2] || 120),
  bad = {},
  say = (k, x) => ((bad[k] ??= []).length < 3 && bad[k].push(x), (bad[k].n = (bad[k].n || 0) + 1)),
  seasons = ['winter', 'summer', 'monsoon', 'autumn']
for (const a of net.stops)
  for (const b of net.stops) if (a !== b && !net.way(a.id, b.id)) say('no way', a.id + '>' + b.id)
// every stop, every three hours: something comes
let waits = [],
  quiet = 0
for (const s of net.stops)
  for (let h = 0; h < 24; h += 3) {
    const d = departures(net, 'w', s.id, 1440 + h * 60, 360)
    if (!d.length) {
      quiet++
      say('nothing comes in 6 h', s.id + ' ' + h)
    } else waits.push(d[0].leave - 1440 - h * 60)
  }
waits.sort((a, b) => a - b)
// same seed, same world
if (JSON.stringify(departures(net, 'x', 'sylhet', 777)) !== JSON.stringify(departures(net, 'x', 'sylhet', 777)))
  say('not repeatable', '')
const seen = new Set(),
  goods = {},
  legs = []
let jobs = 0,
  late = 0,
  money = 0,
  kms = 0,
  slots = { calm: 0, fair: 0, bold: 0 },
  two = 0,
  noPlan = 0,
  rideS = [],
  ev = 0,
  evKm = 0,
  abroad = 0
for (let run = 0; run < N; run++) {
  const seed = 'run' + run,
    season = seasons[run % 4],
    rng = makeRng(seed)
  let at = rng.pick(net.stops.filter((s) => s.country === 'BD')).id,
    t = 360,
    recent = [],
    tk = 1500
  for (let done = 0; done < 60; done++) {
    const keys = done > 8 ? ['passport'] : [],
      ctx = { seed, at, done, season, keys, recent },
      o = offers(net, ctx)
    if (JSON.stringify(o) !== JSON.stringify(offers(net, ctx))) say('offers change', at)
    if (o.length < 2) say('under two offers', at + ' ' + o.length)
    if (o.length < 3) two++
    if (!o.length) break
    for (const j of o) {
      slots[j.slot]++
      if (JSON.stringify(j).includes('undefined') || !(j.tk > 0)) say('broken text', JSON.stringify(j))
      if (!keys.length && net.crosses(at, j.to)) say('abroad without passport', j.id)
      if (!j.far && (j.km < LIMITS[j.slot + 'Km'][0] || j.km > LIMITS[j.slot + 'Km'][1])) say('wrong distance', j.id)
    }
    const j = rng.pick(o),
      ways = plan(net, seed, at, j.to, t).filter((p) => p.legs.every((l) => j.by.includes(l.ride.kind)))
    let arrive, cost
    if (ways.length) {
      const w = ways[0]
      arrive = w.arrive
      cost = w.tk
      for (const l of w.legs) {
        legs.push(l.ride.kind)
        if (!serves(l.ride, l.to)) say('does not stop there', l.to)
        if (l.tk !== fare(l.ride.kind, l.km)) say('fare', l.to)
        for (const g of l.legs) {
          const e = events(seed, l.ride, g, season)
          ev += e.length
          evKm += g.km
          e.forEach((x, i) => i && x.at <= e[i - 1].at && say('events overlap', l.ride.key))
        }
        rideS.push(l.min)
      }
    } else {
      noPlan++
      const s = schedule(net, j.size === 'load' ? 'truck' : 'coach', net.way(at, j.to), t + 300)
      arrive = s.arrive
      cost = fare('coach', j.km)
    } // waits longer: the next board will have one
    const took = arrive - t,
      pay = settle(j, took)
    if (took > j.within) late++
    if (net.crosses(at, j.to)) abroad++
    tk += pay - cost
    money += pay
    kms += j.km
    jobs++
    t = arrive + 30
    at = j.to
    seen.add(at)
    goods[j.good] = (goods[j.good] || 0) + 1
    recent = [...recent, j.good + j.to, 'to:' + j.to].slice(-LIMITS.recent * 2)
  }
  if (tk < 0) say('ends in debt', seed)
}
const miss = net.stops.filter((s) => !seen.has(s.id)).map((s) => s.id),
  q = (a, p) => Math.round(a.sort((x, y) => x - y)[Math.floor(a.length * p)])
if (miss.length) say('never visited', miss.join())
console.log(
  `${jobs} jobs in ${N} runs, ${Math.round(kms).toLocaleString()} km. Stops used ${seen.size} of ${net.stops.length}. Goods ${Object.keys(goods).length}. Abroad ${abroad}.`,
)
console.log(
  `Late ${((late / jobs) * 100).toFixed(1)}%. Mean pay Tk ${Math.round(money / jobs)}. Two offers instead of three ${((two / jobs) * 100).toFixed(1)}%. No ride within 12 h ${((noPlan / jobs) * 100).toFixed(1)}%.`,
)
console.log(
  `Wait for the first vehicle: middle ${waits[waits.length >> 1]} min, worst tenth ${waits[Math.floor(waits.length * 0.9)]}. Ride: middle ${q(rideS, 0.5)} s of play, longest tenth ${q(rideS, 0.9)} s. Events each 100 km ${((ev / evKm) * 100).toFixed(1)}.`,
)
const n = Object.keys(bad)
for (const k of n) console.log('BAD', k, bad[k].n, bad[k].join(' | '))
console.log(n.length ? 'NOT GOOD' : 'all good')
process.exit(n.length ? 1 : 0)
