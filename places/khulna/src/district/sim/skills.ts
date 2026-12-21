// Three small skills the farm and the jobs share: climbing a palm, throwing a cast net, walking ducks home. Plain data, no Three.js.
import { makeRng } from '../jobs/rng'
import { SKILL } from '../tuning'

// ---------------------------------------------------------------- climbing. The trunk sways; grip with the other hand as it leans in.
export function newClimb({
  heightM,
  wind = false,
  wasps = false,
  seed = 'c',
}: {
  heightM: number
  wind?: boolean
  wasps?: boolean
  seed?: string
}) {
  return {
    t: 0,
    y: 0,
    top: heightM,
    hand: 'l',
    sway: SKILL.climb.swayS * (wind ? 0.7 : 1),
    window: SKILL.climb.windowS * (wind ? 0.7 : 1),
    wasps,
    rng: seed,
    at: 'trunk',
    grips: 0,
    slips: 0,
  }
}
/** The lean comes twice a sway, once for each hand. */
export const leanIn = (C: ReturnType<typeof newClimb>, t = C.t) => {
  const u = (t % C.sway) / C.sway
  return Math.min(Math.abs(u - 0.25), Math.abs(u - 0.75)) * C.sway < C.window / 2
}
/** hand: 'l' or 'r' on the frame it is pressed. The right hand on the right beat climbs; anything else slides you back. */
export function stepClimb(C: ReturnType<typeof newClimb>, dt: number, hand: string | null = null) {
  C.t += dt
  const ev = { up: 0, slip: 0, top: false }
  if (C.at !== 'trunk') return ev
  if (hand) {
    if (hand === C.hand && leanIn(C)) {
      C.y = Math.min(C.top, C.y + SKILL.climb.upM)
      C.hand = C.hand === 'l' ? 'r' : 'l'
      C.grips++
      ev.up = SKILL.climb.upM
    } else {
      C.y = Math.max(0, C.y - SKILL.climb.slipM)
      C.slips++
      ev.slip = SKILL.climb.slipM
    }
  }
  if (C.y >= C.top) {
    C.at = 'crown'
    ev.top = true
  }
  return ev
}
/** Bringing a bunch down. lowered by rope takes 3 s and keeps them whole; dropped is quick and may crack them. Soft ground is mud or water. */
export function bringDown(C: ReturnType<typeof newClimb>, lowered: boolean, soft: boolean) {
  const r = makeRng(`${C.rng}:${C.grips}:${C.slips}`)
  return {
    s: lowered ? SKILL.climb.lowerS : SKILL.climb.dropS,
    crack: lowered
      ? 0
      : r.chance(soft ? SKILL.climb.crackSoft : SKILL.climb.crackHard)
        ? r.range(0.3, 0.8)
        : 0,
  }
}

// ---------------------------------------------------------------- the cast net. Hold to swing; let go near the top of the swing.
/** power swings 0 to 1 and back while held. Returns how far it flies and how well it opens. */
export function swing(heldS: number) {
  const u = (heldS * SKILL.cast.swingHz) % 1
  return u < 0.5 ? u * 2 : 2 - u * 2
}
export function cast(heldS: number, netStep = 0) {
  const p = swing(heldS),
    open = Math.max(SKILL.cast.minOpen, 1 - Math.abs(p - SKILL.cast.best) * SKILL.cast.spread)
  const [a, b] = SKILL.cast.reachM
  return { power: p, open, reach: a + (b - a) * p, radius: SKILL.cast.netR[Math.min(2, netStep)] * open }
}
/** The share of the pond's fish under a net of this radius, more where the bubbles were. pondArea in square metres; ripples 0 to 1 where it landed. */
export const netShare = (radius: number, pondArea: number, ripples = 0.3) =>
  Math.min(0.25, ((Math.PI * radius * radius) / pondArea) * (0.6 + ripples * 1.4))

// ---------------------------------------------------------------- the flock. Ducks follow a slow walker within 6 m; run and they scatter.
export function newFlock({ n, at, seed = 'f' }: { n: number; at: number[]; seed?: string }) {
  const r = makeRng(seed + ':flock')
  return {
    t: 0,
    ducks: Array.from({ length: n }, () => ({
      x: at[0] + r.range(-3, 3),
      z: at[1] + r.range(-3, 3),
      called: false,
      lost: false,
      home: false,
      scatter: 0,
    })),
    seed,
  }
}
/** input: { x, z, speed, pen:[x,z], jackal: {x,z}|null }. Ducks within 6 m of you follow in a line; further than 10 m they wander. */
export function stepFlock(
  Fk: ReturnType<typeof newFlock>,
  dt: number,
  input: { x: number; z: number; speed: number; pen: number[]; jackal: { x: number; z: number } | null },
) {
  Fk.t += dt
  const ev = { home: 0, taken: 0 },
    H = SKILL.herd,
    run = input.speed > H.walkMs
  const r = makeRng(`${Fk.seed}:${Fk.t.toFixed(1)}`)
  Fk.ducks.forEach((d, i) => {
    if (d.home || d.lost) return
    const dx = input.x - d.x,
      dz = input.z - d.z,
      me = Math.hypot(dx, dz)
    if (run && me < H.followM) {
      d.scatter = H.scatterS
      d.called = false
    }
    d.scatter = Math.max(0, d.scatter - dt)
    const inPen =
      Math.hypot(input.pen[0] - input.x, input.pen[1] - input.z) < 6 &&
      me < SKILL.herd.loseM &&
      d.scatter <= 0 // at the pen they walk in on their own
    if (inPen) {
      const px = input.pen[0] - d.x,
        pz = input.pen[1] - d.z,
        pd = Math.hypot(px, pz) || 1
      d.x += (px / pd) * Math.min(1.2, pd) * dt
      d.z += (pz / pd) * Math.min(1.2, pd) * dt
    } else if (d.scatter > 0) {
      d.x -= (dx / (me || 1)) * 1.6 * dt
      d.z -= (dz / (me || 1)) * 1.6 * dt
    } else if (d.called || me < H.loseM) {
      const gap = 1.2 + (i % 8) * 0.5
      if (me < H.followM) d.called = false
      if (me > gap) {
        d.x += (dx / me) * Math.min(1.5, me - gap) * dt
        d.z += (dz / me) * Math.min(1.5, me - gap) * dt
      }
    } else {
      d.x += r.range(-0.4, 0.4) * dt
      d.z += r.range(-0.4, 0.4) * dt
    }
    if (input.jackal && Math.hypot(input.jackal.x - d.x, input.jackal.z - d.z) < 1.5 && me > H.followM) {
      d.lost = true
      ev.taken++
    }
    if (Math.hypot(input.pen[0] - d.x, input.pen[1] - d.z) < 2.5) {
      d.home = true
      ev.home++
    }
  })
  return ev
}
export const flockHome = (Fk: ReturnType<typeof newFlock>) => Fk.ducks.filter((d) => d.home).length
