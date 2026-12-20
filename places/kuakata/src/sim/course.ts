import type { World, Point } from '../rules/world'
import { distance } from './net'
// Plan on a local grid. The straight stretches are simplified only where they stay in water.
export function clear(w: World, from: Point, to: Point, tide: number, r = 6) {
  const count = Math.ceil(distance(from, to) / 5)
  for (let i = 1; i < count; i++)
    if (w.edge(from.x + ((to.x - from.x) * i) / count, from.z + ((to.z - from.z) * i) / count, tide) < r)
      return false
  return true
}
export function course(w: World, from: Point, to: Point, tide: number) {
  const d = distance(from, to)
  if (d > 2600 || clear(w, from, to, tide)) return [to]
  const cell = 12,
    span = 620,
    x0 = Math.min(from.x, to.x) - span,
    z0 = Math.min(from.z, to.z) - span
  const width = Math.ceil((Math.abs(from.x - to.x) + 2 * span) / cell),
    height = Math.ceil((Math.abs(from.z - to.z) + 2 * span) / cell)
  const point = (i: number) => ({ x: x0 + (i % width) * cell, z: z0 + Math.floor(i / width) * cell })
  const idx = (p: Point) => Math.round((p.x - x0) / cell) + Math.round((p.z - z0) / cell) * width
  const n = width * height,
    start = idx(from),
    queue = [start]
  const prev = new Int32Array(n).fill(-1),
    cost = new Float64Array(n).fill(Infinity),
    score = cost.slice(),
    closed = new Uint8Array(n),
    depth = new Float32Array(n).fill(NaN)
  cost[start] = 0
  while (queue.length) {
    let best = 0
    for (let k = 1; k < queue.length; k++) if (score[queue[k]] < score[queue[best]]) best = k
    const i = queue[best]
    queue[best] = queue.at(-1)!
    queue.pop()
    if (closed[i]) continue
    closed[i] = 1
    const p = point(i)
    if (distance(p, to) < 27) {
      const path = [to]
      let j = i
      while (j !== start && j !== -1) {
        path.push(point(j))
        j = prev[j]
      }
      const waypoints: Point[] = []
      let b = from,
        k = path.length - 1
      while (k >= 0) {
        let q = k
        while (q > 0 && clear(w, b, path[q - 1], tide, 10)) q--
        b = path[q]
        waypoints.push(b)
        k = q - 1
      }
      return waypoints
    }
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const j = i + dz * width + dx
        if (j < 0 || j >= n || closed[j] || Math.abs((i % width) - (j % width)) > 1) continue
        const v = point(j)
        if (Number.isNaN(depth[j])) depth[j] = w.edge(v.x, v.z, tide)
        if (depth[j] < 6) continue
        const c = cost[i] + Math.hypot(dx, dz) * cell + Math.max(0, 20 - depth[j])
        if (c >= cost[j]) continue
        if (!Number.isFinite(cost[j])) queue.push(j)
        cost[j] = c
        score[j] = c + distance(v, to)
        prev[j] = i
      }
  }
  return [to]
}
export class Course {
  path: Point[] = []
  id = ''
  last = 0
  next(w: World, b: Point, target: Point, tide: number, t: number) {
    const id = target.x + ',' + target.z
    if (this.id !== id || t - this.last > 18) {
      this.path = course(w, b, target, tide)
      this.id = id
      this.last = t
    }
    while (this.path.length > 1 && (distance(b, this.path[0]) < 10 || clear(w, b, this.path[1], tide, 9)))
      this.path.shift()
    return this.path[0] || target
  }
}
