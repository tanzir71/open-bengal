// Every place and how far apart they are: the real ones from public/world/places.json, and the endless ones past the four gates. Pure.
import { farSite, farRun as farRunSlow, seedOf, GATES } from '../world/far'
import type { Site, By } from './types'
import type { Id, Place } from '../world'
const ANCHOR: Record<string, [string, number]> = {
  kassalong: ['longadu', 915],
  karnaphuli: ['horina', 475],
  rainkhiang: ['bilaichhari', 680],
  chengi: ['mahalchhari', 740],
} // the last real place before each gate, and the metres from there to the edge
const CAMP = [
  'bargee',
  'rainya_tugun',
  'tuk_tuk',
  'peda_ting_ting',
  'zoom_ghor',
  'kattali',
  'balukhali',
  'dhanpata',
  'jibtali',
  'juraichhari',
  'naniarchar',
  'bhasanya_adam',
  'barkal',
  'bilaichhari',
]
const areaOf = (p: Place & { x: number; z: number }) =>
  p.far
    ? 'far'
    : p.z > 10050
      ? 'kaptai'
      : p.z > 8300 && p.x < 3600
        ? 'link road'
        : p.z > 7300 && p.x < 3900
          ? 'town'
          : p.z > 6000 && p.x > 3900 && p.x < 5300
            ? 'shuvolong'
            : p.x < 2900
              ? 'naniarchar'
              : p.x > 5900
                ? 'barkal'
                : 'kattali'
export function makeAtlas(data: { places: Place[] }, seed: string) {
  const S = seedOf(seed),
    real = (data.places as Site[]).map((p) => ({ ...p, area: areaOf(p), camp: CAMP.includes(p.key) })),
    byKey = Object.fromEntries(real.map((p) => [p.key, p])),
    far = new Map<string, Site>(),
    fix = (s: ReturnType<typeof farSite>) => ({
      ...s,
      key: s.id,
      area: areaOf(s),
      camp: s.kind === 'stay' || s.kind === 'bay' || s.kind === 'village',
    })
  const site = (id: Id) => {
    if (typeof id === 'number') return real[id]
    let s = far.get(id)
    if (!s) {
      const [g, i] = id.split(':')
      far.set(id, (s = fix(farSite(g, +i, S))))
    }
    return s
  }
  const runs = new Map<string, number>(),
    farRun = (g: string, i: number, s: number) => {
      const k = g + i
      let v = runs.get(k)
      if (v == null) runs.set(k, (v = farRunSlow(g, i, s)))
      return v
    } // the walk along a river is slow, so each is measured once
  const band = (L: number) => (L > 0.72 ? 'full' : L > 0.3 ? 'mid' : 'low'),
    W: Record<string, Record<Id, number>> = {}
  for (const p of real)
    for (const lv of ['low', 'mid', 'full'])
      W[`${lv}${p.id}`] = p.water ? Object.fromEntries(p.water[lv]) : {}
  const R = Object.fromEntries(real.map((p) => [p.id, p.roadTo ? Object.fromEntries(p.roadTo) : {}]))
  /** Metres by boat at a lake level, or null if no boat can make it. */
  function byWater(a: Id, b: Id, L: number): number | null {
    const A = site(a),
      B = site(b),
      lv = band(L)
    if (a === b) return 0
    if (!A.far && !B.far) return W[lv + a][b] ?? null
    if (A.far && B.far && A.gate === B.gate)
      return Math.abs(farRun(A.gate, A.step, S) - farRun(B.gate, B.step, S))
    const leg = (s: Site) =>
        s.far
          ? { at: byKey[ANCHOR[s.gate][0]].id, m: ANCHOR[s.gate][1] + farRun(s.gate, s.step, S) }
          : { at: s.id, m: 0 },
      p = leg(A),
      q = leg(B),
      mid = p.at === q.at ? 0 : W[lv + p.at][q.at]
    return mid == null ? null : p.m + q.m + mid
  }
  const byRoad = (a: Id, b: Id): number | null =>
    a === b ? 0 : site(a).far || site(b).far ? null : (R[a][b] ?? null)
  /** Places one can reach from here, nearest first: [{ to, m }]. */
  function reach(from: Id, mode: By, L: number, max: number) {
    const here = site(from),
      out = []
    if (mode === 'road') {
      if (!here.far) for (const [id, m] of here.roadTo || []) if (m <= max) out.push({ to: real[id], m })
      return out
    }
    if (!here.far) {
      for (const [id, m] of (here.water || {})[band(L)] || []) if (m <= max) out.push({ to: real[id], m })
    } else
      for (const p of real) {
        if (!p.moor) continue
        const m = byWater(from, p.id, L)
        if (m != null && m <= max) out.push({ to: p, m })
      }
    for (const g of GATES)
      for (
        let i = 0, start = here.far && here.gate === g.key ? Math.max(0, here.step - 12) : 0;
        i < 24;
        i++
      ) {
        const id = `${g.key}:${start + i}`
        if (id === from) continue
        const m = byWater(from, id, L)
        if (m == null || m > max) {
          if (m == null || start + i > (here.step || 0)) break
          continue
        }
        out.push({ to: site(id), m })
      }
    return out.sort((a, b) => a.m - b.m)
  }
  return { site, real, byKey, byWater, byRoad, reach, band, seed }
}
