// From places/sonargaon/src/sim/walk.ts and reference/lookdev/main.js front. Walk in camera space along a stop.
import { clamp } from '../world/world'
import { TRAVEL as T } from '../road/tuning'
export const feet = () => ({ a: 0, b: 0, yaw: 0, speed: 0, stride: 0 })
export function walk(
  p: ReturnType<typeof feet>,
  yaw: number,
  keys: Set<string>,
  dt: number,
  weak: boolean,
  range = T.walkRangeM,
  depth = T.walkRangeM,
  back = depth,
) {
  const key = (k: string, a: string) => Number(keys.has(k) || keys.has(a))
  const x = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
    z = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp')
  const target = x || z ? (weak ? T.walkMps * T.tiredRate : keys.has('ShiftLeft') ? T.runMps : T.walkMps) : 0
  p.speed += clamp(target - p.speed, -60 * dt, 60 * dt)
  if (target) p.yaw = Math.atan2(x + z, z - x)
  const step = p.speed * dt
  p.stride += step
  p.a = clamp(p.a + Math.cos(p.yaw - yaw) * step, -range, range)
  p.b = clamp(p.b + Math.sin(p.yaw - yaw) * step, -depth, back)
}
