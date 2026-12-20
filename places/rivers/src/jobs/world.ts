export type Site = {
  id: number
  key: string
  type: string
  kind: string
  en: string
  bn: string
  country: string
  x: number
  z: number
  fuel?: boolean | string
  food?: boolean
  water?: boolean
  boats?: boolean
  repair?: boolean
  stretch?: string
  across?: string
  borderM?: number
  exposure?: number
  offshoreM?: number
}
export type Atlas = ReturnType<typeof makeWorld>
// Read-only view of data/world/mission_sites.json for the generator.
import { KEEL_CLEARANCE_M, SEASONS } from '../tuning'

/**
 * @typedef {{id:number,key:string,type:'place'|'ghat'|'hideout'|'sea',kind:string,en:string,bn:string,country:'BD'|'IN'|'MM',x:number,z:number,
 *   fuel?:boolean|'cans',food?:boolean,water?:boolean,boats?:boolean,repair?:boolean,stretch?:string,across?:string,borderM?:number,exposure?:number,offshoreM?:number}} Site
 * @typedef {{to:Site,m:number,depthM:number}} Link
 */

/** @param {{stretches:Record<string,string>,sites:Site[],links:number[][][]}} data */
export function makeWorld(data: { sites: Site[]; links: number[][][]; stretches: Record<string, string> }) {
  const { sites, links, stretches } = data
  const isDock = (s: Site) => s.type === 'place' || s.type === 'ghat'
  /** @type {Link[][]} */
  const out = links.map((l) => l.map(([id, m, dm]) => ({ to: sites[id], m, depthM: dm / 10 })))
  const dist = sites.map((_, i) => new Map(links[i].map(([id, m, dm]) => [id, [m, dm / 10]])))
  return {
    sites,
    stretches,
    isDock,
    byKey: Object.fromEntries(sites.map((s: Site) => [s.key, s])),
    linksFrom: (s: Site) => out[s.id],
    /** Sailing distance and depth between two sites, or null. Tries both directions. */
    leg(a: Site, b: Site) {
      const r = dist[a.id].get(b.id) || dist[b.id].get(a.id)
      return r ? { m: r[0], depthM: r[1] } : null
    },
    /** Can a boat drawing this much water use the link in this season? */
    deepEnough: (depthM: number, draughtM: number, season: keyof typeof SEASONS) =>
      depthM + SEASONS[season].level >= draughtM + KEEL_CLEARANCE_M - 1e-9,
  }
}
