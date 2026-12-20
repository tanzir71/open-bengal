// Reads the baked town and says what is where. No Three.js in here.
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
let T, L
export let sites, lots
export async function loadTown(dir) {
  const js = (f) => fetch(dir + f).then((r) => r.json())
  ;[T, sites, lots] = await Promise.all(['town.json', 'sites.json', 'lots.json'].map(js))
  const raw = new Uint8Array(
      await new Response(
        (await fetch(dir + T.file)).body.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer(),
    ),
    n = T.w * T.h
  L = Object.fromEntries(T.layers.map((k, i) => [k, raw.subarray(i * n, (i + 1) * n)]))
  return T
}
const cell = (x, z) => {
  const c = Math.min(T.w - 1, Math.max(0, Math.round((x - T.x0) / 2 - 0.5))),
    r = Math.min(T.h - 1, Math.max(0, Math.round((z - T.z0) / 2 - 0.5)))
  return r * T.w + c
}
const smooth = (a) => (x, z) => {
  const u = Math.min(T.w - 1.001, Math.max(0, (x - T.x0) / 2 - 0.5)),
    v = Math.min(T.h - 1.001, Math.max(0, (z - T.z0) / 2 - 0.5)),
    c = u | 0,
    r = v | 0,
    f = u - c,
    g = v - r,
    i = r * T.w + c,
    d = L[a]
  return (d[i] * (1 - f) + d[i + 1] * f) * (1 - g) + (d[i + T.w] * (1 - f) + d[i + T.w + 1] * f) * g
}
const w = smooth('water'),
  q = smooth('road'),
  k = smooth('dens')
let bites = []
export const bounds = () => T
export const ground = (x, z) => {
  const s = edge(x, z)
  return s < 0 ? -Math.min(4, 0.2 - s * 0.2) : 0.1 + 0.8 * step(0, 3.5, s)
}
/** Ground the Meghna has taken at this stop: pass the plots whose state is river. Each becomes an inlet open to the river. */
export function setBites(list) {
  bites = list.map(({ x, z }) => {
    let best = [1, 0],
      d = 1e9
    for (let a = 0; a < 32; a++)
      for (let r = 10; r < 120; r += 4) {
        const c = Math.cos((a / 32) * 6.283),
          s = Math.sin((a / 32) * 6.283)
        if (waterKind(x + c * r, z + s * r) === 3) {
          if (r < d) {
            d = r
            best = [c, s]
          }
          break
        }
      }
    return { x, z, ex: x + best[0] * (d + 14), ez: z + best[1] * (d + 14) }
  })
}
const bite = (x, z) => {
  let m = -99
  for (const b of bites) {
    if (Math.abs(x - b.x) > 180 || Math.abs(z - b.z) > 180) continue
    const vx = b.ex - b.x,
      vz = b.ez - b.z,
      t = Math.min(1, Math.max(0, ((x - b.x) * vx + (z - b.z) * vz) / (vx * vx + vz * vz)))
    m = Math.max(
      m,
      11 + t * 13 + (noise(x * 0.09, z * 0.09) - 0.5) * 9 - Math.hypot(x - b.x - vx * t, z - b.z - vz * t),
    )
  }
  return m
}
/** Metres into the water, negative on land. */ export const wet = (x, z) => {
  const d = (w(x, z) - 128) / 2
  return bites.length ? Math.max(d, bite(x, z)) : d
}
/** Metres into a road, negative beside it. */ export const road = (x, z) => (q(x, z) - 128) / 2
/** How built up it is today, 0 to 1. */ export const dens = (x, z) => k(x, z) / 255
/** 1 pond, 2 canal, 3 river. */ export const waterKind = (x, z) => L.kind[cell(x, z)] & 15
export const isBridge = (x, z) => L.kind[cell(x, z)] >> 4
/** 1 lane, 2 main road, 3 highway: the biggest within reach. */ export function roadClass(x, z, r = 4) {
  let m = 0
  for (let a = -r; a <= r; a += 2) for (let b = -r; b <= r; b += 2) m = Math.max(m, L.cls[cell(x + a, z + b)])
  return m
}
/** The way a road runs here, as a turn around Y. */ export function roadTurn(x, z, r = 14) {
  let a = 0,
    b = 0,
    c = 0
  for (let i = -r; i <= r; i += 2)
    for (let j = -r; j <= r; j += 2)
      if (L.cls[cell(x + i, z + j)] && i * i + j * j <= r * r) {
        a += i * i
        b += i * j
        c += j * j
      }
  const t = 0.5 * Math.atan2(2 * b, a - c)
  return Math.atan2(Math.cos(t), Math.sin(t))
}
/** Metres to the edge of ground a person can stand on. */ export const edge = (x, z) => -wet(x, z)
/** Which roads exist at a stop. The highway came with the 1977 bridge. Before 1905 the smaller lanes are field paths. */
export const roadAt = (era, cls) => (cls === 3 ? era >= 3 : true)
