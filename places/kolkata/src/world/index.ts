export type Point = { x: number; z: number }
export interface Pitch extends Point {
  id: number
  name: string
  district: string
  face: number
  links: [number, number][]
}
export interface District extends Point {
  id: string
  name: string
  bn: string
  style: string
}
export type City = {
  window: { x0: number; z0: number; w: number; h: number }
  pitches: Pitch[]
  districts: District[]
  trams: Record<string, [number, number][]>
  crossings: number[][]
  streets: { name: string; lines: number[][][] }[]
}
export type World = Awaited<ReturnType<typeof loadWorld>>
export type Lot = World['lots'][number]
export function nearest<P extends Point>(p: Point, list: P[]) {
  let d = Infinity,
    near = list[0]
  for (const a of list) {
    const r = (a.x - p.x) ** 2 + (a.z - p.z) ** 2
    if (r < d) {
      d = r
      near = a
    }
  }
  return near
}
// Reads the baked Kolkata. One file of lists, two small pictures, one list of buildings. No Three.js in here, so the game logic can use it too.
export const KIND = { block: 0, footpath: 1, park: 2, water: 3, square: 4, rail: 5, ghat: 6, grove: 7 },
  WALK = 8,
  STALL = 2.67,
  STYLES = ['north', 'trade', 'office', 'south']
export const hash = (x: number, z: number, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
async function grey(url: string) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    }),
    c = document.createElement('canvas')
  c.width = b.width
  c.height = b.height
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(b, 0, 0)
  const d = x.getImageData(0, 0, b.width, b.height).data,
    o = new Uint8Array(b.width * b.height)
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4]
  return o
}
export async function loadWorld(dir: string) {
  const [city, road, kind, lotsRaw] = await Promise.all([
    fetch(dir + 'city.json').then((r) => r.json() as Promise<City>),
    grey(dir + 'road.png'),
    grey(dir + 'kind.png'),
    fetch(dir + 'lots.bin').then((r) => r.arrayBuffer()),
  ])
  return decodeWorld(city, road, kind, lotsRaw)
}
export function decodeWorld(city: City, road: Uint8Array, kind: Uint8Array, lotsRaw: ArrayBuffer) {
  const { x0, z0, w, h } = city.window
  const v = new DataView(lotsRaw),
    lots = []
  for (let i = 0; i < lotsRaw.byteLength; i += 8) {
    const f = v.getUint8(i + 6)
    lots.push({
      x: v.getInt16(i, true) / 10,
      z: v.getInt16(i + 2, true) / 10,
      ry: (v.getUint8(i + 4) / 256) * Math.PI * 2,
      w: v.getUint8(i + 5),
      style: STYLES[f & 3],
      cut: !!(f & 4),
      ring: f >> 3,
      v: v.getUint8(i + 7),
    })
  }
  const cell = (a: Uint8Array, i: number, j: number) =>
    a[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))]
  /** Metres to the nearest kerb. Above 0 is carriageway. Smooth between cells. */
  const toKerb = (x: number, z: number) => {
    const a = x - x0 - 0.5,
      b = z - z0 - 0.5,
      i = Math.floor(a),
      j = Math.floor(b),
      f = a - i,
      g = b - j
    return (
      ((cell(road, i, j) * (1 - f) + cell(road, i + 1, j) * f) * (1 - g) +
        (cell(road, i, j + 1) * (1 - f) + cell(road, i + 1, j + 1) * f) * g -
        128) /
      8
    )
  }
  const kindAt = (x: number, z: number) => cell(kind, Math.floor(x - x0), Math.floor(z - z0))
  /** Can the player stand here? */
  const open = (x: number, z: number) =>
    x > x0 && z > z0 && x < x0 + w && z < z0 + h && (toKerb(x, z) > 0 || ((1 << kindAt(x, z)) & 86) !== 0)
  /** Unit vector pointing away from the nearest kerb, into the road. */
  const intoRoad = (x: number, z: number) => {
    const gx = toKerb(x + 1.5, z) - toKerb(x - 1.5, z),
      gz = toKerb(x, z + 1.5) - toKerb(x, z - 1.5),
      n = Math.hypot(gx, gz) || 1
    return [gx / n, gz / n]
  }
  /** Heading for traffic in the near lane. India drives on the left: the kerb is on the driver's left. */
  const laneHeading = (x: number, z: number) => {
    const [a, b] = intoRoad(x, z)
    return Math.atan2(b, -a)
  }
  const pitch = (district: string, n = 0) => city.pitches.filter((p) => p.district === district)[n]
  return { city, road, kind, lots, w, h, x0, z0, toKerb, kindAt, open, intoRoad, laneHeading, pitch }
}
