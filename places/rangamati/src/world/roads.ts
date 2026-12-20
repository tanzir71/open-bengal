import { roads, land, lift } from './index'
type Vertex = [number, number, number]
type Segment = { a: Vertex; b: Vertex; angle: number; len: number; index: number; path: Vertex[] }
const grid = new Map<number, Segment[]>()
const cell = (x: number, z: number) => Math.floor(x / 32) + Math.floor(z / 32) * 1000
export const paths: Vertex[][] = []
export function layRoads(level: number) {
  paths.length = 0
  grid.clear()
  for (const r of roads.roads) {
    const p: Vertex[] = []
    const up = (x: number, z: number) => land(x, z, level)
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1],
        b = r.pts[i]
      for (let j = 0; j < (i === r.pts.length - 1 ? 4 : 3); j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / 3,
          z = a[1] + ((b[1] - a[1]) * j) / 3
        let y = Math.max(up(x, z), up(x + 2, z), up(x - 2, z), up(x, z + 2), up(x, z - 2))
        if (up(x, z) < 0 || y < 0.4) y = 1.7 + lift(level)
        p.push([x, z, y])
      }
    }
    for (let k = 0; k < 4; k++)
      for (let i = 1; i < p.length - 1; i++) p[i][2] = (p[i - 1][2] + p[i][2] * 2 + p[i + 1][2]) / 4
    paths.push(p)
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz)
      if (!len) continue
      const s = { a, b, angle: Math.atan2(dx, dz), len, index: i, path: p }
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) {
          const key = cell(a[0], a[1]) + x + z * 1000
          if (!grid.has(key)) grid.set(key, [])
          grid.get(key)!.push(s)
        }
    }
  }
}
export function nearestRoad() {
  return { d: Infinity, y: 0, angle: 0, x: 0, z: 0, grade: 0 }
}
export function project(x: number, z: number, out: ReturnType<typeof nearestRoad>) {
  let best = Infinity
  for (const s of grid.get(cell(x, z)) ?? []) {
    const { a, b, len } = s,
      dx = b[0] - a[0],
      dz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len)))
    const X = a[0] + dx * t,
      Z = a[1] + dz * t,
      d = (X - x) ** 2 + (Z - z) ** 2
    if (d < best) {
      best = d
      out.x = X
      out.z = Z
      out.angle = s.angle
      out.y = a[2] + (b[2] - a[2]) * t + 0.32
      out.grade = (b[2] - a[2]) / len
    }
  }
  out.d = Math.sqrt(best)
  return out
}
