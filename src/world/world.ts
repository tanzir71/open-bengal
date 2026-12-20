// The country, as every game already reads it. Streaming from places/rivers/src/world/world.ts, ground() from places/sky.
// Changed: file paths, and ROAD, which lays the land up to the tar.
import manifest from '../../public/places/sky/world/manifest.json'
import { ROAD, station, type Roads } from './roads'
import { TRAVEL as T } from '../road/tuning'
export type Season = 'winter' | 'summer' | 'monsoon' | 'autumn'
export type Point = { x: number; z: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const hash = (x: number, z: number, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const vn = (x: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    a = f * f * (3 - 2 * f),
    b = g * g * (3 - 2 * g)
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
}
export const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export async function unzip(url: string, n: number) {
  const res = await fetch('./' + url)
  if (!res.ok || !res.body) throw Error(url + ' unavailable')
  const data = new Uint8Array(await res.arrayBuffer())
  if (data.length === n) return data
  const bytes = new Uint8Array(
    await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  )
  if (bytes.length !== n) throw Error('Incomplete ' + url)
  return bytes
}
const N = 258 * 258,
  sea = new Uint8Array(3 * N)
sea.fill(255, 0, N)
sea.fill(250, N, 2 * N)
sea.fill(8, 2 * N)
const planes = manifest.regionFile.planes
const regionKeys = Object.fromEntries(planes.map((p, i) => [p, i * 65536]))
export class World {
  season: Season = 'winter'
  // Index the stop yards once. The source shoreline is sampled on an 8 m grid
  // and can otherwise put a stop and its occupants under a bridge.
  private yards = new Map<number, Point[]>()
  constructor(readonly roads: Roads) {
    const radius = Math.max(T.yardRadiusM, T.clearRadiusM)
    for (const stop of roads.stops) {
      const p = station(roads, stop).center
      for (let a = (p.x - radius) >> 7; a <= (p.x + radius) >> 7; a++)
        for (let b = (p.z - radius) >> 7; b <= (p.z + radius) >> 7; b++) {
          const key = a + b * 1024
          if (!this.yards.has(key)) this.yards.set(key, [])
          this.yards.get(key)!.push(p)
        }
    }
  }
  yardDistance(x: number, z: number) {
    const points = this.yards.get((x >> 7) + (z >> 7) * 1024)
    if (!points) return Infinity
    let d = Infinity
    for (const p of points) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2)
    return Math.sqrt(d)
  }
  private chunks = new Map<number, Uint8Array>()
  private regions = new Map<number, Uint8Array>()
  private pending = new Map<number, Promise<void>>()
  private cx = -1
  private cz = -1
  private dir = -1
  private load(x: number, z: number, region = false): Promise<void> | undefined {
    if (!manifest.chunkMap[z]?.[x]) return
    if (region) {
      x >>= 2
      z >>= 2
    }
    const k = x + z * 32,
      cache = region ? this.regions : this.chunks,
      id = region ? k + 2048 : k
    if (cache.has(k)) return
    if (this.pending.has(id)) return this.pending.get(id)
    const name = x + '_' + z
    const data = region
      ? unzip('places/sky/world/region/' + name + '.rvr', 65536 * planes.length)
      : manifest.chunkMap[z][x] === 's'
        ? Promise.resolve(sea)
        : unzip('world/chunks/' + name + '.rvc', 3 * N)
    const job = data
      .then((b) => {
        cache.set(k, b)
      })
      .finally(() => this.pending.delete(id))
    this.pending.set(id, job)
    return job
  }
  async prepare(x: number, z: number) {
    const a = Math.floor(x / 2048),
      b = Math.floor(z / 2048)
    const loads = []
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++) {
        loads.push(this.load(i, j), this.load(i, j, true))
      }
    await Promise.all(loads)
  }
  stream(x: number, z: number, yaw: number) {
    const a = x >> 11,
      b = z >> 11,
      dir = Math.round((yaw * 4) / Math.PI)
    if (this.cx === a && this.cz === b && this.dir === dir) return
    this.cx = a
    this.cz = b
    this.dir = dir
    for (const k of this.chunks.keys())
      if (Math.max(Math.abs((k & 31) - a), Math.abs((k >> 5) - b)) > 3) this.chunks.delete(k)
    for (const k of this.regions.keys())
      if (Math.max(Math.abs((k & 31) - (a >> 2)), Math.abs((k >> 5) - (b >> 2))) > 1) this.regions.delete(k)
    const retry = () => {
      setTimeout(() => {
        this.dir = Infinity
      }, 3000)
    }
    this.prepare(x, z).catch(retry)
    for (let i = 2; i <= 3; i++) {
      const u = a + Math.round(i * Math.sin(yaw)),
        v = b + Math.round(i * Math.cos(yaw))
      this.load(u, v)?.catch(retry)
      this.load(u, v, true)?.catch(retry)
    }
  }
  reg(k: string, x: number, z: number) {
    const b = this.regions.get((x >> 13) + (z >> 13) * 32)
    return b?.[regionKeys[k] + ((z >> 5) & 255) * 256 + ((x >> 5) & 255)] ?? 0
  }
  cell(x: number, z: number, plane: number) {
    const b = this.chunks.get((x >> 11) + (z >> 11) * 32)
    return b?.[plane * N + (((z >> 3) & 255) + 1) * 258 + ((x >> 3) & 255) + 1] ?? 0
  }
  private sample(b: Uint8Array, i: number) {
    const s = (b[i] - 128) * 0.5
    if (this.season === 'monsoon' && s <= 0 && b[2 * N + i] === 10 && b[i + N] <= 3) return 5
    return s
  }
  shore(x: number, z: number) {
    return Math.min(this.shoreline(x, z), this.yardDistance(x, z) - T.yardRadiusM)
  }
  private shoreline(x: number, z: number) {
    const u = x / 8 - 0.5,
      v = z / 8 - 0.5,
      c = Math.floor(u),
      r = Math.floor(v),
      f = u - c,
      g = v - r
    const b = this.chunks.get((x >> 11) + (z >> 11) * 32)
    if (!b || x < 0 || z < 0 || x >= manifest.worldM[0] || z >= manifest.worldM[1]) return -64
    const i = (r - (z >> 11) * 256 + 1) * 258 + c - (x >> 11) * 256 + 1
    const s =
      (this.sample(b, i) * (1 - f) + this.sample(b, i + 1) * f) * (1 - g) +
      (this.sample(b, i + 258) * (1 - f) + this.sample(b, i + 259) * f) * g
    if (Math.abs(s) >= 40) return s
    return s + ((vn(x * 0.045, z * 0.045) - 0.5) * 9 + (vn(x * 0.15 + 9, z * 0.15) - 0.5) * 3) * (1 - Math.abs(s) / 40)
  }
  inside(x: number, z: number) {
    return this.reg('country', x, z) === 1
  }
  land(x: number, z: number, s = this.shore(x, z)) {
    const el = this.cell(x, z, 0) > 128 ? 0 : this.cell(x, z, 1) * 0.5
    return s > 0
      ? -Math.min(6, 0.25 + s * 0.16)
      : 0.15 + 1.05 * sm(0, 5, -s) + el * sm(10, 60, -s) + (vn(x * 0.09, z * 0.09) - 0.5) * 0.7 * sm(3, 14, -s)
  }
  surface(x: number, z: number) {
    const n = this.roads.near(x, z)
    if (n && n.d <= n.r.half) return ROAD.topM + this.roads.deck(n.r, n.s)
    return this.ground(x, z, this.shore(x, z), n)
  }
  /** Height of the ground. ROAD: level under the tar, a bank down to the field, a ramp up to each bridge. */
  ground(x: number, z: number, s = this.shore(x, z), n = this.roads.near(x, z)) {
    const h = this.land(x, z, s)
    if (!n || n.d > n.r.half + 34) return h
    const y = ROAD.topM + this.roads.deck(n.r, n.s)
    if (s > -1 && y > 3) return h
    const bank = ROAD.bankM + Math.max(0, y - ROAD.topM) * 2.2,
      k = 1 - sm(n.r.half + ROAD.flatM, n.r.half + ROAD.flatM + bank, n.d)
    return h + (Math.max(y - 0.18, 0) - h) * k
  }
}
