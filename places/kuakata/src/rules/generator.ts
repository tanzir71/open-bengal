import type { World, Located, Place, Point } from './world'
import type { Sky } from './sky'
export { adrift, ADRIFT, rescueIn } from './adrift'
export type Stage = Point & {
  kind: string
  place: string
  at: string
  bn: string
  kg?: number
  n?: number
  r?: number
  fish?: string
  gear?: string
  waitH?: number
  byDawn?: boolean
  m?: number
  ground?: string
}
type Context = {
  seed: string
  trip: number
  place: Place
  t: number
  again?: number
  recent: { types: string[]; places: string[] }
  gear?: unknown
}
type Plan = Context & {
  day: number
  half: number
  season: string
  ban: ReturnType<Sky['bans']>
  storm: ReturnType<Sky['forecast']>
  hour: number
  world: World
  sky: Sky
  around: Located[]
}
type Rng = ReturnType<typeof makeRng>
type Shape = { c: Plan; rng: Rng; loose: boolean; slot: number }
type Draft = {
  stages: Stage[]
  kms: number
  workH: number
  timed?: boolean
  premium?: number
  melts?: boolean
  smooth?: boolean
  bySunset?: boolean
  byDawn?: boolean
  people?: number
  tight?: boolean
  nights?: number
  p: Record<string, string | number>
}
type Twist = {
  w: number
  t: string
  cost: number
  not?: string[]
  only?: string[]
  test?: (c: Plan, h: number) => boolean
}
type Job = { w: number; from: number; build: (b: Shape) => Draft | null; big?: boolean; fishing?: boolean }
export type Offer = NonNullable<ReturnType<typeof finish>>
// Endless work. Pure: the same inputs always give the same three offers, and the same things adrift on the same tide.
// You never have to take a trip: fishing for yourself is always open. Trips pay for going somewhere, at a time, with something at stake.
import { makeRng } from './rng.js'
import { BOAT, CAMP, DAY, HEAT, LIMITS, PAY, SCALE } from './tuning.js'
import { SPECIES, weight } from './fish.js'

export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)
const km = (m: number) => (m * SCALE.realMPerM) / 1000,
  hoursFor = (kms: number) => kms / (BOAT.cruise * SCALE.kmhPerMps)

/** cost: heat. Twists are what makes the same trip different. test says when one can happen. */
export const TWISTS: Record<string, Twist> = {
  night: { w: 3, cost: 0.4, t: 'After dark', not: ['visitors', 'shutki', 'nightcatch'] },
  ebb: { w: 3, cost: 0.35, t: 'Low water on the bar' },
  crowd: { w: 2, cost: 0.3, t: 'Trawler lane', only: ['ice', 'deep', 'medicine', 'tow'] },
  thin: { w: 3, cost: 0.4, t: 'No diesel on the way' },
  swell: {
    w: 3,
    cost: 0.45,
    t: 'Heavy swell',
    test: (c) => ['monsoon', 'autumn', 'spring'].includes(c.season),
    not: ['visitors'],
  },
  fog: {
    w: 3,
    cost: 0.4,
    t: 'Fog until nine',
    test: (c) => c.season === 'winter',
    not: ['night', 'nightcatch'],
  },
  before: {
    w: 14,
    cost: 0.4,
    t: 'Home before the storm',
    test: (c, hours) => !!c.storm && !c.storm.here && c.storm.inMin > hours * 60 * 1.15,
  },
}
const CLASH = [['night', 'fog']]

/** from: first trip number it may appear at. big: the kind the bold slot is kept for. fishing: closed on ban days. */
export const TYPES: Record<string, Job> = {
  order: { w: 6, from: 0, fishing: true, build: order },
  ice: { w: 4, from: 1, fishing: true, build: ice },
  visitors: { w: 4, from: 0, build: visitors },
  shutki: { w: 4, from: 1, fishing: true, build: shutki },
  supplies: { w: 4, from: 0, build: supplies },
  nightcatch: { w: 5, from: 2, fishing: true, build: nightcatch },
  medicine: { w: 3, from: 3, build: medicine },
  lostnet: { w: 3, from: 2, build: lostnet },
  tow: { w: 4, from: 3, big: true, build: tow },
  deep: { w: 6, from: 2, big: true, fishing: true, build: deep },
}

/**
 * Three offers at a landing: calm, fair, bold. Always three, always possible from here with a full tank and cans.
 * ctx: { seed, trip, place, t, again, recent: { types, places }, gear } and the world, sky it all happens in.
 */
export function makeOffers(world: World, sky: Sky, ctx: Context): Offer[] {
  const day = sky.dayOf(ctx.t),
    half = sky.half(day),
    c: Plan = {
      around: [],
      ...ctx,
      day,
      half,
      season: sky.seasonOf(day),
      ban: sky.bans(day),
      storm: sky.forecast(ctx.t, true),
      hour: sky.minute(ctx.t) / 60,
      world,
      sky,
    }
  const base = `${ctx.seed}:${ctx.trip}:${ctx.place.id}:${ctx.again || 0}`,
    heat = heatAt(ctx.trip),
    out = [],
    used = new Set()
  c.around = world
    .places(ctx.place.x, ctx.place.z, 6200)
    .filter((p) => p.id !== ctx.place.id && p.d > LIMITS.minLegKm * 100)
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let n = 0; n < 44 && !job; n++) {
      const rng = makeRng(`${base}:${slot}:${n}`),
        loose = n > 16
      const type = rng.weighted(Object.keys(TYPES), (k) => {
        const T = TYPES[k]
        if (ctx.trip < T.from || used.has(k) || (T.fishing && c.ban.sea)) return 0
        if (slot === 0 && T.big) return 0
        if (slot === 2 && !T.big && n < 26 && ctx.trip > 2) return 0
        return T.w * (ctx.recent.types.includes(k) && !loose ? 0.25 : 1)
      })
      const d = type && TYPES[type].build({ c, rng, loose, slot })
      if (d) job = finish(c, rng, type!, d, heat * HEAT.offers[slot], slot, base)
    }
    job ||= fallback(c, base, slot, heat * HEAT.offers[slot])
    used.add(job.type)
    out.push(job)
  }
  return out
}

// ---------------------------------------------------------------- shapes. Each returns a draft, or null if it cannot happen here and now
const stage = (
  kind: string,
  p: Point & { id: string; en: string; bn: string },
  x: Partial<Stage> = {},
): Stage => ({ kind, place: p.id, at: p.en, bn: p.bn, x: Math.round(p.x), z: Math.round(p.z), ...x })
const pick = (b: Shape, test: (p: Located) => unknown, lo = 4, hi = 45) =>
  b.rng.weighted(b.c.around, (p) =>
    km(p.d) < lo || km(p.d) > hi || !test(p) || (!b.loose && b.c.recent.places.includes(p.id))
      ? 0
      : 1 / (6 + km(p.d)),
  )
const port = (p: Place) => p.kind === 'port',
  land = (p: Place) => p.kind === 'char' || p.kind === 'beach'
const water = (b: Shape, lo: number, hi: number) => {
  const W = b.c.world
  for (let i = 0; i < 24; i++) {
    const a = b.rng.range(0, 6.283),
      r = b.rng.range(lo, hi) * 100,
      x = b.c.place.x + Math.cos(a) * r,
      z = b.c.place.z + Math.sin(a) * r
    if (W.edge(x, z) > 60 && W.coast(x, z) > 120)
      return { id: 'sea', en: W.region(x, z).en, bn: W.region(x, z).bn, x, z, d: r }
  }
  return null
}
const home = (b: Shape) => ({ ...b.c.place, d: 0 })
const inSeason = (b: Shape, gear: string, range: number[]) =>
  Object.keys(SPECIES)
    .filter((k) => !(k === 'ilish' && b.c.ban.hilsa))
    .map((k): [string, number] => [
      k,
      Math.max(
        ...range.map((d) =>
          weight(k, { half: b.c.half, depth: d, night: gear === 'lamp', coast: 900, gear }),
        ),
      ),
    ])
    .filter((q) => q[1] > 0)

function order(b: Shape) {
  const l = inSeason(b, 'drift', [5, 10, 14]),
    k = b.rng.weighted(l, (q) => q[1])
  if (!k) return null
  const S = SPECIES[k[0]],
    kg = Math.round(b.rng.range(8, 20) * Math.min(2.4, 520 / (S.tk * 0.6 + 180)) * (1 + 0.35 * b.slot)),
    out = b.rng.range(12, 30)
  return {
    stages: [
      stage(
        'catch',
        { id: 'sea', en: 'Any shoal', bn: '', x: b.c.place.x, z: b.c.place.z },
        { fish: k[0], kg },
      ),
      stage('land', home(b), { fish: k[0], kg }),
    ],
    kms: out * 2,
    workH: 5,
    timed: true,
    premium: +b.rng.range(PAY.orderPremium[0], PAY.orderPremium[1]).toFixed(2),
    p: { fish: S.en, kg, to: b.c.place.en },
  }
}
function ice(b: Shape) {
  const s = water(b, 10, 32)
  if (!s) return null
  const kg = b.rng.int(4, 10) * 10,
    l = b.rng.int(2, 5) * 10
  return {
    stages: [stage('load', home(b), { kg }), stage('meet', { ...s, en: 'Trawler fleet', bn: '' }, { r: 40 })],
    kms: km(s.d),
    workH: 1,
    timed: true,
    melts: true,
    p: { kg, l, to: s.en },
  }
}
function visitors(b: Shape) {
  if (b.c.hour > 13 || (b.c.storm && b.c.storm.inMin < 720)) return null
  const p = pick(b, land, 5, 42)
  if (!p) return null
  const n = b.rng.int(2, 5)
  return {
    stages: [
      stage('board', home(b), { n }),
      stage('ashore', p, { waitH: 1.5 }),
      stage('land', home(b), { n }),
    ],
    kms: km(p.d) * 2,
    workH: 2,
    smooth: true,
    bySunset: true,
    people: n,
    p: { n, to: p.en },
  }
}
function shutki(b: Shape) {
  if (b.c.season !== 'winter' && b.c.half !== 20 && b.c.half !== 4 && b.c.half !== 5) return null
  const p = pick(b, (q) => q.yard || q.id === 'lebur', 3, 45) || b.c.around.find((q) => q.yard)
  if (!p || km(p.d) > 60) return null
  const l = inSeason(b, 'drift', [5, 9, 13]).filter((q) => SPECIES[q[0]].dry),
    k = b.rng.weighted(l, (q) => q[1])
  if (!k) return null
  const kg = b.rng.int(4, 9) * 10
  return {
    stages: [
      stage(
        'catch',
        { id: 'sea', en: 'Any shoal', bn: '', x: b.c.place.x, z: b.c.place.z },
        { fish: k[0], kg },
      ),
      stage('land', p, { fish: k[0], kg }),
    ],
    kms: km(p.d) + 24,
    workH: 5,
    p: { fish: SPECIES[k[0]].en, kg, to: p.en },
  }
}
function supplies(b: Shape) {
  const p = pick(b, () => true, 4, 45)
  if (!p) return null
  const what = b.rng.pick([
    'Rice and oil',
    'School books',
    'Tube well parts',
    'Net twine and floats',
    'Salt for the racks',
    'Solar lamps',
  ])
  return {
    stages: [stage('load', home(b), { kg: b.rng.int(4, 14) * 10 }), stage('land', p)],
    kms: km(p.d),
    workH: 0.7,
    p: { what, to: p.en },
  }
}
function nightcatch(b: Shape) {
  const l = inSeason(b, 'lamp', [10, 14, 18]),
    k = b.rng.weighted(l, (q) => q[1])
  if (!k) return null
  const kg = b.rng.int(2, 6) * 5
  return {
    stages: [
      stage(
        'catch',
        { id: 'sea', en: 'Under the lamp', bn: '', x: b.c.place.x, z: b.c.place.z },
        { fish: k[0], kg, gear: 'lamp' },
      ),
      stage('land', home(b), { fish: k[0], kg, byDawn: true }),
    ],
    kms: 34,
    workH: 5,
    byDawn: true,
    premium: +b.rng.range(1.3, 1.7).toFixed(2),
    p: { fish: SPECIES[k[0]].en, kg, to: b.c.place.en },
  }
}
function medicine(b: Shape) {
  const p = pick(b, (q) => land(q) || port(q), 8, 50)
  if (!p) return null
  return {
    stages: [stage('load', home(b)), stage('land', p)],
    kms: km(p.d),
    workH: 0.3,
    timed: true,
    tight: true,
    p: {
      what: b.rng.pick(['Saline and antibiotics', 'A health worker', 'Insulin on ice', 'Antivenom']),
      to: p.en,
    },
  }
}
function lostnet(b: Shape) {
  const s = water(b, 8, 26)
  if (!s) return null
  return {
    stages: [
      stage('search', s, { r: 110 }),
      stage('haulnet', s, { r: 110, m: b.rng.int(6, 16) * 10 }),
      stage('land', home(b)),
    ],
    kms: km(s.d) * 2 + 4,
    workH: 2.5,
    p: { m: b.rng.int(6, 16) * 10, at: s.en },
  }
}
/** Big. Someone is where you could be one day. */
function tow(b: Shape) {
  const s = water(b, 14, 44)
  if (!s) return null
  const n = b.rng.int(2, 6),
    to = [...b.c.around.filter(port), { ...b.c.place, d: 0 }]
      .map((p) => ({ ...p, q: Math.hypot(p.x - s.x, p.z - s.z) }))
      .sort((a, c) => a.q - c.q)[0]
  return {
    stages: [stage('search', s, { r: 160 }), stage('tow', s, { n }), stage('land', to, { n })],
    kms: km(s.d) + km(to.q) * 1.35,
    workH: 2,
    timed: true,
    people: n,
    p: { n, at: s.en, to: to.en },
  }
}
/** Big. Two days on the far ground, a night on a char between them. */
function deep(b: Shape) {
  const camp = pick(b, (p) => p.kind === 'char' && p.id[0] === 'c' && b.c.world.coast(p.x, p.z) > 900, 16, 52)
  if (!camp) return null
  const l = inSeason(b, 'drift', [13, 17, 21]).filter((q) => SPECIES[q[0]].tk > 280),
    k = b.rng.weighted(l, (q) => q[1] * SPECIES[q[0]].tk)
  if (!k) return null
  const S = SPECIES[k[0]],
    kg = Math.round(b.rng.range(22, 40) * Math.min(2, 700 / (S.tk * 0.6 + 220)))
  return {
    stages: [
      stage('camp', camp, { ground: camp.ground }),
      stage('catch', { ...camp, en: 'Far ground', bn: '' }, { fish: k[0], kg, r: 900 }),
      stage('land', home(b), { fish: k[0], kg }),
    ],
    kms: km(camp.d) * 2 + 30,
    workH: 18,
    nights: 1,
    premium: +b.rng.range(1.25, 1.6).toFixed(2),
    p: { fish: S.en, kg, camp: camp.en, to: b.c.place.en },
  }
}

// ---------------------------------------------------------------- twists, time, pay
function finish(c: Plan, rng: Rng, type: string, d: Draft, heat: number, slot: number, base: string) {
  const kms = Math.round(d.kms)
  if (kms > LIMITS.maxTripKm || kms < 1) return null
  const twists: string[] = []
  let room = heat - 1 + (TYPES[type].big ? 0.3 : 0)
  const hours = hoursFor(kms) * 1.2 + d.workH
  if (slot && TWISTS.before.test!(c, hours) && rng.chance(0.6)) twists.push('before') // a race home is offered whenever a storm is really coming
  for (let i = twists.length; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return twists.includes(q) ||
        T.cost > room ||
        (T.only && !T.only.includes(type)) ||
        T.not?.includes(type) ||
        (T.test && !T.test(c, hours)) ||
        CLASH.some((x) => x.includes(q) && twists.some((m) => x.includes(m)))
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.16 * heat) * (d.tight ? 0.92 : 1)
  let by = null
  if (d.bySunset) {
    by = c.day * DAY + 1080
    if (c.t + hours * 60 > by) return null
  } else if (d.byDawn) {
    by = (c.day + 1) * DAY + 390
  } else if (d.timed) by = Math.round(c.t + Math.max(LIMITS.slackMin, slack) * hours * 60)
  if (twists.includes('before')) by = Math.min(by || 1e9, Math.round(c.storm!.start))
  if (c.storm && c.storm.level > 1 && !twists.includes('before') && c.storm.inMin < hours * 60 && slot === 0)
    return null // calm never sends you into a signal
  const diesel = Math.ceil(kms * BOAT.literPerKm),
    pay =
      Math.round(
        ((kms * PAY.perKm + d.workH * PAY.perHour * (d.nights ? 0.6 : 1)) *
          (1 + PAY.heatBonus * heat) *
          (d.people ? 1 + 0.1 * d.people : 1)) /
          PAY.round,
      ) * PAY.round
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    stages: d.stages,
    kms,
    hours: +hours.toFixed(1),
    diesel,
    by,
    twists,
    heat: +heat.toFixed(2),
    pay,
    premium: d.premium || null,
    people: d.people || 0,
    smooth: !!d.smooth,
    melts: !!d.melts,
    nights: d.nights || 0,
    p: d.p,
  }
}
/** So no landing is ever empty: something light to the nearest place. */
function fallback(c: Plan, base: string, slot: number, heat: number) {
  const l = c.around[slot % Math.max(1, c.around.length)],
    rng = makeRng(`${base}:${slot}:last`),
    b = { c, rng, loose: true, slot }
  const d = {
    stages: [stage('load', c.place, { kg: 40 }), stage('land', l)],
    kms: km(l.d),
    workH: 0.7,
    p: { what: ['Rice and oil', 'Salt for the racks', 'Net twine and floats'][slot], to: l.en },
  }
  const j = finish(c, rng, 'supplies', d, heat, slot === 0 ? 1 : slot, base)
  if (!j) throw new Error(`nothing to offer at ${c.place.en}`)
  j.slot = slot
  return { ...j, type: 'supplies', b: undefined }
}
