import { handling, RIDES, MOVE, THREAD, STREET } from '../tuning'
import { dist, type Street } from '../world/map'
import { wet, road } from '../world/world.js'
import type { XY } from '../jobs/types'
export const doorway = { x: -3, z: -5 }
export const atLoom = (p: XY) => dist(doorway, p) < 8
export type Pin = XY & { m: number }
export const start = () => ({
  ...doorway,
  prev: { ...doorway },
  ry: 0.12,
  speed: 0,
  stride: 0,
  pins: [{ ...doorway, m: 0 }] as Pin[],
  length: 0,
  cut: -1,
  knot: 0,
  cart: false,
  park: { x: -0.8, z: -3 },
  load: 0,
  ride: '',
  charge: 1500,
  impact: 0,
})
export type Walker = ReturnType<typeof start>
export type Input = XY & { run: boolean; wind: boolean; do: boolean }
export function walk(
  p: Walker,
  input: Input,
  world: Street,
  limit: number,
  dt: number,
  food = 1,
  factor = 1,
) {
  const { x, z } = p
  p.prev.x = x
  p.prev.z = z
  world.around(x, z)
  const mode = p.cart
    ? p.ride
      ? { ...RIDES[p.ride as keyof typeof RIDES], ...handling[p.ride] }
      : MOVE.hand_cart
    : input.run && food > 0
      ? MOVE.run
      : MOVE.foot
  const amplitude = Math.min(1, Math.hypot(input.x, input.z))
  const weight = p.cart ? 1 - Math.max(0, p.load - 2) * STREET.drag : 1
  const target =
    amplitude * mode.mps * (road(x, z) > 0 ? 1 : mode.off) * weight * factor * (p.cart && !food ? 0.7 : 1)
  const angle = Math.atan2(input.x, input.z),
    turn = Math.atan2(Math.sin(angle - p.ry), Math.cos(angle - p.ry))
  const arc = ((mode.turn * dt * Math.PI) / 180) * weight
  p.impact = 0
  p.speed += Math.max(
    -dt * (p.cart ? mode.mps / STREET.brake : 60),
    Math.min(dt * (p.cart ? mode.mps / STREET.accel : 60), target - p.speed),
  )
  if (amplitude > 0.05) p.ry += p.cart && p.speed > 1 ? Math.max(-arc, Math.min(arc, turn)) : turn
  let dx = Math.sin(p.ry) * p.speed * dt,
    dz = Math.cos(p.ry) * p.speed * dt
  if (wet(x + dx, z + dz) > -1 && wet(x + dx, z + dz) > wet(x, z)) {
    dx *= 0.45
    dz *= 0.45
  }
  if (world.pass(x + dx, z + dz)) {
    p.x += dx
    p.z += dz
  } else if (world.pass(x + dx, z)) p.x += dx
  else if (world.pass(x, z + dz)) p.z += dz
  const pins = p.pins
  if (input.wind && pins.length > 2 && p.cut < 0) {
    for (let i = pins.length - 2; i >= Math.max(0, pins.length - 14); i--) {
      if (dist(p, pins[i]) < 25 && world.clear(pins[i], p)) {
        pins.length = i + 1
        break
      }
    }
  }
  let last = pins[pins.length - 1]
  if (pins.length > 1 && pins.length - 1 > p.cut) {
    const back = pins[pins.length - 2]
    if (dist(back, p) < THREAD.windInM && dist(back, p) < dist(back, last) - 0.08 && world.clear(back, p)) {
      pins.pop()
      last = back
    }
  }
  p.length = last.m + dist(p, last)
  if (p.length > limit) {
    p.x = x
    p.z = z
    p.length = last.m + dist(p, last)
    p.speed = 0
  } else if (dist(p, last) >= THREAD.pointM) pins.push({ x: p.x, z: p.z, m: p.length })
  const moved = Math.hypot(p.x - x, p.z - z)
  if (p.cart && moved < p.speed * dt * 0.26) {
    p.impact = p.speed
    p.speed *= 0.25
  }
  if (p.cart && p.ride === 'easy_bike' && (p.charge -= moved) <= 0) {
    p.ride = ''
    p.charge = 0
  }
  p.stride += moved * 1.55
  return moved
}
