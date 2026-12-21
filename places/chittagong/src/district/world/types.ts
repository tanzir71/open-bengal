import type { openWorld } from './world.js'
export type XY = [number, number]
export type Point = { x: number; z: number }
export interface Place extends Point {
  id: number
  key: string
  kind: string
  en: string
  spot: string
  r: number
  road: XY
  board?: XY
  stall?: XY
  ghat?: Point & { out: XY }
  yard?: any
  pontoons?: XY[]
}
export interface Berth {
  id: string
  a: XY
  b: XY
  dir: XY
  out: XY
  len: number
  term: string
  kind: string
}
export interface Block {
  term: string
  kind: string
  reefer?: boolean
  id: string
  a: XY
  dir: XY
  across: XY
  bays: number
  rows: number
  tiers: number
}
export interface Line {
  c: string
  p: XY[]
}
type WorldData = Awaited<ReturnType<typeof openWorld>>
export type World = Omit<WorldData, 'places' | 'roads' | 'port' | 'place'> & {
  places: Place[]
  roads: Line[]
  port: {
    blocks: Block[]
    berths: Berth[]
    lanes: Line[]
    gates: { term: string; p: XY; dir: XY }[]
    terminals: any[]
    sheds: any[]
  }
  place: (key: string) => Place
}
export type Region = Awaited<ReturnType<WorldData['region']>>
export function nearest(w: World, p: Point) {
  let d = Infinity,
    r = w.places[0]
  for (const v of w.places) {
    const a = Math.hypot(p.x - v.x, p.z - v.z) / (v.r || 400)
    if (a < d) {
      d = a
      r = v
    }
  }
  return r
}
export function metres(w: World, a: Point, b: Point) {
  const [x, z] = w.geo.toLonLat(a.x, a.z),
    [u, v] = w.geo.toLonLat(b.x, b.z),
    [mx, mz] = w.man.lens.mPerDeg
  return Math.round(Math.hypot((x - u) * mx, (z - v) * mz))
}
