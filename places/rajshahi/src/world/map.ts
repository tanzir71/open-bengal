// From ../sylhet/src/world/map.ts
import { openWorld } from './world.js'
export type Point = { x: number; z: number }
export type Path = { p: number[][]; m: number }
export type Place = Point & {
  key: string
  id: number
  kind: string
  r: number
  en: string
  bn: string
  spot: string
  board: number[]
  road: number[]
  baguns?: (Point & { rot: number; young: boolean })[]
  arots?: (Point & { face: number })[]
  sight?: Point & { en: string }
  station?: Point & { dir: number }
  courier?: number[]
  links: number[][]
}
export type Road = { c: string; p: number[][] }
export type Region = {
  edge: (x: number, z: number) => number
  out: (x: number, z: number) => boolean
  ground: (x: number, z: number) => number
  height: (x: number, z: number) => number
  road: (x: number, z: number) => [number, string]
  near: Place
  level: number
  lines: Road[]
  trail?: Path
}
export type MapData = {
  places: Place[]
  roads: Road[]
  border: number[][][]
  region: (x: number, z: number, r: number, phase?: string) => Promise<Region>
  place: (key: string) => Place
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const point = ([x, z]: number[]) => ({ x, z })
export const loadMap = async () => (await openWorld('./world/')) as unknown as MapData
