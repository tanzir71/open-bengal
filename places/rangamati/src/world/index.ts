// Reads the real map (public/world) and joins the endless lake to it. Everything else asks these functions, never the files.
import { MAP, outside, farWater, farHeight, farType, noise, hash, step, seedOf } from './far'
export { MAP, noise, hash, step, seedOf }
const CW = 1536,
  CH = 2304,
  CELL = 5
let water: Uint8ClampedArray, ground: Uint8ClampedArray
export type Point = [number, number]
export type Id = number | string
export interface Place {
  id: Id
  key?: string
  en: string
  bn: string
  kind: string
  spot: string
  sell: string
  moor?: Point
  stand?: Point
  land?: Point
  far?: boolean
  gate?: string
  step?: number
}
export interface Road {
  a: number
  b: number
  name: string
  m: number
  pts: [number, number, number][]
}
export let roads: { roads: Road[]; bridges: Road[]; nodes: Point[] },
  places: Place[],
  gates: { key: string; side: string; x: number; z: number; en: string; bn: string }[]
async function pixels(url: string) {
  const im = await createImageBitmap(await (await fetch(url)).blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const c = document.createElement('canvas')
  c.width = im.width
  c.height = im.height
  const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })!
  x.drawImage(im, 0, 0)
  im.close()
  return x.getImageData(0, 0, c.width, c.height).data
}
export function useWorld(
  w: Uint8ClampedArray,
  g: Uint8ClampedArray,
  r: typeof roads,
  p: { places: Place[]; gates: typeof gates },
) {
  water = w
  ground = g
  roads = r
  places = p.places
  gates = p.gates
}
export async function loadWorld(base: string) {
  const [w, g, r, p] = await Promise.all([
    pixels(base + 'water.png'),
    pixels(base + 'ground.png'),
    fetch(base + 'roads.json').then((r) => r.json()),
    fetch(base + 'places.json').then((r) => r.json()),
  ])
  useWorld(w, g, r, p)
}
const bil = (a: Uint8ClampedArray, ch: number, x: number, z: number) => {
  const u = Math.min(CW - 1.001, Math.max(0, x / CELL - 0.5)),
    v = Math.min(CH - 1.001, Math.max(0, z / CELL - 0.5)),
    i = u | 0,
    j = v | 0,
    f = u - i,
    g = v - j,
    o = (j * CW + i) * 4 + ch,
    d = CW * 4
  return (a[o] * (1 - f) + a[o + 4] * f) * (1 - g) + (a[o + d] * (1 - f) + a[o + d + 4] * f) * g
}
let SEED = 0
export const setSeed = (s: string) => {
  SEED = seedOf(s)
}
/** Metres to the shore at a lake level from 0, the driest, to 1, the fullest. Above 0 is water. */
export function shore(x: number, z: number, level: number) {
  const o = outside(x, z),
    k = level * 2,
    lo = k < 1 ? 2 : 1,
    f = k < 1 ? k : k - 1
  let s = -99
  if (o < 90) {
    const a = (bil(water, lo, x, z) - 128) / 2,
      b = (bil(water, lo - 1, x, z) - 128) / 2
    s = a + (b - a) * f
  }
  if (!o) return s
  const w = farWater(x, z, SEED),
    a = w[k < 1 ? 0 : 1],
    b = w[k < 1 ? 1 : 2],
    q = a + (b - a) * f
  return o < 90 ? s + (q - s) * step(0, 90, o) : q
}
/** Height of the ground above full lake level, before the season lifts it. */
export function height(x: number, z: number) {
  const o = outside(x, z)
  let h = 0
  if (o < 90) h = bil(ground, 0, x, z) / 6
  if (!o) return h
  const q = farHeight(x, z, SEED, -farWater(x, z, SEED)[2])
  return o < 90 ? h + (q - h) * step(0, 90, o) : q
}
/** 1 forest, 2 scrub, 3 open hill and jum, 4 field, 5 town, 6 marsh. */
export function type(x: number, z: number) {
  if (outside(x, z)) return farType(x, z, SEED)
  return Math.round(
    ground[(Math.min(CH - 1, (z / CELL) | 0) * CW + Math.min(CW - 1, (x / CELL) | 0)) * 4 + 1] / 32,
  )
}
/** Metres to the middle of the nearest road, up to 63. The surface is 4 m either side. */
export const road = (x: number, z: number) => (outside(x, z) ? 63 : bil(ground, 2, x, z) / 4)
/** The water surface is always at height 0. When the lake is low the land stands higher instead, so boats never need a new height. */
export const lift = (level: number) => 2.6 * (1 - level)
export const land = (x: number, z: number, level: number) => {
  const s = shore(x, z, level)
  if (s > 0) return -Math.min(6, s * 0.17)
  const e = -s
  return (
    Math.min(0.2, e * 0.12) +
    Math.min(1, e / 9) * lift(level) * 0.8 +
    height(x, z) * step(0, 12, e) +
    step(0, 12, e) * lift(level) * 0.2
  )
}
/** Can the player be here: by boat, by CNG or on foot. Thick forest away from the shore and the road is the only closed ground. */
export const open = (x: number, z: number, level: number) =>
  shore(x, z, level) > 0 || road(x, z) < 7 || type(x, z) > 1 || shore(x, z, level) > -26 || road(x, z) < 26
