import { unzip, Point, distance } from './world'
const width = 1856,
  height = 2432
let depths: Uint8Array
export async function prepareGuide() {
  depths = await unzip('region/guide.rvr', width * height)
}
// A* over shipping depth cells. This guide is approximate. Banks always use the 8 m bake.
export function pathTo(start: Point, end: Point, depthM: number) {
  if (!depths || distance(start, end) < 80) return [start, end]
  const startCell = (start.z >> 5) * width + (start.x >> 5),
    goal = (end.z >> 5) * width + (end.x >> 5)
  const cost = new Map([[startCell, 0]]),
    prev = new Map<number, number>()
  const queue = [{ id: startCell, f: 0 }]
  const h = (id: number) =>
    Math.hypot((id % width) - (goal % width), Math.floor(id / width) - Math.floor(goal / width))
  for (let step = 0; queue.length && step < 100000; step++) {
    const { id } = queue[0],
      last = queue.pop()!
    if (queue.length) {
      let i = 0
      while (i * 2 + 1 < queue.length) {
        let j = i * 2 + 1
        if (j + 1 < queue.length && queue[j + 1].f < queue[j].f) j++
        if (queue[j].f >= last.f) break
        queue[i] = queue[j]
        i = j
      }
      queue[i] = last
    }
    if (h(id) <= 1.5) {
      const points: Point[] = [end]
      for (let n = id; n !== startCell; n = prev.get(n)!)
        points.push({ x: (n % width) * 32 + 16, z: Math.floor(n / width) * 32 + 16 })
      points.push({ x: start.x, z: start.z })
      return points.reverse()
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const n = id + i + j * width
        if (!depths[n] || (!i && !j)) continue
        const g = cost.get(id)! + (i && j ? 1.414 : 1) * (depths[n] < depthM * 10 ? 6 : 1 + 1 / depths[n])
        if ((cost.get(n) ?? Infinity) <= g) continue
        cost.set(n, g)
        prev.set(n, id)
        const item = { id: n, f: g + h(n) * 1.08 }
        let at = queue.length
        while (at > 0 && item.f < queue[(at - 1) >> 1].f) {
          queue[at] = queue[(at - 1) >> 1]
          at = (at - 1) >> 1
        }
        queue[at] = item
      }
  }
  return [start, end]
}
export class Guide {
  path: Point[] = []
  target?: Point
  index = 0
  plot(b: Point, to: Point | undefined, depth: number) {
    this.target = to
    this.index = 1
    this.path = to ? pathTo(b, to, depth) : []
  }
  next(b: Point) {
    const points = this.path
    while (this.index < points.length - 1 && distance(b, points[this.index]) < 50) this.index++
    return points[this.index]
  }
}
