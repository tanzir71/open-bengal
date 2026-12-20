// From reference/journey/rides.js, TypeScript port with the same rules.
// Buses and trucks. Same seed, same stop, same minute: the same vehicles, so a resumed run meets what it left.
import { makeRng } from './rng.js'
import { RIDES, FERRY, BORDER, EVENTS, RIDE, TRUCK_BAN } from './tuning.js'
import type { Net, Span } from './net'
import type { Stop } from '../world/roads'
export type Kind = keyof typeof RIDES
export type Call = { key: string; kind: Kind; model: string; to: string; leave: number; way: Span[]; via: string[] }
export type Leg = Span & { leave: number; arrive: number; stop: number; note: string }
export type Ticket = {
  ride: Call
  from: string
  to: string
  km: number
  tk: number
  legs: Leg[]
  leave: number
  arrive: number
  min: number
}
export type Plan = { legs: Ticket[]; arrive: number; tk: number; min: number }
export type Encounter = { kind: string; at: number; secs: number }
const hourOf = (t: number) => (((t / 60) % 24) + 24) % 24,
  inHours = ([a, b]: number[], h: number) => h >= a && h < b
export const fare = (kind: Kind, km: number) => Math.max(RIDES[kind].least, Math.round((km * RIDES[kind].tk) / 5) * 5)
/** Every leg with its minutes, with the ferry, the border and the food stop in it. t is when it leaves. */
export function schedule(_net: Net, kind: Kind, way: Span[], t: number) {
  const R = RIDES[kind],
    legs = []
  let at = t,
    since = 0
  for (const w of way) {
    let min = (w.km / R.kmh) * 60,
      stop = kind === 'local' ? 4 : kind === 'coach' ? 2 : 0,
      note = ''
    if (w.kind === 'ferry') ((min = FERRY.waitMin + FERRY.crossMin), (note = 'ferry'))
    if ((w.from === BORDER.a && w.to === BORDER.b) || (w.from === BORDER.b && w.to === BORDER.a)) {
      const h = hourOf(at),
        wait = inHours(BORDER.open, h) ? 0 : ((BORDER.open[0] - h + 24) % 24) * 60
      min = wait + BORDER.minutes
      note = 'border'
    }
    since += w.km
    if (kind !== 'local' && since > RIDE.foodStopEveryKm && w !== way.at(-1) && !note)
      ((stop += RIDE.foodStopMin), (since = 0), (note = 'food'))
    legs.push({ ...w, leave: at, arrive: at + min, stop, note })
    at += min + (w === way.at(-1) ? 0 : stop)
  }
  return { legs, leave: t, arrive: at, min: at - t }
}
/** Where a vehicle on this kind of ride goes from here: ends of the line that make sense */
function lines(net: Net, id: string, kind: Kind) {
  const R = RIDES[kind],
    here = net.by[id]
  return net.stops.filter((s) => {
    if (s.id === id) return false
    const km = net.km(id, s.id)
    if (km > R.maxKm || km < 8) return false
    if (kind === 'local') return !net.crosses(id, s.id)
    if (kind === 'coach')
      return s.kind === 'terminal' || s.kind === 'beach' || (here.kind === 'terminal' && s.kind !== 'food' && km > 60)
    return km > 40 && !net.crosses(id, s.id)
  })
}
/** A terminal has more of everything, and Dhaka the most */
const busy = (s: Stop) => (s.kind !== 'terminal' ? 1 : TRUCK_BAN.stops.includes(s.id) ? 3 : 1.7)
/** What leaves this stop in the next `span` minutes, soonest first */
export function departures(net: Net, seed: string, id: string, t: number, span = 240) {
  const out = []
  for (const kind of Object.keys(RIDES) as Kind[]) {
    const R = RIDES[kind],
      ends = lines(net, id, kind)
    if (!ends.length) continue
    for (let slot = Math.floor((t - 60) / 12); slot * 12 < t + span; slot++) {
      const rng = makeRng(`${seed}:${id}:${kind}:${slot}`),
        when = slot * 12 + rng.range(0, 12),
        h = hourOf(when),
        gap = h >= 21 || h < 5 ? R.every[1] : R.every[0]
      if (when < t || !inHours(R.hours, h) || rng.next() > (12 / gap) * busy(net.by[id])) continue
      if (kind === 'truck' && net.banned(id, h)) continue
      const end = rng.weighted(ends, (e) => (e.kind === 'beach' || e.kind === 'terminal' ? 3 : 1))!,
        way = net.way(id, end.id)
      if (!way) continue
      if (kind === 'truck' && way.some((w) => w.kind === 'border')) continue
      out.push({
        key: `${id}:${kind}:${slot}`,
        kind,
        model: rng.pick(R.model),
        to: end.id,
        leave: Math.round(when),
        way,
        ...fillCall(net, way),
      })
    }
  }
  return out.sort((a, b) => a.leave - b.leave)
}
const fillCall = (net: Net, way: Span[]) => ({
  via: way
    .filter((w, i) => i < way.length - 1 && ['terminal', 'stand', 'ghat'].includes(net.by[w.to].kind))
    .map((w) => w.to),
})
/** Will this vehicle put you down there? Trucks stop anywhere on their way. */
export const serves = (ride: Call, to: string) => ride.way.some((w) => w.to === to)
export const upTo = (ride: Call, to: string) => ride.way.slice(0, ride.way.findIndex((w) => w.to === to) + 1)
/** Best way there for the regional map: up to two rides, by when you would arrive. */
export function plan(net: Net, seed: string, from: string, to: string, t: number, deep = 0): Plan[] {
  const opt: Plan[] = []
  function add(o: { legs: Ticket[] }) {
    opt.push({ ...o, arrive: 0, tk: 0, min: 0 })
  }
  const first = departures(net, seed, from, t, 720)
  const take = (r: Call, b: string) => {
    const way = upTo(r, b),
      s = schedule(net, r.kind, way, r.leave),
      km = way.reduce((a, w) => a + w.km, 0)
    return { ride: r, from: way[0].from, to: b, km, tk: fare(r.kind, km), ...s }
  }
  for (const r of first) if (serves(r, to)) add({ legs: [take(r, to)] })
  if (opt.length < 3) {
    const hubs = new Map<string, Ticket>()
    for (const r of first)
      for (const w of r.way) {
        if (hubs.size > 14 || hubs.has(w.to)) continue
        if (net.km(w.to, to) > net.km(from, to) * 1.15) continue
        hubs.set(w.to, take(r, w.to))
      }
    for (const [hub, a] of hubs)
      for (const r of departures(net, seed, hub, a.arrive + 8, 420))
        if (serves(r, to)) {
          add({ legs: [a, take(r, to)] })
          break
        }
  }
  // too far for two rides: break the journey at a terminal on the way
  if (!opt.length && deep < 2) {
    const way = net.way(from, to) || [],
      total = net.km(from, to)
    for (const w of way
      .filter((w) => w.to !== to && net.by[w.to].kind === 'terminal')
      .sort((a, b) => Math.abs(net.km(from, a.to) - total * 0.5) - Math.abs(net.km(from, b.to) - total * 0.5))) {
      const a = plan(net, seed, from, w.to, t, deep + 1)[0],
        b = a && plan(net, seed, w.to, to, a.arrive + 20, deep + 1)[0]
      if (b) {
        add({ legs: [...a.legs, ...b.legs] })
        break
      }
    }
  }
  for (const o of opt)
    ((o.arrive = o.legs.at(-1)!.arrive), (o.tk = o.legs.reduce((a, l) => a + l.tk, 0)), (o.min = o.arrive - t))
  const best: Plan[] = []
  for (const pick of [(a: Plan, b: Plan) => a.arrive - b.arrive, (a: Plan, b: Plan) => a.tk - b.tk]) {
    const o = [...opt].sort(pick)[0]
    if (o && !best.includes(o)) best.push(o)
  }
  const truck = opt.filter((o) => o.legs.every((l) => l.ride.kind === 'truck')).sort((a, b) => a.arrive - b.arrive)[0]
  if (truck && !best.includes(truck)) best.push(truck)
  return best
}
/** What happens on one leg, with the fraction of it where it does. Spread out, never two at once. */
export function events(seed: string, ride: Pick<Call, 'kind' | 'key'>, leg: Leg, season: string) {
  const rng = makeRng(`${seed}:${ride.key}:${leg.from}`),
    out: Encounter[] = []
  if (leg.kind !== 'road') return out
  const night = hourOf(leg.leave) >= 20 || hourOf(leg.leave) < 6
  for (const [k, e] of Object.entries(EVENTS)) {
    if (!e.rides.includes(ride.kind) || ('season' in e && e.season !== season) || ('night' in e && !night)) continue
    let n = (e.per100 * leg.km) / 100
    while (n > 0) {
      if (rng.next() < n) out.push({ kind: k, at: rng.range(0.08, 0.92), secs: e.secs })
      n--
    }
  }
  out.sort((a, b) => a.at - b.at)
  const gap = (900 / Math.max(leg.km * 100, 900)) * 0.6
  return out.filter((e, i) => !i || e.at - out[i - 1].at > gap)
}
