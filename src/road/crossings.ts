// From reference/journey/tuning.js and rides.schedule. Walking limits follow the Rivers ferry deck.
import { ROLES } from '../life/roles'
import type { Journey } from './journey'
import { BORDER, FERRY, CROSS as C } from './tuning'
import { feet, walk } from '../sim/walk'
export const crossingState = () => ({ crossing: '', crossedMin: 0, stamp: false, padma: false })
export function entrances(stop: string) {
  const list = ROLES.filter((c) => c.stops.includes(stop))
  return list.map((c, i) => ({
    c,
    a: list.length === 1 ? C.laneM : (i - (list.length - 1) / 2) * Math.min(C.spacingM, C.spanM / list.length),
  }))
}
export const port = (id: string) =>
  id === FERRY.a ? FERRY.b : id === FERRY.b ? FERRY.a : id === BORDER.a ? BORDER.b : id === BORDER.b ? BORDER.a : ''
export function gate(j: Journey) {
  const s = j.s
  if (j.ticket || !port(s.stop)) return
  const call = j.direct(port(s.stop))
  call.leave = s.t
  const p = j.quote(call)
  p.tk = 0
  j.buy(p)
}
export function boardFerry(j: Journey) {
  const s = j.s
  if (s.crossing !== 'ghat' || !j.pay(FERRY.tk)) return false
  if (s.cargo) s.cargo.fares += FERRY.tk
  j.advance(FERRY.waitMin)
  s.crossing = 'ferry'
  s.feet = feet()
  j.onChange()
  return true
}
export function stamp(j: Journey) {
  if (j.s.crossing !== 'border' || !j.s.passport || j.s.stamp) return
  const [start, end] = BORDER.open
  if (j.hour < start || j.hour >= end) j.advance(((start - j.hour + 24) % 24) * 60)
  j.advance(BORDER.minutes)
  j.s.stamp = true
  j.onChange()
}
export function exchange(j: Journey) {
  if (j.s.crossing !== 'border' || !j.pay(C.changeTk)) return false
  j.life.purse['₹'] += Math.floor(C.changeTk / BORDER.tkPerRupee)
  return true
}
export function cross(j: Journey) {
  const s = j.s
  if (!s.stamp || s.crossing !== 'border') return
  s.crossing = 'walk'
  s.feet = feet()
  j.onChange()
}
export function center(j: Journey) {
  const a = j.here,
    b = j.net.by[j.leg!.to],
    water = j.s.crossing === 'ferry'
  const fraction = j.s.crossedMin / (water ? FERRY.crossMin : C.walkMin)
  const yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const t = water ? 0.14 + fraction * 0.72 : fraction
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw }
}
export function crossingTick(j: Journey, dt: number) {
  const s = j.s
  if (s.crossing === 'border' || s.crossing === 'ghat') return
  if (s.crossing === 'ferry') walk(s.feet, center(j).yaw, j.keys, dt, false, C.deckM, C.deckWidthM, C.deckWidthM / 2)
  s.crossedMin += dt
  if (s.crossing === 'ferry') j.advance(dt)
  if (s.crossedMin >= (s.crossing === 'ferry' ? FERRY.crossMin : C.walkMin)) {
    s.crossing = ''
    s.stamp = false
    s.crossedMin = 0
    s.feet = feet()
    s.sleep = false
    j.arrive()
  }
}
