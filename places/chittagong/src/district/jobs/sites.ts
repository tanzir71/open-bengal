import type { Site } from './types'
// Job sites from the baked world: places.json, port.json and routes.json in public/ctg-port/world. Pure.
// A site is a place you can be booked at or sent to. Berths and yard blocks belong to their terminal's site.

/** @returns {{id:number, key:string, name:string, bn:string, kind:string, x:number, z:number, links:[number,number][], berths?:object[], blocks?:object[], water?:object}[]} */
export function sitesFrom(places: any[], port: any, routes: any) {
  const byTerm = (t: any) => ({
    berths: port.berths.filter((b: any) => b.term === t),
    blocks: port.blocks.filter((b: any) => b.term === t),
    sheds: port.sheds.filter((s: any) => s.term === t),
  })
  const sites: Site[] = places.map((p: any) => ({
    id: p.id,
    key: p.key,
    name: p.en,
    bn: p.bn,
    kind: p.kind,
    x: p.x,
    z: p.z,
    links: p.links || [],
    board: p.board || [p.x, p.z],
    ...(p.kind === 'berth' ? byTerm(p.key) : {}),
    ghat: p.ghat,
    crossing: p.crossing,
    pontoons: p.pontoons,
    yard: p.yard,
    ships: p.ships,
    water: p.water,
  })) as Site[]
  // water links: the lighter ghat to each anchorage, by the channel. Metres in game
  const K = Object.fromEntries(sites.map((s: any) => [s.key, s]))
  for (const [k, v] of Object.entries<any>(routes.water || {})) {
    const [a, b] = k
      .split('-')
      .map((q: any) => K[q])
      .filter(Boolean)
    if (a && b) {
      ;(a.wlinks ||= []).push([b.id, v.m])
      ;(b.wlinks ||= []).push([a.id, v.m])
    }
  }
  return sites
}
/** Road metres between two sites, or a straight-line guess for places off the road (the walk inside a terminal). */
export function metres(sites: Site[], a: number, b: number) {
  if (a === b) return 0
  const A = sites[a],
    B = sites[b],
    straight = Math.hypot(A.x - B.x, A.z - B.z)
  if (INSIDE.has(A.kind) && INSIDE.has(B.kind)) return Math.round(straight * 1.25) // inside the fence the port's own lanes run along the quay
  const l = A.links.find(([id]: any) => id === b)
  return l ? l[1] : Math.round(straight * 1.3)
}
const INSIDE = new Set(['gate', 'berth', 'rail'])
