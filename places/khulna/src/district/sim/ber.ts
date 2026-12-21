type Fish = { k: string; n: number; kg: number; u: number; v: number; state: string }
type Sort = { t: number; big: Fish[]; small: Fish[]; back: number; died: number }
type Options = {
  seed: string
  pond: { at: number[]; rot: number; w: number; d: number }
  sweepS: number
  kg: number
  crew?: number
  twists?: string[]
}
export type Sweep = ReturnType<typeof newSweep>
// Big job: pull a seine net (ber jal) the length of a big pond with a crew, then sort the catch. Plain data, no Three.js.
// You hold one end on your bank; the crew hold the other. Too fast, or one end far ahead of the other, and the lead line lifts off the
// bottom and fish go under. Rui leap the float line unless the crew lift it when you call. Then the sort: keep the big, put the small back alive.
import { makeRng } from '../jobs/rng'
import { BER } from '../tuning'

/** pond: { at:[x,z], w, d, rot } from places.json. The net runs across the short side and sweeps along the long one. */
export function newSweep({ seed, pond, sweepS, kg, crew = 0, twists = [] }: Options) {
  const rng = makeRng(seed + ':ber'),
    groups: Fish[] = [],
    kinds: [string, number, number][] = [
      ['rui', 0.45, 1.1],
      ['tilapia', 0.25, 0.3],
      ['koi', 0.15, 0.12],
      ['shing', 0.15, 0.09],
    ]
  let mass = 0
  for (let i = 0; mass < kg * 1.35; i++) {
    const [k, share, w] = kinds[i % 4],
      small = rng.chance(0.3),
      each = small ? w * 0.15 : w * rng.range(0.7, 1.3),
      n = Math.max(1, Math.round(rng.range(4, 12) * share * 2))
    groups.push({
      k,
      n,
      kg: +each.toFixed(3),
      u: rng.range(-pond.w / 2 + 3, pond.w / 2 - 1),
      v: rng.range(-pond.d / 2 + 1, pond.d / 2 - 1),
      state: 'free',
    })
    mass += n * each
  }
  return {
    t: 0,
    sweepS,
    pond,
    crew,
    twists,
    net: { L: pond.d + 6, up: -pond.w / 2 + 1, uc: -pond.w / 2 + 1, lifted: 0, lift: 0 },
    groups,
    escapedKg: 0,
    jumpedKg: 0,
    done: false,
    sort: null as Sort | null,
    over: false,
  }
}
/** Your position in the pond's own frame: u along its length, v across. */
export function toPond(S: Sweep, x: number, z: number) {
  const a = ((S.pond.rot || 0) * Math.PI) / 180,
    dx = x - S.pond.at[0],
    dz = z - S.pond.at[1]
  return { u: dx * Math.cos(a) + dz * Math.sin(a), v: -dx * Math.sin(a) + dz * Math.cos(a) }
}
/** input: { u (your end, along the pond), call (true while you call the crew to match you and lift the float line) } */
export function stepSweep(S: Sweep, dt: number, input: { u: number; call: boolean }) {
  const ev = { escaped: 0, jumped: 0, lifted: false, trapped: false }
  if (S.over || S.done) return ev
  S.t += dt
  const N = S.net,
    end = S.pond.w / 2 - 1.5
  const pace = Math.max(0, Math.min(end, input.u) - N.up) / dt
  N.up = Math.min(end, Math.max(N.up, input.u))
  const crewMs = S.crew > 0 ? (input.call ? 1.25 : 0.55) : 0.35
  N.uc = Math.min(end, N.uc + Math.min(crewMs * dt, Math.max(0, N.up - N.uc + 0.3)))
  if (input.call && S.crew > 0) N.lift = BER.liftS
  N.lift = Math.max(0, N.lift - dt)
  const skew = Math.abs(N.up - N.uc),
    mud = S.twists.includes('deep') ? 0.5 : 1,
    lifted =
      pace > BER.paceMs ||
      skew > N.L - S.pond.d - BER.slackM[0] ||
      (S.twists.includes('hyacinth') && N.lift <= 0 && Math.sin(S.t * 0.9) > 0.92)
  N.lifted = lifted ? N.lifted + dt : 0
  if (lifted) ev.lifted = true
  const rng = makeRng(`ber:${S.t.toFixed(2)}`),
    netU = (v: number) => N.uc + (N.up - N.uc) * (0.5 - v / S.pond.d)
  for (const g of S.groups) {
    if (g.state !== 'free') continue
    const nu = netU(g.v),
      ahead = g.u - nu
    if (ahead < 0) {
      g.state = 'gone'
      S.escapedKg += g.n * g.kg
      ev.escaped += g.n
      continue
    } // behind the net already: free for the season
    if (ahead < 2.5) {
      if (lifted && rng.chance((0.6 * dt * 4) / mud)) {
        const n = Math.ceil(g.n * 0.5)
        g.n -= n
        S.escapedKg += n * g.kg
        ev.escaped += n
      }
      if (
        g.k === 'rui' &&
        ahead < 2.2 &&
        N.lift <= 0 &&
        rng.chance(BER.jumpPerS * (S.twists.includes('jumpers') ? 3 : 1) * Math.min(4, g.n) * dt * 4)
      ) {
        g.n -= 1
        S.jumpedKg += g.kg
        ev.jumped++
      } // pressed against the net, big rui leap the float line
      g.u = Math.min(S.pond.w / 2, g.u + Math.max(0, 2.5 - ahead) * dt) // herded forward by the net
      if (g.n <= 0) g.state = 'gone'
    }
  }
  if (N.up >= end && N.uc >= end - 0.5) {
    S.done = true
    ev.trapped = true
    const caught = S.groups.filter((g) => g.state === 'free' && g.n > 0)
    S.sort = {
      t: 0,
      big: caught.filter((g) => g.kg >= BER.keepKg || (g.k !== 'rui' && g.kg >= BER.keepKg * 0.2)),
      small: caught.filter((g) => !(g.kg >= BER.keepKg || (g.k !== 'rui' && g.kg >= BER.keepKg * 0.2))),
      back: 0,
      died: 0,
    }
  }
  if (S.t >= S.sweepS * 1.6) S.over = true // the owner calls it off
  return ev
}
/** The sort. Each press puts one bunch of small fish back. What is left when the time runs out dies in the basket. */
export function stepSort(S: Sweep, dt: number, putBack = false) {
  const T = S.sort
  if (!T || S.over) return
  T.t += dt
  if (putBack && T.small.length) {
    const g = T.small.shift()!
    T.back += g.n
  }
  if (T.t >= BER.sortS) {
    T.died += T.small.reduce((a, g) => a + g.n, 0)
    T.small = []
    S.over = true
  }
}
export function sweepResult(S: Sweep, targetKg: number) {
  const T = S.sort || { big: [], back: 0, died: 0 },
    kept = T.big.reduce((a, g) => a + g.n * g.kg, 0),
    small = T.back + T.died
  return {
    keptKg: +kept.toFixed(1),
    escapedKg: +S.escapedKg.toFixed(1),
    jumpedKg: +S.jumpedKg.toFixed(1),
    back: T.back,
    died: T.died,
    backShare: small ? T.back / small : 1,
    result: Math.min(1, kept / targetKg),
    won: kept >= targetKg * 0.7,
  }
}
