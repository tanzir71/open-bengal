// The lighter: load it evenly under the mother ship's grabs, then bring it in over the bars before the tide leaves them too shallow.
// Plain data. The game draws the hold filling and the boat leaning; this keeps the tonnes, the lean and the depth.
import { makeRng } from '../jobs/rng'
import { LIGHTER as K } from '../tuning'
import { tideAt, openAt } from '../jobs/clock'

/** holds[zone]: tonnes in each of six places, fore to aft, port then starboard: 0 fore-port, 1 fore-stb, 2 mid-port, 3 mid-stb, 4 aft-port, 5 aft-stb. */
export function newLighter({ seed, heat = 1, cargo = 'wheat', capacityT, swell }: any) {
  const rng = makeRng('lighter:' + seed),
    cap = capacityT ?? Math.round(rng.range(K.capacityT[0], K.capacityT[1]) / 100) * 100
  const target = Math.round((cap * rng.range(0.82, 0.95)) / 10) * 10,
    grabs = rng.int(K.grabs[0], K.grabs[1])
  return {
    v: 1,
    cargo,
    cap,
    target,
    grabT: target / grabs,
    holds: [0, 0, 0, 0, 0, 0],
    zone: 2,
    t: 0,
    nextGrab: K.grabEveryS,
    swell: swell ?? rng.range(K.swellDeg[0], K.swellDeg[1]) * (0.7 + heat * 0.12),
    seed,
    grabs: 0,
    stats: { spilledT: 0, claims: 0, loadedT: 0 },
    over: false,
  }
}
const sum = (a: any) => a.reduce((p: any, q: any) => p + q, 0)
export const loaded = (l: any) => sum(l.holds)
/** Degrees: + is a lean to starboard, and + trim is down by the stern. */
export const list = (l: any) =>
  (l.holds[1] + l.holds[3] + l.holds[5] - (l.holds[0] + l.holds[2] + l.holds[4])) *
  K.listPerT *
  (1200 / l.cap)
export const trim = (l: any) =>
  (l.holds[4] + l.holds[5] - (l.holds[0] + l.holds[1])) * K.trimPerT * (1200 / l.cap)
/** The swell rolls her: degrees, now. */
export const roll = (l: any) => l.swell * Math.sin(l.t * 0.9) * Math.sin(l.t * 0.23 + 1)
export const draft = (l: any) =>
  +(K.lightDraftM + ((K.fullDraftM - K.lightDraftM) * loaded(l)) / l.cap).toFixed(2)
/** Where the next grab goes. The player points with the stick; the crane driver on the ship follows the hand signal. */
export function aim(l: any, zone: any) {
  l.zone = Math.max(0, Math.min(5, zone))
}
/** Time passes. A grab comes down every few seconds into the zone you point at. Lean too far and some goes over the side. */
export function advance(l: any, dt: number) {
  if (l.over) return l
  l.t += dt
  l.nextGrab -= dt
  if (l.nextGrab <= 0) {
    const rng = makeRng(`${l.seed}:grab:${l.grabs++}`),
      t = Math.min(l.grabT * rng.range(0.85, 1.15), l.target - loaded(l))
    l.holds[l.zone] += t
    l.nextGrab += K.grabEveryS
    const lean = Math.abs(list(l) + roll(l)),
      tr = Math.abs(trim(l))
    if (lean > K.listMaxDeg || tr > K.trimMaxDeg) {
      const lost = t * K.spillShare
      l.holds[l.zone] -= lost
      l.stats.spilledT += lost
      l.stats.claims += 1
    }
    l.stats.loadedT = Math.round(loaded(l))
    if (loaded(l) >= l.target - 0.5) l.over = true
  }
  return l
}
/** 0 to 1: how full, less for spills. */
export const result = (l: any) =>
  Math.max(0, Math.min(1, loaded(l) / l.target - Math.min(0.5, l.stats.claims * 0.06)))
/** The bars on the way in, as the tide strip shows them: open now, and when they open or close next. chart: from channel.json. */
export function bars(min: number, draftM: any, chart: any, phase = 0) {
  const need = draftM + K.clearanceM
  return chart.map((b: any) => {
    const now = b.chartM + tideAt(min, phase),
      open = now >= need
    let change = null
    for (let t = 1; t <= 760; t += 1)
      if (b.chartM + tideAt(min + t, phase) >= need !== open) {
        change = t
        break
      }
    return { en: b.en, depthM: +now.toFixed(1), needM: +need.toFixed(1), open, changeInMin: change }
  })
}
/** Does a boat drawing draftM get over this bar at this minute? If not, how long until it floats off. */
export function crossing(min: number, draftM: any, chartM: any, phase = 0) {
  const need = draftM + K.clearanceM
  if (chartM + tideAt(min, phase) >= need) return { ok: true, waitMin: 0 }
  return { ok: false, waitMin: openAt(min, chartM, need, phase) ?? 9999 }
}
