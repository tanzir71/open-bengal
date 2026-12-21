interface Fly {
  x: number
  z: number
  y: number
  hx: number
  hz: number
  r: number
  period: number
  phase: number
  dark: number
  caught: boolean
  c: number
}
export type Night = ReturnType<typeof newNight> & { redShade?: boolean; slow?: boolean }
type Options = {
  seed: string
  corners: { at: number[]; r: number; kind: string }[]
  beds: { at: number[] }[]
  density: number | number[]
  capacity?: number
  twists?: string[]
  pattern?: string
  card?: number[] | null
  target?: number
  sessionS?: number
}
// The night walk. Fireflies flash in the dark corners of a field; you catch them in a glass jar and carry them to the beds,
// where they breed and their young eat the snails. Plain data, no Three.js. The question: one more corner, or to the beds before they tire?
// Seconds here are real seconds. You can only take a firefly that is lit, or just was. Walk fast near them and they go dark. A lamp hides them.
import { makeRng } from '../jobs/rng'
import { NIGHT, PATTERNS } from '../tuning'

/**
 * corners: [{at:[x,z], r, kind}] from places.json (field.fireflies, or home.fireflies).
 * beds: [{at:[x,z]}] where they should go. density: fireflies per corner tonight (farm.adults, or the job's numbers).
 * opts: capacity (jar), twists (moon, bulb, wind, rain), pattern (the place's flash), card: the place's album spot or null.
 */
export function newNight({
  seed,
  corners,
  beds,
  density,
  capacity = NIGHT.jar,
  twists = [],
  pattern = 'double',
  card = null,
  target = 0,
  sessionS = NIGHT.sessionS,
}: Options) {
  const rng = makeRng(seed + ':night'),
    flies: Fly[] = []
  corners.forEach((c, ci) => {
    const n = Array.isArray(density) ? density[ci] : density
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2),
        d = Math.sqrt(rng.next()) * c.r
      flies.push({
        x: c.at[0] + Math.cos(a) * d,
        z: c.at[1] + Math.sin(a) * d,
        y: rng.range(0.3, c.kind === 'tree' ? 5 : c.kind === 'bamboo' ? 3.2 : 1.6),
        hx: c.at[0],
        hz: c.at[1],
        r: c.r,
        period: rng.range(2, 4) * (pattern === 'slow' ? 1.6 : 1),
        phase: rng.range(0, 4),
        dark: 0,
        caught: false,
        c: ci,
      })
    }
  })
  if (pattern === 'tree' || pattern === 'wave') {
    const p0 = rng.range(0, 2)
    flies.forEach((f, i) => {
      f.period = 2.4
      f.phase = pattern === 'tree' ? p0 : p0 + (f.x - corners[0].at[0]) * 0.05
    })
  } // flash together, or in a rolling line
  return {
    t: 0,
    sessionS,
    flies,
    beds: beds.map((b) => ({ x: b.at[0], z: b.at[1], got: 0 })),
    pattern,
    twists,
    jar: { n: 0, since: [] as number[], cap: capacity },
    released: 0,
    fresh: 0,
    tired: 0,
    slipped: 0,
    spilled: 0,
    target,
    card: card ? { x: card[0], z: card[1], still: 0, seen: 0, got: false } : null,
    over: false,
  }
}
/** Is this firefly lit at time t? Patterns are lists of [start, length] inside one period. */
export function lit(S: Night, f: Fly, t = S.t) {
  if (f.caught || f.dark > 0) return false
  if (S.twists.includes('rain') && t < S.sessionS * 0.3) return false
  const p = PATTERNS[S.pattern as keyof typeof PATTERNS] || PATTERNS.single,
    u = (t * (S.slow ? 0.5 : 1) + f.phase) % f.period
  return p.some(([a, l]) => u >= a && u < a + l)
}
const glowAgo = (S: Night, f: Fly) => {
  for (let k = 0; k <= NIGHT.afterglowS + 0.01; k += 0.05) if (lit(S, f, S.t - k)) return k
  return 99
}
/** How far the jar lights the ground around you, in metres. */
export const jarLight = (S: Night) => (S.jar.n ? 1.5 + Math.sqrt(S.jar.n) * 0.45 : 0)

/** input: { x, z, speed (m/s), lamp (bool), sweep (true on the frame it is pressed), release (bool), still (bool) }. Returns what happened, for sound and the small numbers. */
export function stepNight(
  S: Night,
  dt: number,
  input: {
    x: number
    z: number
    speed: number
    lamp: boolean
    sweep: boolean
    release: boolean
    still: boolean
  },
) {
  const ev = { near: 0, caught: 0, released: 0, spooked: 0, slipped: 0, flashes: 0, card: false }
  if (S.over) return ev
  S.t += dt
  const wind = S.twists.includes('wind') ? 0.6 : 0.2,
    moon = S.twists.includes('moon'),
    lampM = input.lamp ? NIGHT.lampM * (S.redShade ? 0.5 : 1) : 0
  for (const f of S.flies) {
    if (f.caught) continue
    f.dark = Math.max(0, f.dark - dt)
    const a = Math.sin(S.t * 0.7 + f.phase * 3) * wind,
      b = Math.cos(S.t * 0.5 + f.phase * 2) * wind
    f.x += a * dt
    f.z += b * dt
    const dx = f.x - f.hx,
      dz = f.z - f.hz,
      d = Math.hypot(dx, dz)
    if (d > f.r) {
      f.x = f.hx + (dx / d) * f.r
      f.z = f.hz + (dz / d) * f.r
    }
    const me = Math.hypot(f.x - input.x, f.z - input.z)
    if (me < NIGHT.spookM && input.speed > NIGHT.calmMs && f.dark <= 0) {
      f.dark = NIGHT.darkS
      ev.spooked++
    }
    if (lampM && me < lampM) f.dark = Math.max(f.dark, 0.5)
    if (S.twists.includes('bulb') && f.c === 0) f.dark = Math.max(f.dark, 0.5) // a neighbour's light kills the first corner tonight
    if (lit(S, f) && !(moon && Math.floor(S.t * 3 + f.phase) % 3 === 0)) {
      ev.flashes++
      if (S.card && Math.hypot(f.x - S.card.x, f.z - S.card.z) < NIGHT.cardM) ev.near = (ev.near || 0) + 1
    }
  }
  if (input.sweep && S.jar.n < S.jar.cap) {
    const rng = makeRng(`sweep:${S.t.toFixed(2)}:${input.x.toFixed(1)}`)
    let took = 0
    for (const f of S.flies) {
      if (took >= NIGHT.perSweep || S.jar.n >= S.jar.cap) break
      if (f.caught || Math.hypot(f.x - input.x, f.z - input.z) > NIGHT.reachM) continue
      const ago = glowAgo(S, f)
      const p = ago === 0 ? NIGHT.litCatch : ago < 99 ? NIGHT.afterCatch : 0
      if (p && rng.chance(p)) {
        f.caught = true
        S.jar.n++
        S.jar.since.push(S.t)
        took++
      }
    }
    ev.caught = took
  }
  // kept too long, they tire; kept longer, they slip out of the lid by themselves
  while (S.jar.n && S.t - S.jar.since[0] > NIGHT.slipS) {
    S.jar.since.shift()
    S.slipped++
    ev.slipped++
    S.jar.n--
  }
  if (input.release && S.jar.n) {
    const bed = S.beds.reduce<Night['beds'][number] | null>(
      (q, b) =>
        !q || Math.hypot(b.x - input.x, b.z - input.z) < Math.hypot(q.x - input.x, q.z - input.z) ? b : q,
      null,
    )
    if (bed && Math.hypot(bed.x - input.x, bed.z - input.z) <= NIGHT.releaseM) {
      const fresh = S.jar.since.filter((t0) => S.t - t0 <= NIGHT.tiredS).length
      bed.got += S.jar.n
      S.released += S.jar.n
      S.fresh += fresh
      S.tired += S.jar.n - fresh
      ev.released = S.jar.n
      S.jar = { ...S.jar, n: 0, since: [] }
    }
  }
  if (S.card && !S.card.got) {
    const near = Math.hypot(S.card.x - input.x, S.card.z - input.z) < NIGHT.cardM
    if (near && input.still && !input.lamp) {
      S.card.still += dt
      S.card.seen += (ev.near || 0) * dt
    } else {
      S.card.still = 0
      S.card.seen = 0
    }
    if (S.card.still >= NIGHT.cardStillS && S.card.seen >= NIGHT.cardFlashes / 4) {
      S.card.got = true
      ev.card = true
    }
  }
  if (S.t >= S.sessionS) S.over = true
  return ev
}
/** You fell in a ditch or the pond in the dark. The lid comes off. */
export function spill(S: Night) {
  S.spilled += S.jar.n
  S.jar = { ...S.jar, n: 0, since: [] }
}
/** The night's result. Fresh fireflies count full, tired ones half. */
export function nightResult(S: Night) {
  const worth = S.fresh + S.tired * 0.5
  return {
    released: S.released,
    fresh: S.fresh,
    tired: S.tired,
    slipped: S.slipped,
    spilled: S.spilled,
    worth,
    result: S.target ? Math.min(1, worth / S.target) : 1,
    card: !!S.card?.got,
    beds: S.beds.map((b) => b.got),
  }
}
