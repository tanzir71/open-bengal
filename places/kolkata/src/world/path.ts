import type { World, Point } from './index'
// Search the same two-metre grid as the local chart. Prefer carriageways,
// allowing the last few metres to a stall to use the footpath.
export function route(w: World, a: Point, b: Point) {
  const cols = w.w / 2,
    n = (cols * w.h) / 2,
    score = new Float32Array(n).fill(Infinity),
    prev = new Int32Array(n).fill(-1)
  const cell = (p: Point) => Math.floor((p.z - w.z0) / 2) * cols + Math.floor((p.x - w.x0) / 2)
  const X = (i: number) => w.x0 + 2 * (i % cols) + 1,
    Z = (i: number) => w.z0 + 2 * Math.floor(i / cols) + 1
  const start = cell(a),
    end = cell(b),
    todo = [start],
    cost = new Float32Array(n).fill(Infinity),
    seen = new Uint8Array(n)
  score[start] = 0
  cost[start] = 0
  while (todo.length) {
    let at = 0
    for (let i = 1; i < todo.length; i++) if (cost[todo[i]] < cost[todo[at]]) at = i
    const p = todo[at]
    todo[at] = todo[todo.length - 1]
    todo.pop()
    if (p === end) {
      const path: Point[] = [{ x: b.x, z: b.z }]
      for (let i = p; i !== start; i = prev[i]) path.push({ x: X(i), z: Z(i) })
      return path.reverse()
    }
    seen[p] = 1
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const i = p + dz * cols + dx,
          x = X(i),
          z = Z(i)
        if (i < 0 || i >= n || seen[i] || Math.abs(x - X(p)) > 2 || !w.open(x, z)) continue
        const step = score[p] + Math.hypot(dx, dz) * 2 * (w.toKerb(x, z) > 1.2 ? 1 : 2.25)
        if (step >= score[i]) continue
        if (prev[i] === -1) todo.push(i)
        score[i] = step
        cost[i] = step + Math.hypot(b.x - x, b.z - z)
        prev[i] = p
      }
  }
  return [] as Point[]
}
