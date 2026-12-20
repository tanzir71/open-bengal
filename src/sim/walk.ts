// From places/sonargaon/src/sim/walk.ts and reference/lookdev/main.js front. Walk in camera space along a stop.
import { clamp } from '../world/world'
import type { Roads, Stop } from '../world/roads'
import { TRAVEL as T } from '../road/tuning'
export const feet = () => ({ a: 0, b: 0, yaw: 0, speed: 0, stride: 0 })
export function station(roads: Roads, stop: Stop) {
  const r = roads.roads.find((r) => r.a === stop.node || r.b === stop.node)!
  const d = Math.min(T.standM, r.len / 2)
  const p = roads.point(r, r.a === stop.node ? d : r.len - d)
  const yaw = p.yaw + (Math.sin(p.yaw) < Math.cos(p.yaw) ? Math.PI : 0)
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const spot = (a: number, b: number, out = { x: 0, z: 0, yaw: 0 }) => {
    out.x = p.x + sin * a + cos * b
    out.z = p.z + cos * a - sin * b
    out.yaw = yaw
    return out
  }
  return { spot, sin, cos, yaw, half: r.half, r, stop, center: spot(0, r.half + 4) }
}
export function walk(
  p: ReturnType<typeof feet>,
  yaw: number,
  keys: Set<string>,
  dt: number,
  weak: boolean,
  range = T.walkRangeM,
  depth = T.depthM,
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
  p.b = clamp(p.b + Math.sin(p.yaw - yaw) * step, -depth, depth / 2)
}
