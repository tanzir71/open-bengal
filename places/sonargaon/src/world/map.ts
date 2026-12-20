import { sites, road, wet, bounds, isBridge, setBites } from './world.js'
import { standing } from './town.js'
import type { Site, History, Plot, XY } from '../jobs/types'
import { townAt } from '../jobs/timeline'
export const places = () => sites as Site[]
export const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.z - b.z)
export type Thing = XY & { r: number; ry: number; name: string | null; plot?: Plot }
export type State = History & { era: number }
export function bitesAt(run: State) {
  return townAt(places(), run, run.era)
    .filter((p) => p.state === 'river')
    .map((p) => places()[p.id])
}
export class Street {
  things: Thing[] = []
  cx = Infinity
  cz = Infinity
  constructor(public run: State) {
    setBites(bitesAt(run))
  }
  around(x: number, z: number) {
    if (Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)) < 42) return
    this.cx = x
    this.cz = z
    this.things = standing(this.run, this.run.era, x, z, 88).things.filter(
      (t) => t.r && wet(t.x, t.z) < -2,
    ) as Thing[]
  }
  pass(x: number, z: number) {
    const b = bounds()
    return (
      x > b.x0 &&
      z > b.z0 &&
      x < b.x0 + b.w * 2 &&
      z < b.z0 + b.h * 2 &&
      (wet(x, z) < -0.42 || (isBridge(x, z) && road(x, z) > 0)) &&
      !this.things.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < t.r * t.r)
    )
  }
  clear(a: XY, b: XY) {
    const n = Math.ceil(dist(a, b))
    for (let i = 1; i < n; i++)
      if (!this.pass(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
    return true
  }
}
