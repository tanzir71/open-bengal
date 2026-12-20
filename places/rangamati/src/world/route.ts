import { shore, roads, type Point } from './index'
import type { Body } from '../sim/motion'
type Step = { point: Point; prev?: Step; cost: number; score: number }
class Queue {
  a: Step[] = []
  push(node: Step) {
    let i = this.a.length
    while (i) {
      const p = (i - 1) >> 1
      if (this.a[p].score <= node.score) break
      this.a[i] = this.a[p]
      i = p
    }
    this.a[i] = node
  }
  pop() {
    const root = this.a[0],
      n = this.a.pop()!
    if (this.a.length) {
      let i = 0
      while (2 * i + 1 < this.a.length) {
        let j = 2 * i + 1
        if (this.a[j + 1]?.score < this.a[j].score) j++
        if (this.a[j].score >= n.score) break
        this.a[i] = this.a[j]
        i = j
      }
      this.a[i] = n
    }
    return root
  }
}
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const key = (p: Point) => p[0] * 100000 + p[1]
const graph = new Map<number, Point[]>(),
  points: Point[] = []
function link(a: Point, b: Point) {
  if (!graph.has(key(a))) {
    graph.set(key(a), [])
    points.push(a)
  }
  graph.get(key(a))!.push(b)
}
function roadPoint(p: Point) {
  if (!points.length)
    for (const r of roads.roads)
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1].slice(0, 2) as Point,
          b = r.pts[i].slice(0, 2) as Point
        link(a, b)
        link(b, a)
      }
  return points.reduce((q, t) => (gap(t, p) < gap(q, p) ? t : q))
}
// The polyline is guidance only. All quoted trip lengths and fuel estimates use the atlas.
export function route(b: Body, target: Point, lv: number, cell = 10): Point[] {
  const car = b.ride === 'cng',
    start: Point = [b.x, b.z],
    end = car ? roadPoint(target) : target
  const queue = new Queue(),
    costs = new Map<number, number>()

  const origin = car ? roadPoint(start) : start
  queue.push({ point: origin, cost: 0, score: 0 })
  for (let i = 0; queue.a.length && i < 240000; i++) {
    const n = queue.pop(),
      p = n.point
    if ((costs.get(key(p)) ?? Infinity) < n.cost) continue
    if (gap(p, end) < (car ? 0.5 : cell * 1.25)) {
      const path: Point[] = [target]
      for (let node: Step | undefined = n; node; node = node.prev) path.push(node.point)
      return path.reverse()
    }
    const neighbors = car ? graph.get(key(p))! : []
    if (!car)
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) {
          if (!x && !z) continue
          const q: Point = [p[0] + x * cell, p[1] + z * cell]
          if (shore(...q, lv) > 1.3 && shore(p[0] + (x * cell) / 2, p[1] + (z * cell) / 2, lv) > 1)
            neighbors.push(q)
        }
    for (const q of neighbors) {
      const cost = n.cost + gap(p, q) * (car ? 1 : 1 + Math.max(0, 6 - shore(...q, lv)) * 0.12)
      if (cost >= (costs.get(key(q)) ?? Infinity) - 0.001) continue
      costs.set(key(q), cost)
      queue.push({ point: q, prev: n, cost, score: cost + gap(q, end) * (car ? 1 : 1.18) })
    }
  }
  return !car && cell > 5 ? route(b, target, lv, 5) : []
}
