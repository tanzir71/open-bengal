// Reads the baked map of Khulna. The same functions feed drawing, movement and the chart, so a thing that looks like water is water.
import type { Season } from '../../district'
import { makeGeo } from './geo'
export type Point = number[]
export interface Road {
  c: 'lane' | 'road' | 'main'
  p: Point[]
}
export interface Place {
  key: string
  id: number
  x: number
  z: number
  r: number
  en: string
  bn: string
  kind: string
  spot: string
  board: Point
  road: Point
  links: number[][]
  jonaki: { at: Point; pattern: string }
  [field: string]: any
}
async function gunzip(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw Error('Map unavailable')
  const b = new Uint8Array(await r.arrayBuffer())
  return b[0] === 31 && b[1] === 139
    ? new Uint8Array(
        await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      )
    : b
}
export const hash = (x: number, z: number, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const noise = (x: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    a = f * f * (3 - 2 * f),
    b = g * g * (3 - 2 * g)
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) +
    (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  )
}
export const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** How full the land is, by season. 0 is the winter edge, 1 the monsoon edge. The four names are the ones the job generator uses. */
export const LEVEL = { winter: 0, spring: 0.15, monsoon: 1, autumn: 0.55 } // spring is the driest month here: the beels are lowest in April
export const ROAD = { main: 8, road: 6, lane: 2.6 } // lanes include the earth paths along the gher dykes     // width in metres

export async function openWorld(base: string) {
  const get = async (f: string) => (await fetch(base + f)).json(),
    [man, places, roads]: [any, Place[], Road[]] = (await Promise.all(
      ['manifest.json', 'places.json', 'roads.json'].map(get),
    )) as [any, Place[], Road[]]
  const N = man.cells + 2,
    cache = new Map<string, Promise<Uint8Array>>(),
    CS = man.cellM,
    CH = man.chunkM
  const chunk = async (i: number, j: number) => {
    const k = i + '_' + j
    if (i < 0 || j < 0 || i * CH >= man.worldM[0] || j * CH >= man.worldM[1]) return null
    if (!cache.has(k)) cache.set(k, gunzip(`${base}chunks/${k}.gz`))
    return cache.get(k)
  }
  /** Everything within `half` metres of (x, z), for one season. */
  async function region(x: number, z: number, half: number, season: Season = 'monsoon', pads: Point[] = []) {
    // pads: [x, z, radius] spots levelled for a building or a pool
    const i0 = Math.floor((x - half - 16) / CH),
      i1 = Math.floor((x + half + 16) / CH),
      j0 = Math.floor((z - half - 16) / CH),
      j1 = Math.floor((z + half + 16) / CH),
      C: Record<string, Uint8Array | null> = {}
    const L = LEVEL[season] ?? season
    const tasks: Promise<void>[] = []
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        tasks.push(
          chunk(i, j).then((data) => {
            C[i + '_' + j] = data ?? null
          }),
        )
    await Promise.all(tasks)
    // Keep a sliding window. Warm three chunks in the direction of travel.
    for (const key of cache.keys()) {
      const [i, j] = key.split('_').map(Number)
      if (i < i0 - 3 || i > i1 + 3 || j < j0 - 3 || j > j1 + 3) cache.delete(key)
    }

    const raw = (c: number, r: number, p: number) => {
      const i = Math.floor(c / man.cells),
        j = Math.floor(r / man.cells),
        d = C[i + '_' + j]
      return d ? d[p * N * N + (r - j * man.cells + 1) * N + c - i * man.cells + 1] : [128, 128, 129, 0][p]
    }
    const bil = (p: number, x: number, z: number) => {
      const c = x / CS - 0.5,
        r = z / CS - 0.5,
        i = Math.floor(c),
        j = Math.floor(r),
        f = c - i,
        g = r - j
      return (
        (raw(i, j, p) * (1 - f) + raw(i + 1, j, p) * f) * (1 - g) +
        (raw(i, j + 1, p) * (1 - f) + raw(i + 1, j + 1, p) * f) * g
      )
    }
    const wob = (x: number, z: number) =>
      (noise(x * 0.09, z * 0.09) - 0.5) * 2.4 + (noise(x * 0.3 + 9, z * 0.3) - 0.5) * 0.8 // small: ponds, ghers and dykes are 4 m features
    /** Metres to the water's edge for this season. Above 0 is water. */
    const edge = (x: number, z: number) => {
      const d = bil(0, x, z) - 128,
        f = bil(1, x, z) - 128,
        s = d + (f - d) * L
      return Math.abs(s) < 10 ? s + wob(x, z) * (1 - Math.abs(s) / 10) : s
    }
    const cell = (x: number, z: number) =>
      raw(
        Math.floor((x + (noise(x * 0.07 + 5, z * 0.07) - 0.5) * 4) / CS),
        Math.floor((z + (noise(x * 0.07, z * 0.07 + 5) - 0.5) * 4) / CS),
        2,
      )
    const ground = (x: number, z: number) => cell(x, z) & 127,
      out = (x: number, z: number) => raw(Math.floor(x / CS), Math.floor(z / CS), 2) > 127
    const near = places
      .map((p): [number, Place] => [Math.hypot(p.x - x, p.z - z) / p.r, p])
      .sort((a, b) => a[0] - b[0])[0][1]
    // The baked lane ends inside the excavated home pond. Use the waterline
    // for both the visible path and the transition from walking to wading.
    const pond = places.find((place) => place.home)!.home.pond
    const inPond = (x: number, z: number) =>
      Math.abs(x - pond.at[0]) <= pond.w / 2 + 1 &&
      Math.abs(z - pond.at[1]) <= pond.d / 2 + 1 &&
      edge(x, z) > -0.5
    // roads, in 32 m buckets
    const B = new Map(),
      lines = roads.filter((r) =>
        r.p.some(([a, b]) => Math.abs(a - x) < half + 60 && Math.abs(b - z) < half + 60),
      )
    const tr = near.flock ? [{ c: 'trail', p: near.flock.p }] : []
    for (const r of [...lines, ...tr])
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1],
          b = r.p[i],
          n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 16))
        let last = ''
        for (let q = 0; q <= n; q++) {
          const k =
            Math.floor((a[0] + ((b[0] - a[0]) * q) / n) / 32) +
            '_' +
            Math.floor((a[1] + ((b[1] - a[1]) * q) / n) / 32)
          if (k !== last) {
            ;(B.get(k) || B.set(k, []).get(k)).push([a, b, r.c])
            last = k
          }
        }
      }
    /** Metres from the road's edge and which road. Below 0 is on it. */
    const road = (x: number, z: number): [number, string] => {
      let best = 99,
        cls = ''
      const i = Math.floor(x / 32),
        j = Math.floor(z / 32)
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const [p, q, c] of B.get(i + a + '_' + (j + b)) || []) {
            const dx = q[0] - p[0],
              dz = q[1] - p[1],
              t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))),
              d =
                Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) -
                (c === 'trail' ? 1.8 : ROAD[c as Road['c']]) / 2
            if (d < best) {
              best = d
              cls = c
            }
          }
      if (cls === 'lane' && best < 0 && inPond(x, z)) return [99, '']
      return [best, cls]
    }
    /** Ground height in metres. Water is at 0. The delta is flat: the bandh, homestead mounds and roads are what stand up. */
    const land = (x: number, z: number) => {
      const s = edge(x, z)
      if (s > 0) return -Math.min(3, 0.2 + s * 0.14)
      const h = bil(3, x, z) * man.heightStepM
      return (
        0.1 +
        0.5 * step(0, 3, -s) +
        Math.max(0, h - 0.5) +
        (noise(x * 0.11, z * 0.11) - 0.5) * 0.12 * step(2, 8, -s)
      )
    }
    const level = pads.map(([a, b, r]) => [a, b, r, land(a, b)]),
      height = (x: number, z: number) => {
        let y = land(x, z)
        for (const [a, b, r, h] of level) {
          const d = Math.hypot(x - a, z - b)
          if (d < r * 1.7) y += (h - y) * (1 - step(r, r * 1.7, d))
        }
        return y
      }
    return {
      edge,
      inPond,
      ground,
      out,
      height,
      road,
      near,
      level: L,
      lines,
      trail: near.flock ? { p: near.flock.p } : null,
    }
  }
  return {
    man,
    places,
    roads,
    region,
    place: (k: string) => places.find((p) => p.key === k)!,
    geo: makeGeo(man.lens),
    ahead(x: number, z: number, heading: number) {
      for (let i = 1; i <= 3; i++)
        void chunk(
          Math.floor(x / CH + Math.sin(heading) * i),
          Math.floor(z / CH + Math.cos(heading) * i),
        ).catch(() => {})
    },
  }
}

export type World = Awaited<ReturnType<typeof openWorld>>
export type Region = Awaited<ReturnType<World['region']>>
