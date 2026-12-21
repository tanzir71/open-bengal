// From reference/lookdev/world.js
// Reads the baked map of the Rajshahi mango belt. The same functions feed drawing, movement and the chart, so a thing that looks like water is water.
// No Three.js in here: the game, the chart and the job code can all use it.
// From ../sylhet/src/world/world.js
// Reads the baked map of Sylhet. The same functions feed drawing, movement and the chart, so a thing that looks like water is water.
async function gunzip(url) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Missing map tile')
  const data = await response.arrayBuffer()
  return new Uint8Array(
    new Uint8Array(data)[0] === 31 && new Uint8Array(data)[1] === 139
      ? await new Response(
          new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer()
      : data,
  )
}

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
/** How full the rivers are, by phase of the mango year. 0 is the dry-season edge, 1 the monsoon edge. The names are the ones the job generator uses. */
export const LEVEL = { bloom: 0, set: 0.1, harvest: 0.55, late: 1 }
export const ROAD = { main: 8, road: 6, lane: 4 } // drawn width in metres
/** Ground ids in the chunks. */
export const GROUND = {
  1: 'field',
  2: 'village trees',
  3: 'Barind field',
  4: 'orchard',
  5: 'grass',
  6: 'sand',
  7: 'town',
  8: 'beel bed',
  9: 'young orchard',
}

/** The trees of one orchard block from places.json `baguns`. Old trees stand 12 m apart in 6 x 4, young ones 4 m apart in 10 x 8.
 *  The game, the chart and the job code all use this, so a tree you see is a tree you can pick. Ids are stable: `${place}:${block}:${i}`. */
export function baganTrees(place, bi) {
  const b = place.baguns[bi],
    young = b.young,
    sp = young ? 4 : 12,
    nx = young ? 10 : 6,
    nz = young ? 8 : 4,
    a = (b.rot * Math.PI) / 180,
    ca = Math.cos(a),
    sa = Math.sin(a),
    out = []
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const u = (i - (nx - 1) / 2) * sp + (hash(i, j, b.x) - 0.5) * (young ? 0.3 : 1.6),
        v = (j - (nz - 1) / 2) * sp + (hash(j, i, b.z) - 0.5) * (young ? 0.3 : 1.6)
      out.push({
        id: `${place.key}:${bi}:${j * nx + i}`,
        x: b.x + u * ca - v * sa,
        z: b.z + u * sa + v * ca,
        young,
        row: j,
        col: i,
        ry: hash(i, j, 77) * 6.283,
        look: hash(i, j, 78) < 0.5 ? 0 : 1,
      })
    }
  return out
}
/** The corner of a block where its machan stands, and the edge where a van stops. */
export function baganSpots(place, bi) {
  const b = place.baguns[bi],
    young = b.young,
    hw = ((young ? 10 : 6) * (young ? 4 : 12)) / 2 + 5,
    hd = ((young ? 8 : 4) * (young ? 4 : 12)) / 2 + 5,
    a = (b.rot * Math.PI) / 180,
    ca = Math.cos(a),
    sa = Math.sin(a),
    p = (u, v) => [b.x + u * ca - v * sa, b.z + u * sa + v * ca]
  return {
    machan: p(hw - 2, hd - 2),
    van: p(0, hd + 3),
    tarp: p(-hw + 6, hd - 1),
    edges: [p(-hw, 0), p(hw, 0), p(0, -hd), p(0, hd)],
  }
}

export async function openWorld(base) {
  const get = async (f) => (await fetch(base + f)).json(),
    [man, places, roads, border, rails] = await Promise.all(
      ['manifest.json', 'places.json', 'roads.json', 'border.json', 'rails.json'].map(get),
    )
  const N = man.cells + 2,
    cache = new Map(),
    CS = man.cellM,
    CH = man.chunkM
  const chunk = async (i, j) => {
    const k = i + '_' + j
    if (i < 0 || j < 0 || i * CH >= man.worldM[0] || j * CH >= man.worldM[1]) return null
    if (!cache.has(k)) cache.set(k, await gunzip(`${base}chunks/${k}.gz`))
    return cache.get(k)
  }
  /** Everything within `half` metres of (x, z), for one phase of the year. */
  async function region(x, z, half, phase = 'harvest', pads = []) {
    // pads: [x, z, radius] spots levelled for a building
    const i0 = Math.floor((x - half - 16) / CH),
      i1 = Math.floor((x + half + 16) / CH),
      j0 = Math.floor((z - half - 16) / CH),
      j1 = Math.floor((z + half + 16) / CH),
      C = {}
    const L = LEVEL[phase] ?? phase
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) C[i + '_' + j] = await chunk(i, j)
    const raw = (c, r, p) => {
      const i = Math.floor(c / man.cells),
        j = Math.floor(r / man.cells),
        d = C[i + '_' + j]
      return d ? d[p * N * N + (r - j * man.cells + 1) * N + c - i * man.cells + 1] : [128, 128, 129, 0][p]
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
    /** Metres to the water's edge for this phase. Above 0 is water. */
    const edge = (x, z) => {
      const d = bil(0, x, z) - 128,
        f = bil(1, x, z) - 128,
        s = d + (f - d) * L
      return Math.abs(s) < 40 ? s + wob(x, z) * (1 - Math.abs(s) / 40) * 0.8 : s
    }
    const cell = (x, z) =>
      raw(
        Math.floor((x + (noise(x * 0.07 + 5, z * 0.07) - 0.5) * 12) / CS),
        Math.floor((z + (noise(x * 0.07, z * 0.07 + 5) - 0.5) * 12) / CS),
        2,
      )
    const ground = (x, z) => cell(x, z) & 127,
      out = (x, z) => raw(Math.floor(x / CS), Math.floor(z / CS), 2) > 127
    const near = places.map((p) => [Math.hypot(p.x - x, p.z - z) / p.r, p]).sort((a, b) => a[0] - b[0])[0][1]
    // roads and rails, in 32 m buckets
    const B = new Map(),
      lines = roads.filter((r) =>
        r.p.some(([a, b]) => Math.abs(a - x) < half + 60 && Math.abs(b - z) < half + 60),
      ),
      rl = rails.filter((p) => p.some(([a, b]) => Math.abs(a - x) < half + 60 && Math.abs(b - z) < half + 60))
    for (const r of [...lines, ...rl.map((p) => ({ c: 'rail', p }))])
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
    /** Metres from the road's edge and which road. Below 0 is on it. Rails count as a 3 m road the van may cross but not follow. */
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
              d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) - (c === 'rail' ? 3 : ROAD[c]) / 2
            if (d < best) {
              best = d
              cls = c
            }
          }
      return [best, cls]
    }
    /** Ground height in metres. Water is at 0. The Barind stands a few metres up; river banks rise in the first 5 m. */
    const land = (x, z) => {
      const s = edge(x, z)
      if (s > 0) return -Math.min(5, 0.25 + s * 0.12)
      const rise = step(6, 60, -s),
        h = bil(3, x, z) * man.heightStepM * rise
      return 0.15 + 1.05 * step(0, 5, -s) + h + (noise(x * 0.09, z * 0.09) - 0.5) * 0.5 * step(3, 14, -s)
    }
    const level = pads.map(([a, b, r]) => [a, b, r, land(a, b)]),
      height = (x, z) => {
        let y = land(x, z)
        for (const [a, b, r, h] of level) {
          const d = Math.hypot(x - a, z - b)
          if (d < r * 1.7) y += (h - y) * (1 - step(r, r * 1.7, d))
        }
        return y
      }
    return { edge, ground, out, height, road, near, level: L, lines, rails: rl }
  }
  return { man, places, roads, border, rails, region, place: (k) => places.find((p) => p.key === k) }
}
