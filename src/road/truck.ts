// From Kolkata regulars, Dhaka van.drive and Rangamati comfort. Road-relative steering keeps the truck on the left.
import { ride as comfort } from '../../places/rangamati/src/jobs/comfort'
import { clamp } from '../world/world'
import { whereOn, type Ride } from '../sim/ride'
import { GOODS } from './goods'
import { makeRng } from './rng'
import { departures, type Encounter, type Plan } from './rides'
import type { Journey } from './journey'
import { TRUCK_BAN as BAN, TRUST, DRIVE as D, RIDES } from './tuning'
export type Mode = 'helper' | 'driver' | 'sacks'
const drivers = [
  { name: 'Karim', age: 54 },
  { name: 'Babu', age: 37 },
  { name: 'Sajid', age: 46 },
]
export const driver = (id: number) => drivers[id]
export const truckState = () => ({
  mode: 'helper' as Mode,
  id: 0,
  load: '',
  ropes: 1,
  whole: 1,
  throttle: 0,
  offset: 0,
  turn: 0,
  spilled: false,
})
export const tripState = () => ({
  roadside: false,
  truck: null as ReturnType<typeof truckState> | null,
  trust: drivers.map(() => 0),
  events: [] as Encounter[],
  event: null as Encounter | null,
  elapsed: 0,
})
export function offers(j: Journey, to?: string) {
  const s = j.s
  const all = departures(j.net, j.life.seed, s.stop, s.t, 1440).filter((q) => q.kind === 'truck')
  return drivers
    .map((d, id) => {
      let call = all[id]
      if (to && to !== s.stop && !j.net.crosses(s.stop, to)) {
        call = {
          ...j.direct(to),
          kind: 'truck',
          model: 'truck',
          key: d.name + ':truck:' + s.t,
          leave: call?.leave ?? Math.ceil(s.t) + D.waitMin,
        }
      }
      if (!call) return null
      const p = j.quote(call)
      const first = p.legs[0],
        rng = makeRng(call.key)
      const goods = Object.values(GOODS).filter((g) => g.size === 'load' && (!g.season || g.season.includes(j.season)))
      const local = goods.filter((g) => g.from.includes(s.stop))
      return { p, d, id, load: s.cargo?.job.en || rng.pick(local.length ? local : goods).en, arrival: first.arrive }
    })
    .filter((q) => q !== null)
}
export function mount(j: Journey, p: Plan, id: number, load: string, mode: Mode) {
  if (j.ticket || (mode === 'driver' && j.s.trust[id] < TRUST.wheelAt)) return false
  if (mode === 'sacks' && !j.pay(p.tk)) return false
  if (mode === 'sacks' && j.s.cargo) j.s.cargo.fares += p.tk
  j.s.truck = { ...truckState(), id, load, mode }
  if (mode !== 'sacks') j.s.needs[0] = 1
  j.s.tickets = structuredClone(p.legs)
  j.depart()
  return true
}
export function nightWait(j: Journey) {
  const l = j.leg!
  if (!BAN.stops.includes(l.from) && !BAN.stops.includes(l.to)) return 0
  const h = j.hour
  return (h >= BAN.from && h < BAN.to) || (h < BAN.from && h + l.km / RIDES.truck.kmh >= BAN.from)
    ? (BAN.to - h) * 60
    : 0
}
type Truck = ReturnType<typeof truckState>
export function drive(t: Truck, r: Ride, keys: Set<string>, dt: number) {
  const steering =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  const brake = keys.has('Space') || keys.has('KeyS') || keys.has('ArrowDown')
  const gas = keys.has('KeyW') || keys.has('ArrowUp')
  t.throttle = clamp(
    t.throttle + dt * (brake ? -D.brakeMps2 : gas ? D.accelMps2 : -D.coastMps2),
    0,
    RIDES.truck.kmh / 0.6,
  )
  t.turn += (steering - t.turn) * dt * D.gripPerS
  const { r: road } = whereOn(r)
  t.offset = clamp(
    t.offset + t.turn * dt * D.lateralMps * Math.min(1, r.v / 10),
    -D.shoulderM,
    (road.lanes - 1) * 3.6 + D.shoulderM,
  )
  t.ropes = comfort(t.ropes, dt, { brake: brake && r.v > 12 ? 0.6 : 0, turn: (Math.abs(t.turn) * r.v) / D.turnMps })
  return t.throttle
}
export function callGap(j: Journey, action: string) {
  const s = j.s,
    t = s.truck,
    e = s.event
  if (!t || t.mode === 'sacks') return
  if (action === 'horn') {
    j.horn(true)
    return
  }
  if (action === 'ropes') {
    t.ropes = 1
    if (e?.kind === 'rain' || e?.kind === 'shift') s.event = null
  } else if (e?.kind === 'gap') {
    const clear = s.elapsed / e.secs < D.gapShare
    const right = clear === (action === 'go')
    s.trust[t.id] = Math.max(0, s.trust[t.id] + (right ? TRUST.perGoodCall : -TRUST.perGoodCall))
    if (!right) {
      if (!clear) t.ropes = clamp(t.ropes - D.brakeLoss)
      j.advance(D.delayMin)
    }
    j.horn(right)
    s.event = null
  } else return
  j.onChange()
}
export function spill(j: Journey) {
  const s = j.s,
    t = s.truck!
  t.ropes = clamp(t.ropes - D.shiftLoss)
  t.whole = clamp(t.whole - D.damageShare, 0.2, 1)
  s.trust[t.id] = Math.max(0, s.trust[t.id] + TRUST.perSpill)
  t.spilled = true
  j.horn(false)
}
