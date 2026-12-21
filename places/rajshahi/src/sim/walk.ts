// From ../sonargaon/src/sim/walk.ts
import { MOVE } from '../tuning'
import type { Point, Region } from '../world/map'
export type Pose = Point & { ry: number; on: string }
export type Motion = { pose: Pose; speed: number; stride: number }
export function walk(
  r: Motion,
  w: Region,
  h: number,
  v: number,
  run: boolean,
  dt: number,
  factor: number,
  trees: Point[],
) {
  const p = r.pose,
    { x, z } = p
  const speed = Math.min(1, Math.hypot(h, v)) * (run ? MOVE.runMs : MOVE.walkMs) * factor
  r.speed += Math.max(-MOVE.accelMs2 * dt, Math.min(MOVE.accelMs2 * dt, speed - r.speed))
  if (speed > 0.05) p.ry = Math.atan2(v + h, v - h)
  const dx = Math.sin(p.ry) * r.speed * dt,
    dz = Math.cos(p.ry) * r.speed * dt
  const pass = (a: number, b: number) =>
    !w.out(a, b) &&
    (w.edge(a, b) < 1.5 || w.road(a, b)[0] <= 0) &&
    !trees.some((t) => (t.x - a) ** 2 + (t.z - b) ** 2 < MOVE.trunkM ** 2)
  if (pass(x + dx, z + dz)) {
    p.x += dx
    p.z += dz
  } else if (pass(x + dx, z)) p.x += dx
  else if (pass(x, z + dz)) p.z += dz
  r.stride += Math.hypot(p.x - x, p.z - z) * 1.55
}
