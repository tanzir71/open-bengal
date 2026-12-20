// The road network as the rules see it: stops and the metres between them. Pure: takes stops.json, returns plain data.
import { BORDER, FERRY, TRUCK_BAN } from './tuning.js'
export function makeNet(stops) {
  const by = Object.fromEntries(stops.map((s) => [s.id, s]))
  const links = Object.fromEntries(stops.map((s) => [s.id, s.links.map(([to, m]) => ({ to, km: m / 100, kind: 'road' }))]))
  links[FERRY.a].push({ to: FERRY.b, km: FERRY.km, kind: 'ferry' }); links[FERRY.b].push({ to: FERRY.a, km: FERRY.km, kind: 'ferry' })
  const cache = new Map()
  /** Shortest way from one stop to all others. { km, prev } by stop id */
  const tree = (from) => {
    if (cache.has(from)) return cache.get(from)
    const D = { [from]: 0 }, prev = {}, open = new Set([from])
    while (open.size) {
      let u = null; for (const k of open) if (u === null || D[k] < D[u]) u = k
      open.delete(u)
      for (const l of links[u]) { const d = D[u] + l.km + (l.kind === 'ferry' ? 40 : 0); if (d < (D[l.to] ?? 1e9)) D[l.to] = d, prev[l.to] = { id: u, l }, open.add(l.to) }
    }
    const t = { D, prev }; cache.set(from, t); return t
  }
  const way = (a, b) => { const { prev } = tree(a), out = []; for (let k = b; k !== a; k = prev[k].id) { if (!prev[k]) return null; out.unshift({ from: prev[k].id, to: k, km: prev[k].l.km, kind: prev[k].l.kind }) } return out }
  const km = (a, b) => (way(a, b) || []).reduce((t, l) => t + l.km, 0)
  const abroad = (id) => by[id].country === 'IN'
  return { stops, by, links, way, km, abroad, crosses: (a, b) => abroad(a) !== abroad(b), banned: (id, hour) => TRUCK_BAN.stops.includes(id) && hour >= TRUCK_BAN.from && hour < TRUCK_BAN.to, BORDER }
}
