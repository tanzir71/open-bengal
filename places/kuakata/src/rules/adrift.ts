import type { World } from './world'
import type { Sky } from './sky'
import { DAY, LIMITS } from './tuning'
import { makeRng } from './rng'
// ---------------------------------------------------------------- things adrift. They give diesel, wood, warnings and people, and they are how a stranded boat gets home
export const ADRIFT: Record<string, { w: number; t: string; r: number }> = {
  jerrycan: { w: 4, t: 'A jerrycan, afloat', r: 10 },
  driftwood: { w: 5, t: 'Driftwood, dry on top', r: 10 },
  trawler: { w: 5, t: 'A trawler at anchor. They trade', r: 30 },
  fuelboat: { w: 2, t: 'A diesel seller', r: 20 },
  ghostnet: { w: 4, t: 'A lost net, still fishing', r: 20 },
  dolphins: { w: 3, t: 'Dolphins, working a shoal', r: 60 },
  turtle: { w: 2, t: 'A turtle in a net', r: 14 },
  broken: { w: 2, t: 'A boat with no engine', r: 24 },
  teaboat: { w: 2, t: 'A tea boat', r: 16 },
}
const ACELL = 620,
  AWIN = 360
export function adrift(world: World, sky: Sky, seed: string, x: number, z: number, t: number, range = 700) {
  const win = Math.floor(t / AWIN),
    out = [],
    day = sky.dayOf(t),
    after = [0, 1].some((b) => {
      const w = sky.storm(day - b)
      return w && w.end < t && t - w.end < 1.2 * DAY
    })
  for (let i = Math.floor((x - range) / ACELL); i <= Math.floor((x + range) / ACELL); i++)
    for (let j = Math.floor((z - range) / ACELL); j <= Math.floor((z + range) / ACELL); j++) {
      const r = makeRng(`${seed}:adrift:${i}:${j}:${win}`)
      if (!r.chance(after ? 0.62 : 0.4)) continue
      const X = (i + r.next()) * ACELL,
        Z = (j + r.next()) * ACELL,
        d = Math.hypot(X - x, Z - z),
        coast = world.coast(X, Z)
      if (d > range || world.edge(X, Z) < 14 || coast < 30) continue
      const kind = r.weighted(
        Object.keys(ADRIFT),
        (k) =>
          ADRIFT[k].w *
          (after && ['jerrycan', 'driftwood', 'broken'].includes(k) ? 2.4 : 1) *
          (['trawler', 'fuelboat'].includes(k) && coast < 500 ? 0.3 : 1) *
          (k === 'teaboat' && coast > 900 ? 0 : 1) *
          (sky.light(t) === 'night' && ['dolphins', 'teaboat'].includes(k) ? 0 : 1),
      )
      out.push({
        id: `${i}_${j}_${win}`,
        kind: kind!,
        x: Math.round(X),
        z: Math.round(Z),
        d: Math.round(d),
        l:
          kind === 'jerrycan'
            ? r.int(3, 8)
            : kind === 'fuelboat'
              ? r.int(10, 30)
              : kind === 'trawler'
                ? r.int(0, 15)
                : 0,
        tkPerL: kind === 'fuelboat' ? 160 : 150,
      })
    }
  return out.sort((a, b) => a.d - b.d)
}
/** Stranded with no engine or no diesel: when does someone come? Sooner with a signal they can see, and never later than LIMITS.rescueMaxH. Minutes from t. */
export function rescueIn(
  seed: string,
  t: number,
  { lamp = false, flag = false, vhf = false, offKm = 10 } = {},
) {
  const r = makeRng(`${seed}:rescue:${Math.floor(t / 60)}`),
    hours =
      r.range(5, 15) *
      (lamp ? 0.6 : 1) *
      (flag ? 0.75 : 1) *
      (vhf ? 0.35 : 1) *
      (1 + Math.min(0.6, offKm / 90))
  return Math.round(Math.min(LIMITS.rescueMaxH, Math.max(1, hours)) * 60)
}
