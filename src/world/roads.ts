// The road network as drawing and rules both need it. Port of reference/lookdev/roads.js. No Three.js here.
import { TRAVEL as T } from '../road/tuning'
export const ROAD = {
  laneM: 3.6,
  shoulderM: 2.2,
  medianM: 1.8,
  bankM: 7,
  flatM: 4.2, // level ground kept beside the tar: wider than one 4 m land cell, so no hill pokes through
  topM: 1.5, // height of the tar on flat land
  deckM: 5.2,
  greatM: 11,
  rampM: 70,
}
export interface Road {
  a: number
  b: number
  ref: string
  lanes: number
  bridges: number[][]
  /** x0, z0, x1, z1 ... game metres */
  p: number[]
  i: number
  half: number
  s: number[]
  len: number
}
export interface Stop {
  id: string
  en: string
  bn: string
  kind: string
  node: number
  x: number
  z: number
  country: string
  links: (string | number)[][]
}
export interface Near {
  r: Road
  s: number
  d: number
  /** -1 left, +1 right, as the road was drawn */
  side: number
}
export type Roads = Awaited<ReturnType<typeof openRoads>>
const CELL = 64,
  key = (c: number, r: number) => c * 65536 + r

export async function openRoads(base = './world/') {
  const [net, stops] = (await Promise.all(
    ['roads.json', 'stops.json'].map(async (f) => (await fetch(base + f)).json()),
  )) as [{ roads: Road[] }, Stop[]]
  const grid = new Map<number, [Road, number][]>()
  net.roads.forEach((r, i) => {
    r.i = i
    r.half = r.lanes * ROAD.laneM + (r.lanes > 1 ? ROAD.medianM / 2 : 0) + ROAD.shoulderM
    r.s = [0]
    for (let k = 2; k < r.p.length; k += 2)
      r.s.push(r.s.at(-1)! + Math.hypot(r.p[k] - r.p[k - 2], r.p[k + 1] - r.p[k - 1]))
    r.len = r.s.at(-1)!
    for (let k = 0; k < r.p.length - 2; k += 2) {
      const [ax, az, bx, bz] = r.p.slice(k, k + 4),
        n = Math.ceil(Math.hypot(bx - ax, bz - az) / 32),
        seen = new Set<number>()
      for (let j = 0; j <= n; j++)
        for (let u = -1; u <= 1; u++)
          for (let v = -1; v <= 1; v++) {
            const q = key(
              Math.floor((ax + ((bx - ax) * j) / n) / CELL) + u,
              Math.floor((az + ((bz - az) * j) / n) / CELL) + v,
            )
            if (seen.has(q)) continue
            seen.add(q)
            if (!grid.has(q)) grid.set(q, [])
            grid.get(q)!.push([r, k])
          }
    }
  })
  /** Nearest road within about 64 m, or null */
  const near = (x: number, z: number): Near | null => {
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))
    if (!list) return null
    let best: Near | null = null,
      bd = 80
    for (const [r, k] of list) {
      const ax = r.p[k],
        az = r.p[k + 1],
        dx = r.p[k + 2] - ax,
        dz = r.p[k + 3] - az,
        L2 = dx * dx + dz * dz || 1,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)),
        d = Math.hypot(x - ax - dx * t, z - az - dz * t)
      if (d >= bd) continue
      bd = d
      best = { r, s: r.s[k / 2] + t * Math.sqrt(L2), d, side: Math.sign(dx * (z - az) - dz * (x - ax)) || 1 }
    }
    return best
  }
  /** A spot on a road and which way it runs. off: metres to the right of the way it was drawn */
  const point = (r: Road, s: number, off = 0, out = { x: 0, z: 0, yaw: 0 }) => {
    s = Math.max(0, Math.min(r.len, s))
    let k = 0,
      hi = r.s.length - 2
    while (k < hi) {
      const m = (k + hi + 1) >> 1
      if (r.s[m] <= s) k = m
      else hi = m - 1
    }
    const t = (s - r.s[k]) / (r.s[k + 1] - r.s[k] || 1),
      ax = r.p[k * 2],
      az = r.p[k * 2 + 1],
      dx = r.p[k * 2 + 2] - ax,
      dz = r.p[k * 2 + 3] - az,
      L = Math.hypot(dx, dz) || 1
    out.x = ax + dx * t - (dz / L) * off
    out.z = az + dz * t + (dx / L) * off
    out.yaw = Math.atan2(dx, dz)
    return out
  }
  /** Metres the tar is lifted: 0 on the ground, up to the deck of a bridge. Launches pass under the great ones. */
  const deck = (r: Road, s: number) => {
    let h = 0
    for (const [a, b] of r.bridges) {
      const great = b - a > 400,
        o = s < a ? a - s : s > b ? s - b : 0,
        u = Math.max(0, 1 - o / (great ? ROAD.rampM * 2.4 : ROAD.rampM))
      h = Math.max(h, u * u * (3 - 2 * u) * (great ? ROAD.greatM : ROAD.deckM))
    }
    return h
  }
  /** The roads from one stop to another, each with the way it is driven */
  const way = (from: string, to: string): [Road, boolean][] => {
    const a = stops.find((q) => q.id === from)!.node,
      b = stops.find((q) => q.id === to)!.node,
      D = new Map([[a, 0]]),
      prev = new Map<number, Road>(),
      todo = new Set([a])
    while (todo.size) {
      let u = -1,
        low = Infinity
      for (const n of todo) if (D.get(n)! < low) [low, u] = [D.get(n)!, n]
      todo.delete(u)
      if (u === b) break
      for (const r of net.roads)
        if (r.a === u || r.b === u) {
          const v = r.a === u ? r.b : r.a
          if (low + r.len < (D.get(v) ?? Infinity)) (D.set(v, low + r.len), prev.set(v, r), todo.add(v))
        }
    }
    const out: [Road, boolean][] = []
    for (let n = b; n !== a; ) {
      const r = prev.get(n)
      if (!r) return []
      out.unshift([r, r.b === n])
      n = r.b === n ? r.a : r.b
    }
    return out
  }
  return { roads: net.roads, stops, near, point, deck, way }
}
/** Metres from the middle of the road to a lane, as it was drawn. g: 1 for traffic going the way it was drawn. lane 1 is the outer one. We keep left. */
export const laneOff = (r: Road, g: number, lane: number) =>
  -g * (r.lanes > 1 ? ROAD.medianM / 2 + (r.lanes - Math.min(lane, r.lanes) + 0.5) * ROAD.laneM : ROAD.laneM * 0.5)

// From src/sim/walk.ts. The terrain and walker must share the same boarding point.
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
