import { act, type Run } from '../rules/run'
import { GEAR, BOAT, NEEDS, ROUGH as R, SEA } from '../rules/tuning'
import { hash, type World } from '../rules/world'
import type { Sky } from '../rules/sky'
import { clamp, type Motion } from './boat'
export const weather = () => ({
  until: 10,
  number: 0,
  drogue: false,
  slam: 0,
  danger: false,
  height: 0,
  blocked: false,
  surf: 0,
  set: 0,
  last: -1,
  storm: -1,
})
type Vessel = Run & { weather: ReturnType<typeof weather>; move: Motion }
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function hit(r: Vessel, metres: number, a: number) {
  const b = r.boat,
    w = r.weather,
    over = Math.max(0, metres - BOAT.waveOkM) * (w.drogue ? 0.5 : 1)
  if (a <= Math.PI / 6) {
    if (r.move.v > 10) act.hurt(r, R.slam * over)
    w.slam = 1
  } else {
    const beam = a > Math.PI / 3
    b.water += (beam ? R.beam : R.quarter) * over
    act.hurt(r, (beam ? 0.02 : 0.005) * over)
    if (
      beam &&
      (b.water > 0.7 || hash(w.number, Math.floor(r.t)) < R.flood * GEAR.engine.steps[r.gear.engine].flood)
    )
      b.engine = 'flooded'
  }
}
export function seaStep(r: Vessel, world: World, sky: Sky, dt: number, bail: boolean) {
  const w = r.weather,
    b = r.boat,
    t = r.t,
    wind = sky.wind(t),
    turn = angle(-Math.PI / 2 - wind.to - b.ry)
  w.slam = Math.max(0, w.slam - dt)
  const e = world.edge(b.x, b.z, sky.tide(t)),
    strength = sky.surf(t)
  const surf = e < SEA.surfM && strength > R.ignore && world.coast(b.x, b.z + 80) > 25
  w.height = sky.waveAt(world, b.x, b.z, t)
  const now = sky.now(t)
  if (now && now.start <= t && w.storm !== now.day) {
    w.storm = now.day
    r.stats.storms++
  }
  w.danger = w.height > BOAT.waveOkM || surf
  w.surf = surf ? strength : 0
  w.set = Math.floor((t % R.surfPeriod) / R.breakS)
  w.blocked = surf && strength > R.launch && w.set < 7 && e < 14
  const index = Math.floor(t / R.surfPeriod) * 10 + w.set
  if (!surf) w.last = -1
  if (surf && w.set < 7 && w.last !== index && !r.move.fast && e > 12) {
    if (w.last !== -1 && w.set >= 5) b.water += 0.055 * strength
    w.last = index
  }
  if (w.drogue) {
    b.ry += clamp(turn, -dt, dt)
    r.move.fast = false
  }
  if (w.height > BOAT.waveOkM) {
    w.until -= dt
    if (w.until <= 0) {
      w.number++
      w.until = R.interval + R.jitter * hash(w.number, 2)
      hit(r, w.height, Math.abs(turn))
    }
  } else w.until = R.interval
  const amount = Math.min(b.water, (bail ? R.bail * (r.strength > 0 ? 1 : 0.5) : R.hand) * dt)
  b.water -= amount
  if (bail) r.strength = clamp(r.strength - (NEEDS.strengthBail * amount) / 0.1)
}
