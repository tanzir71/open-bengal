// Reads the baked map of the port and the river. The same functions feed drawing, movement and the chart, so a thing that looks like water is water.
import { makeGeo } from './geo.js'
const gunzip = async (url) =>
  new Uint8Array(
    await new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  )
export const hash = (x, z, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const noise = (x, z) => {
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
export const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const ROAD = { main: 9, road: 6.5, lane: 4, yard: 12, quay: 14, gate: 12 } // width in metres. Port lanes are wide: two trailers pass
export const QUAY_Y = 2.4 // the quay deck stands this far above the water drawn at 0
/** ground ids in public/ctg-port/world/chunks */
export const G = { field: 1, trees: 2, hill: 3, port: 4, grass: 5, mud: 6, town: 7, mangrove: 8, airfield: 9 }

export async function openWorld(assets) {
  const url = (f) => assets.url('ctg-port/world/' + f)
  const get = async (f) => (await fetch(url(f))).json(),
    [man, places, roads, port, channel, rails] = await Promise.all(
      ['manifest.json', 'places.json', 'roads.json', 'port.json', 'channel.json', 'rails.json'].map(get),
    )
  const N = man.cells + 2,
    cache = new Map(),
    CS = man.cellM,
    CH = man.chunkM,
    geo = makeGeo(man.lens)
  const chunk = async (i, j) => {
    const k = i + '_' + j
    if (i < 0 || j < 0 || i * CH >= man.worldM[0] || j * CH >= man.worldM[1]) return null
    if (!cache.has(k)) cache.set(k, await gunzip(url(`chunks/${k}.gz`)))
    return cache.get(k)
  }
  /** Everything within `half` metres of (x, z), at one tide. tide: 0 low water, 1 high water (tideLevel() in reference/missions/clock.js). */
  async function region(x, z, half, tide = 0.6) {
    const i0 = Math.floor((x - half - 16) / CH),
      i1 = Math.floor((x + half + 16) / CH),
      j0 = Math.floor((z - half - 16) / CH),
      j1 = Math.floor((z + half + 16) / CH),
      C = {}
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) C[i + '_' + j] = await chunk(i, j)
    const raw = (c, r, p) => {
      const i = Math.floor(c / man.cells),
        j = Math.floor(r / man.cells),
        d = C[i + '_' + j]
      return d ? d[p * N * N + (r - j * man.cells + 1) * N + c - i * man.cells + 1] : [255, 255, 1, 0][p]
    }
    const bil = (p, x, z) => {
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
    const wob = (x, z) => (noise(x * 0.045, z * 0.045) - 0.5) * 9 + (noise(x * 0.15 + 9, z * 0.15) - 0.5) * 3
    const cell = (x, z) =>
      raw(
        Math.floor((x + (noise(x * 0.07 + 5, z * 0.07) - 0.5) * 12) / CS),
        Math.floor((z + (noise(x * 0.07, z * 0.07 + 5) - 0.5) * 12) / CS),
        2,
      )
    const depots = places.filter((p) => p.yard).map((p) => p.yard),
      inDepot = (x, z) =>
        depots.some((y) => {
          const dx = x - y.a[0],
            dz = z - y.a[1],
            u = dx * y.dir[0] + dz * y.dir[1],
            v = dx * y.across[0] + dz * y.across[1]
          return u > 0 && u < y.len && v > -4 && v < y.depth
        })
    const isPort = (x, z) => raw(Math.floor(x / CS), Math.floor(z / CS), 2) === G.port || inDepot(x, z)
    /** Metres to the water's edge at this tide. Above 0 is water. The quay is a wall: no wobble along it. */
    const edge = (x, z, level = tide) => {
      const d = bil(0, x, z) - 128,
        f = bil(1, x, z) - 128,
        s = d + (f - d) * level
      if (isPort(x, z) || isPort(x + 12, z) || isPort(x - 12, z) || isPort(x, z + 12) || isPort(x, z - 12))
        return s
      return Math.abs(s) < 40 ? s + wob(x, z) * (1 - Math.abs(s) / 40) * 0.8 : s
    }
    const ground = (x, z) => (isPort(x, z) ? G.port : cell(x, z))
    // roads in 32 m buckets
    const B = new Map(),
      lines = roads.filter((r) =>
        r.p.some(([a, b], i) => {
          const [c, d] = r.p[i - 1] || [a, b]
          return (
            Math.min(a, c) < x + half + 60 &&
            Math.max(a, c) > x - half - 60 &&
            Math.min(b, d) < z + half + 60 &&
            Math.max(b, d) > z - half - 60
          )
        }),
      )
    for (const r of lines)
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
    const road = (x, z) => {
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
              d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) - ROAD[c] / 2
            if (d < best) {
              best = d
              cls = c
            }
          }
      return [best, cls]
    }
    /** Ground height in metres. Water is at 0. The port is flat at the quay deck. */
    const height = (x, z) => {
      const s = edge(x, z)
      if (s > 0) return isPort(x, z) ? -6 : -Math.min(7, 0.25 + s * 0.16)
      if (isPort(x, z)) return QUAY_Y
      const near = Math.min(1, step(0, 30, -s)),
        h = bil(3, x, z) * man.heightStepM
      return 0.1 + 1.4 * step(0, 6, -s) + h * near + (noise(x * 0.09, z * 0.09) - 0.5) * 0.5 * step(3, 14, -s)
    }
    const near = places
      .map((p) => [Math.hypot(p.x - x, p.z - z) / (p.r || 400), p])
      .sort((a, b) => a[0] - b[0])[0][1]
    return { edge, ground, height, road, near, tide, lines, isPort, inDepot }
  }
  return {
    man,
    places,
    roads,
    port,
    channel,
    rails,
    geo,
    region,
    place: (k) => places.find((p) => p.key === k),
  }
}
