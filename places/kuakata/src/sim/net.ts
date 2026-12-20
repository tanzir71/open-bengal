import { clamp } from './boat'
import { NET } from '../rules/tuning'
import type { Shoal } from '../rules/fish'
import type { Point } from '../rules/world'
export const cast = (b: Point, s: Shoal, gear = 'drift') => ({
  s,
  gear,
  phase: 'shoot',
  points: [{ x: b.x, z: b.z }],
  length: 0,
  soak: 0,
  cover: 0,
  pulled: 0,
  good: 0,
  strain: 0,
  torn: false,
  elapsed: 0,
})
export type Net = ReturnType<typeof cast>
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function lay(n: Net, b: Point) {
  const a = n.points.at(-1)!,
    d = distance(a, b)
  if (d < NET.gap) return
  n.points.push({ x: b.x, z: b.z })
  n.length += d
  // Integrate the part of each short segment inside the shoal.
  if (Math.hypot((a.x + b.x) / 2 - n.s.x, (a.z + b.z) / 2 - n.s.z) < n.s.r)
    n.cover = clamp(n.cover + d / (2 * n.s.r))
}
export const falling = (n: Net) => Math.cos((2 * Math.PI * n.elapsed) / NET.period) < 0
export function pull(n: Net, dt: number, held: boolean, strength: number, help = false) {
  n.elapsed += dt
  const good = falling(n)
  if (held) {
    const gain = (dt * (strength > 0 ? 1 : 0.5)) / NET.pullS
    n.pulled += gain
    if (good) n.good += gain
  }
  n.strain = clamp(n.strain + dt * (held && !good ? NET.strain * (help ? 2 / 3 : 1) : -NET.release))
  if (n.strain >= 1) {
    n.torn = true
    n.strain = 0
  }
  return n.pulled >= 1
}
