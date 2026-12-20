import type { Site, Plot } from './types'
import type { Run, Job } from './run'
type RNG = ReturnType<typeof makeRng>
type Base = { sites: Site[]; run: Run; here: Site; bases: Site[]; loom: Site; era: number }
type Builder = Base & { rng: RNG; loose: boolean; town: Plot[] }
type Draft = Partial<Job> &
  Pick<Job, 'stages' | 'metres' | 'p'> & {
    timed?: boolean
    bonus?: number
    extraS?: number
    days?: number[] | null
  }
// Endless jobs. Pure: the same inputs always give the same three offers. No Three.js, no DOM, no Math.random, no Date.
// Seed + job number + stop + place + slot decides everything, so a resumed run, or a friend typing the same seed, meets the same jobs.
import { makeRng } from './rng.js'
import { townAt, papersMissing } from './timeline.js'
import { CAUSES, ERAS, GOODS, HEAT, HOME, LIMITS, PACE, PAY, SCORE } from '../tuning.js'

/** A place a landmark has existed since, as an index into ERAS. The bridge is 18th century, the mosque 1519, the mansion 1901. */
export const SINCE: Record<string, number> = {
  loom: 0,
  bridge: 2,
  mosque: 1,
  sardar: 2,
  haat: 0,
  crossing: 2,
  ferry: 0,
  kachari: 0,
  school: 3,
}
export const SEASONS = ['cool', 'hot', 'wet']
export const seasonOf = (run: Run, era: number) => SEASONS[(run.clocks[era] + era) % 3]

/** w: weight. cost: heat it uses up. only / not: job types. seasons, eras: where it fits. */
export const TWISTS: Record<
  string,
  {
    w: number
    cost: number
    line: string
    only?: string[]
    not?: string[]
    seasons?: string[]
    eras?: number[]
  }
> = {
  night: { w: 3, cost: 0.35, line: 'After dark' },
  fog: { w: 3, cost: 0.4, seasons: ['cool'], line: 'Winter fog' },
  rain: { w: 3, cost: 0.45, seasons: ['wet'], line: 'Rain, soft roads' },
  heat: { w: 2, cost: 0.3, seasons: ['hot'], line: 'Hungry heat' },
  fragile: { w: 4, cost: 0.4, only: ['carry', 'rounds', 'order'], line: 'Fragile, no knocks' },
  heavy: { w: 3, cost: 0.35, only: ['carry', 'rounds', 'build'], line: 'Heavy load' },
  fair: { w: 3, cost: 0.3, not: ['reclaim'], line: 'Market day crowds' },
  traffic: { w: 3, cost: 0.4, eras: [3, 4], line: 'Highway traffic' },
  watched: { w: 4, cost: 0.6, only: ['reclaim', 'build'], line: 'The menders know' },
  rival: { w: 3, cost: 0.5, only: ['reclaim'], line: 'A second bidder' },
}
const CLASH = [
  ['fog', 'rain'],
  ['fog', 'night'],
  ['heat', 'night'],
  ['heat', 'rain'],
]

/** from: first job number it may appear at. big: what the bold slot is kept for. eras: stops that can offer it. */
export const TYPES: Record<
  string,
  { w: number; from: number; big?: boolean; eras?: number[]; build: (b: Builder) => Draft | null }
> = {
  carry: { w: 5, from: 0, build: carry },
  rounds: { w: 3, from: 1, build: rounds },
  guide: { w: 3, from: 2, build: guide },
  paper: { w: 3, from: 2, eras: [0, 1, 2, 3, 4], build: paper },
  order: { w: 4, from: 1, build: order },
  build: { w: 3, from: 3, eras: [0, 1, 2, 3], build: raise },
  reclaim: { w: 6, from: 1, big: true, build: reclaim },
}
export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)

/** Places with people at this stop, in reach of the thread. */
export function basesAt(sites: Site[], run: Run, era: number, town = townAt(sites, run, era)) {
  const far = Object.fromEntries(sites.find((s) => s.kind === 'loom')!.links),
    near = (s: Site) => (far[s.id] ?? 0) <= run.spoolM * 0.92
  return sites.filter(
    (s) =>
      s.kind !== 'mosque' &&
      near(s) &&
      (s.kind === 'plot' ? town[s.id].level > 0 && town[s.id].state !== 'river' : SINCE[s.kind] <= era),
  )
}
/** Three offers for where the player stands. Always three, always possible. */
export function makeOffers(sites: Site[], run: Run): Job[] {
  const era = run.era,
    base = `${run.seed}:${run.jobIndex}:${era}:${run.siteId}:${run.reroll || 0}`,
    heat = heatAt(run.jobIndex),
    out = [],
    used = new Set(),
    town = townAt(sites, run, era),
    bases = basesAt(sites, run, era, town)
  const loom = sites.find((s) => s.kind === 'loom')!,
    here = bases.find((s) => s.id === run.siteId) || loom
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14
      const type = rng.weighted(Object.keys(TYPES), (k) => {
        const T = TYPES[k]
        if (run.jobIndex < T.from || used.has(k) || (T.eras && !T.eras.includes(era))) return 0
        if (slot === 0 && (T.big || k === 'order')) return 0
        if (slot === 2 && !T.big && t < 24 && run.jobIndex > 0) return 0
        return T.w * (run.recent.types.includes(k) && !loose ? 0.3 : 1)
      })
      const draft = type && TYPES[type].build({ sites, run, rng, loose, here, era, town, bases, loom })
      if (draft) job = finish(run, rng, type, draft, heat * HEAT.offers[slot], slot, base)
    }
    job ||= fallback({ sites, run, here, bases, loom, era }, base, slot, heat * HEAT.offers[slot])
    used.add(job.type)
    out.push(job)
  }
  return out
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if this place cannot host one.
const at = (s: Site, kind: string, p = {}, radiusM = 6) => ({
  kind,
  site: s.id,
  x: s.x,
  z: s.z,
  radiusM,
  p: { at: s.name, ...p },
})
const dist = (a: Site, b: Site) =>
  a.id === b.id ? 0 : (a.links.find(([id]) => id === b.id)?.[1] ?? Infinity)
const pickFrom = (b: Builder, from: Site, lo: number, hi: number, test: (s: Site) => boolean = () => true) =>
  b.rng.weighted(
    b.bases.filter(
      (s) =>
        s.id !== from.id &&
        dist(from, s) >= lo &&
        dist(from, s) <= hi &&
        (b.loose || !b.run.recent.sites.includes(s.id)) &&
        test(s),
    ),
    (s) => 1 / Math.sqrt(dist(from, s) + 80),
  )
const REACH = PACE.mps * PACE.average * LIMITS.maxJobS * 0.8
/** What people move, by stop. */
export const LOADS = [
  ['rice', 'clay pots', 'cotton', 'cowrie sacks', 'ship rope'],
  ['rice', 'betel leaf', 'yarn', 'brassware', 'boat nails'],
  ['cloth bales', 'indigo', 'jute', 'lamp oil', 'ledgers'],
  ['jute', 'cement', 'radios', 'school benches', 'fertiliser'],
  ['parcels', 'jamdani boxes', 'gas cylinders', 'sweets', 'tiles'],
  ['seedlings', 'water cells', 'loom parts', 'meal crates', 'glass tiles'],
]

function carry(b: Builder) {
  const to = pickFrom(b, b.here, LIMITS.minLegM * 2, REACH)
  if (!to) return null
  return {
    stages: [at(b.here, 'load'), at(to, 'deliver')],
    metres: dist(b.here, to),
    timed: b.rng.chance(0.35),
    p: { load: b.rng.pick(LOADS[b.era]), to: to.name },
  }
}
function rounds(b: Builder) {
  const st = [at(b.here, 'load')],
    seen = new Set([b.here.id])
  let cur = b.here,
    metres = 0
  for (let i = 0, n = b.rng.int(2, 3); i < n; i++) {
    const to = pickFrom({ ...b, loose: true }, cur, LIMITS.minLegM, REACH / 2, (s) => !seen.has(s.id))
    if (!to || metres + dist(cur, to) > REACH) break
    metres += dist(cur, to)
    st.push(at(to, 'deliver', { part: i + 1 }))
    seen.add(to.id)
    cur = to
  }
  return st.length < 3
    ? null
    : { stages: st, metres, p: { load: b.rng.pick(LOADS[b.era]), stops: st.length - 1 } }
}
/** People ride on the cart: slower, and they talk. */
function guide(b: Builder) {
  const a = pickFrom(b, b.here, LIMITS.minLegM, REACH / 3),
    c = a && pickFrom({ ...b, loose: true }, a, LIMITS.minLegM, REACH / 3, (s) => s.id !== b.here.id)
  if (!c || !a) return null
  const n = b.rng.int(1, 2)
  return {
    stages: [at(b.here, 'board', { n, who: 'visitors' }), at(a, 'reach', { waitS: 6 }), at(c, 'deliver')],
    metres: (dist(b.here, a) + dist(a, c)) * 1.35,
    people: n,
    p: { via: a.name, to: c.name, n },
  }
}
/** To the land office before the book closes. If one of your own deeds is short of a paper, this job adds it. */
function paper(b: Builder) {
  const office = b.bases.find((s) => s.kind === 'kachari')
  if (!office || office.id === b.here.id) return null
  const m = dist(b.here, office)
  if (m > REACH) return null
  const own = b.run.deeds.findIndex(
    (d) => d.era <= b.era && papersMissing(d) > 0 && b.town[d.plot].state === 'mine',
  )
  return {
    stages: [at(b.here, 'load'), at(office, 'deliver')],
    metres: m,
    timed: true,
    p: {
      load: 'papers',
      own: own >= 0 ? own : null,
      plot: own >= 0 ? b.sites[b.run.deeds[own].plot].name : '',
      to: office.name,
    },
  }
}
/** Somebody here wants a thing from another year. Two throws of the loom. */
function order(b: Builder) {
  const l = Object.entries(GOODS).flatMap(([k, g]) =>
      b.run.open.filter((e) => e !== b.era && g.buy[e] > 0 && g.fresh[b.era] > 0).map((e) => ({ k, e, g })),
    ),
    q = b.rng.weighted(l, (x) => 1 / (1 + x.g.stir))
  if (!q) return null
  const n = b.rng.int(1, 2)
  return {
    stages: [
      at(b.loom, 'jump', { era: q.e }),
      at(b.loom, 'buy', { good: q.k, n }),
      at(b.loom, 'jump', { era: b.era }),
      at(b.here, 'deliver', { good: q.k, n }),
    ],
    metres: 300 + dist(b.loom, b.here),
    bonus: q.g.fresh[b.era] * n * 1.5,
    throws: 2,
    p: { good: q.k, n, from: ERAS[q.e].year, to: b.here.name },
  }
}
/** The town asks for something to be built. It costs you nothing and stays in the timeline. */
function raise(b: Builder) {
  const spot = b.rng.weighted(
    b.sites.filter(
      (s) =>
        s.kind === 'plot' &&
        dist(b.here, s) <= REACH * 0.7 &&
        dist(b.loom, s) <= b.run.spoolM * 0.92 &&
        !b.run.causes.some((c) => c.plot === s.id) &&
        b.town[s.id].state !== 'river',
    ),
    (s) => (b.run.recent.areas.includes(s.area) ? 0.2 : 1),
  )
  if (!spot || spot.id === b.here.id) return null
  const kind = b.rng.weighted(Object.keys(CAUSES), (k) =>
    CAUSES[k].water && spot.water > CAUSES[k].water ? 0 : k === 'bandh' && !spot.bank ? 0 : 1,
  )!
  return {
    stages: [at(b.here, 'load'), at(spot, 'hold', { waitS: 20, raise: kind })],
    metres: dist(b.here, spot),
    area: spot.area,
    cause: { plot: spot.id, kind, era: b.era },
    p: { what: CAUSES[kind].name.toLowerCase(), to: spot.name },
  }
}
/** The big one: a page of the family ledger. Go to the year a plot was lost, bring witnesses, stand until the gavel, get home. */
function reclaim(b: Builder) {
  const eras = b.run.open.filter((e) => e < HOME)
  const era = b.rng.weighted(eras, (e) => (b.run.recent.eras.includes(e) ? 0.35 : 1))
  if (era === null) return null
  const town = era === b.era ? b.town : townAt(b.sites, b.run, era),
    bases = basesAt(b.sites, b.run, era, town)
  const plot = b.rng.weighted(
    b.sites.filter(
      (s) =>
        s.kind === 'plot' &&
        town[s.id].state === 'wild' &&
        dist(b.loom, s) <= b.run.spoolM * 0.85 &&
        !b.run.deeds.some((d) => d.plot === s.id),
    ),
    (s) => (b.run.recent.areas.includes(s.area) ? (b.loose ? 0.15 : 0) : 1),
  )
  if (!plot) return null
  const meet = b.rng.weighted(
    bases.filter((s) => s.id !== plot.id && dist(plot, s) <= 420 && dist(b.loom, s) <= b.run.spoolM * 0.92),
    (s) => 1 / (60 + dist(plot, s)),
  )
  if (!meet) return null
  const n = b.rng.int(2, 4),
    st = []
  if (era !== b.era) st.push(at(b.loom, 'jump', { era }))
  // Too far for one day: walk out, spend the night where the witnesses live, and do the rest in the morning. Costs one more throw.
  const out = dist(era === b.era ? b.here : b.loom, meet),
    back = dist(meet, plot) + dist(plot, b.loom),
    far = daySeconds(out + back, 4, LIMITS.gavelS) > LIMITS.maxJobS
  if (far) st.push(at(meet, 'sleep'))
  st.push(
    at(meet, 'board', { n, who: 'witnesses' }),
    at(plot, 'hold', { waitS: LIMITS.gavelS, gavel: true }),
    at(b.loom, 'escape', {}, 5),
  )
  return {
    stages: st,
    metres: out + back,
    extraS: LIMITS.gavelS,
    days: far ? [daySeconds(out, 2), daySeconds(back, 3, LIMITS.gavelS)] : null,
    throws: (era === b.era ? 0 : 1) + (far ? 1 : 0),
    people: n,
    area: plot.area,
    era,
    deed: { plot: plot.id, era },
    p: { plot: plot.name, year: ERAS[era].year, meet: meet.name, n, far },
  }
}

// ---------------------------------------------------------------- twists, time, pay
const daySeconds = (metres: number, stages: number, extraS = 0) =>
  Math.round(metres / (PACE.mps * PACE.average) + stages * PACE.dwellS + extraS)
function finish(run: Run, rng: RNG, type: string, d: Draft, heat: number, slot: number, base: string) {
  const where = d.era ?? run.era,
    season = seasonOf(run, where),
    twists: string[] = []
  let room = heat - 1 + (TYPES[type].big ? 0.5 : 0)
  for (let i = 0; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return twists.includes(q) ||
        T.cost > room ||
        (T.only && !T.only.includes(type)) ||
        (T.not && T.not.includes(type)) ||
        (T.seasons && !T.seasons.includes(season)) ||
        (T.eras && !T.eras.includes(where)) ||
        CLASH.some((c) => c.includes(q) && twists.some((m) => c.includes(m)))
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  if (!Number.isFinite(d.metres)) return null
  const expectedS = daySeconds(d.metres, d.stages.length, d.extraS),
    dayS = d.days || [expectedS]
  if (dayS.some((s) => s > LIMITS.maxJobS)) return null
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.15 * heat),
    E = ERAS[run.era],
    pay =
      E.day *
        (PAY.floor + (d.metres / 1000) * PAY.perKm) *
        (1 + PAY.heatBonus * (heat - 1)) *
        (TYPES[type].big ? 0.5 : 1) +
      (d.bonus || 0),
    q = 10 ** Math.max(0, Math.floor(Math.log10(pay)) - 1)
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    era: run.era,
    where,
    season,
    stages: d.stages,
    metres: Math.round(d.metres),
    people: d.people || 0,
    area: d.area,
    deed: d.deed || null,
    cause: d.cause || null,
    throws: d.throws || (where !== run.era ? 1 : 0),
    twists,
    heat: +heat.toFixed(2),
    expectedS,
    dayS,
    timeLimitS: d.timed ? Math.ceil(expectedS * slack) : null,
    pay: Math.max(1, Math.round(pay / q) * q),
    score: Math.round((expectedS / 60) * SCORE.perMinute * (1 + SCORE.heatBonus * heat)),
    p: d.p,
  }
}
/** So no place is ever empty: the nearest place with people, whatever was seen lately. */
function fallback(b: Base, base: string, slot: number, heat: number) {
  const l = b.bases.filter((s) => s.id !== b.here.id).sort((p, q) => dist(b.here, p) - dist(b.here, q)),
    to = l[slot % Math.max(1, l.length)] || b.loom,
    rng = makeRng(`${base}:${slot}:last`)
  const j = finish(
    b.run,
    rng,
    'carry',
    {
      stages: [at(b.here, 'load'), at(to, 'deliver')],
      metres: Math.min(REACH, dist(b.here, to)),
      p: { load: rng.pick(LOADS[b.era]), to: to.name },
    },
    heat,
    slot,
    base,
  )
  if (!j) throw new Error(`no job at all from ${b.here.name}`)
  return j
}
