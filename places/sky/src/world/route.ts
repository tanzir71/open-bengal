import { type Point, type World, distance } from './world'
import { NAV } from '../tuning'
// Check the country grid more finely than its 32 m cells. Leave room to bank around bends.
export function direct(w: World, a: Point, b: Point, margin = NAV.marginM) {
  const steps = Math.ceil(distance(a, b) / NAV.sampleM)
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps,
      z = a.z + ((b.z - a.z) * i) / steps
    if (!w.inside(x, z) || w.reg('borderDist', x, z) * 8 < margin) return false
  }
  return true
}
type Node = Point & { cost: number; total: number; parent?: Node }
function detour(w: World, a: Point, b: Point, spacing: number, clearance: number) {
  const queue: Node[] = [{ x: a.x, z: a.z, cost: 0, total: 0 }],
    best = new Map<number, number>()
  for (let tries = 0; queue.length && tries < 25000; tries++) {
    const p = queue.pop()!
    const d = distance(p, b)
    if (d < spacing * 2 && direct(w, p, b, 0)) {
      const path: Point[] = [b]
      let n: Node | undefined = p
      while (n?.parent) {
        path.push({ x: n.x, z: n.z })
        n = n.parent
      }
      const out: Point[] = []
      let last = a
      while (path.length) {
        let far = 0
        while (far < path.length - 1 && !direct(w, last, path[far], clearance)) far++
        last = path[far]
        out.push(last)
        path.length = far
      }
      return out
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (!i && !j) continue
        const x = p.x + i * spacing,
          z = p.z + j * spacing,
          key = x + 65536 * z
        const cost = p.cost + spacing * (i && j ? Math.SQRT2 : 1)
        if (cost >= (best.get(key) ?? Infinity) || !direct(w, p, { x, z }, clearance)) continue
        best.set(key, cost)
        const total = cost + Math.hypot(x - b.x, z - b.z)
        let lo = 0,
          hi = queue.length
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (queue[mid].total > total) lo = mid + 1
          else hi = mid
        }
        queue.splice(lo, 0, { x, z, parent: p, cost, total })
      }
  }
  return null
}
export function route(w: World, a: Point, b: Point) {
  if (direct(w, a, b)) return [b]
  const grid = distance(a, b) > 9000 ? 256 : 64
  return detour(w, a, b, grid, NAV.marginM) ?? detour(w, a, b, grid / 2, 8) ?? [b]
}
