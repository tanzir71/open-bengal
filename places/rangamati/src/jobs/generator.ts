// Endless jobs for a CNG and a boat. Pure: the same inputs always give the same three offers. No Three.js, no page, no Math.random, no clock.
// Seed + job number + place + slot decides everything, so a resumed run, or a friend typing the same seed, meets the same people.
import { makeRng } from './rng'
import { season, moon, weather, forward } from './calendar'
import { HEAT, LIMITS, MEMORY, PACE, PAY, RIDE, FISH } from '../tuning'

/** A stage is a small verb the game already has:
 *  board (people get on) · load (goods) · reach (be there) · view (hold still while they take pictures) · swap (change vehicle at a ghat)
 *  fish (n kg by lamp) · camp (stay until first light) · find (a boat adrift, somewhere inside radiusM) · tow · release (let the fry go, engine off) · deliver (the end)
 * @typedef {{kind:string, site:number|string, x:number, z:number, by:'road'|'water', radiusM:number, p:object}} Stage */
import type { Site, By, Ctx, Rng, Job, Draft, Atlas, Stage } from './types'
type Context = Ctx & { season: ReturnType<typeof season>; moon: number; sky?: ReturnType<typeof weather> }
type Builder = { ctx: Context; atlas: Atlas; rng: Rng; slot: number; loose: boolean; here: Site }
type Leg = { to: Site; m: number }
type Rule = {
  w: number
  by: By | 'any'
  from: number
  big?: boolean
  when?: (ctx: Context) => boolean
  build: (b: Builder) => Draft | null
}
const nm = (s: Site) => s.short || s.en
const P = (s: Site, by: By) => (by === 'road' ? s.stand : s.moor) || s.land,
  at = (s: Site, kind: string, by: By, p: Stage['p'] = {}, radiusM = by === 'road' ? 9 : 14): Stage => ({
    kind,
    site: s.id,
    x: P(s, by)[0],
    z: P(s, by)[1],
    by,
    radiusM,
    p: { at: s.short || s.en, ...p },
  })

/** Things that go with a job. cost: heat. by, seasons, types: where they can happen. hours: [from, to). */
export const TWISTS: Record<
  string,
  {
    w: number
    cost: number
    by?: By
    seasons?: string[]
    types?: string[]
    areas?: string[]
    hours?: number[]
  }
> = {
  fog: { w: 4, cost: 0.4, seasons: ['winter'], hours: [5, 9] },
  squall: { w: 3, cost: 0.6, by: 'water', seasons: ['dry', 'monsoon'] },
  mudslip: { w: 4, cost: 0.5, by: 'road', seasons: ['monsoon'] },
  elephants: { w: 4, cost: 0.6, by: 'road', areas: ['link road', 'kaptai'], hours: [17, 30] },
  hyacinth: { w: 3, cost: 0.3, by: 'water' },
  shoals: { w: 4, cost: 0.5, by: 'water', seasons: ['dry'] },
  nets: { w: 3, cost: 0.35, by: 'water', hours: [17, 30] },
  market: { w: 2, cost: 0.3, by: 'road' }, // market day: the road through the bazar is full of people
  carsick: { w: 3, cost: 0.35, types: ['tour', 'fare', 'overnight'] }, // one rider feels every turn
  nofuel: { w: 2, cost: 0.45, by: 'water' }, // nobody on the way sells diesel today: carry your own
}
const CLASH = [['fog', 'squall']]
/** w: how often. by: which vehicle must be here. from: first job number. big: the bold slot is kept for these. when: a test of the day and hour. */
export const TYPES: Record<string, Rule> = {
  fare: { w: 6, by: 'road', from: 0, build: fare },
  shared: { w: 4, by: 'road', from: 1, build: shared },
  ferry: { w: 5, by: 'water', from: 0, build: ferry },
  cargo: { w: 4, by: 'water', from: 0, build: cargo },
  tour: { w: 5, by: 'any', from: 0, build: tour, when: (c) => c.hour < 16 },
  clinic: { w: 2, by: 'any', from: 3, build: clinic },
  fuelrun: { w: 3, by: 'any', from: 2, build: fuelrun },
  tow: { w: 2, by: 'water', from: 3, build: tow },
  fry: { w: 4, by: 'water', from: 0, build: fry, when: (c) => c.season.ban && c.hour < 15 },
  haul: { w: 5, by: 'water', from: 1, build: haul, when: (c) => !c.season.ban && c.hour >= 14 },
  overnight: {
    w: 6,
    by: 'any',
    from: 1,
    big: true,
    build: overnight,
    when: (c) => c.hour >= 11 && c.hour < 17,
  },
}
export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)

/** Three offers for where the player is. ctx: { seed, jobIndex, siteId, reroll, day, hour, level, has: { road, water }, ride: { road, water }, recent }. Always three, always possible. */
export function makeOffers(atlas: Atlas, ctx0: Ctx): Job[] {
  const ctx: Context = { ...ctx0, season: season(ctx0.day), moon: moon(ctx0.day) },
    base = `${ctx.seed}:${ctx.jobIndex}:${ctx.siteId}:${ctx.day}:${ctx.reroll || 0}`,
    heat = heatAt(ctx.jobIndex),
    out = [],
    used = new Set()
  ctx.sky = weather(makeRng(`${ctx.seed}:sky:${ctx.day}`), ctx.day)
  const can = (T: Rule) => (T.by === 'any' ? ctx.has.road || ctx.has.water : ctx.has[T.by])
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 44 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14 // after a few failed tries, allow what was seen lately
      const type = rng.weighted(Object.keys(TYPES), (k) => {
        const T = TYPES[k]
        if (ctx.jobIndex < T.from || used.has(k) || !can(T) || (T.when && !T.when(ctx))) return 0
        if (slot === 0 && T.big) return 0
        if (slot === 2 && !T.big && t < 20 && ctx.jobIndex > 0 && TYPES.overnight.when!(ctx)) return 0
        return T.w * (ctx.recent.types.includes(k) && !loose ? 0.3 : 1)
      })
      const draft = type && TYPES[type].build({ atlas, ctx, rng, loose, slot, here: atlas.site(ctx.siteId) })
      if (draft) job = finish(ctx, rng, type, draft, heat * HEAT.offers[slot], slot, base)
    }
    job ||= fallback(atlas, ctx, base, slot, heat * HEAT.offers[slot])
    used.add(job.type)
    out.push(job)
  }
  return out
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if this place cannot host one
const pace = (R: { mps: number; cruise: number }) => ((R.mps + R.cruise) / 2) * PACE.average,
  maxLeg = (by: By) => pace(RIDE[by === 'road' ? 'cng' : 'boat']) * LIMITS.maxJobS * 0.8
const fresh = (b: Builder, s: Site) => b.loose || !b.ctx.recent.sites.includes(s.id)
const legs = (
  b: Builder,
  from: Site,
  by: By,
  lo: number,
  hi: number,
  test: (s: Site) => unknown = () => true,
) =>
  b.atlas
    .reach(from.id, by, b.ctx.level, hi)
    .filter((l) => l.m >= lo && l.to.id !== b.here.id && test(l.to) && fresh(b, l.to))
const near = (l: Leg) => 1 / (300 + l.m),
  people = (b: Builder, lo: number, hi: number) => b.rng.int(lo, hi)
const pickBy = (b: Builder): By =>
  b.ctx.has.road && b.ctx.has.water
    ? b.rng.chance(0.5)
      ? 'road'
      : 'water'
    : b.ctx.has.road
      ? 'road'
      : 'water'
const RIDERS = [
    'a teacher',
    'two students',
    'a nurse',
    'a weaver',
    'a family',
    'a fruit seller',
    'a clerk',
    'a carpenter',
  ],
  GOODS: [string, string[], number][] = [
    ['pineapples', ['naniarchar'], 420],
    ['bananas', [], 360],
    ['ginger', [], 300],
    ['bamboo', ['kattali', 'barkal'], 600],
    ['rice', [], 500],
    ['school books', [], 160],
    ['dried fish', ['kattali'], 220],
    ['woven cloth', ['town'], 90],
  ]

function fare(b: Builder): Draft | null {
  const l = b.rng.weighted(legs(b, b.here, 'road', LIMITS.minLegM, maxLeg('road')), near)
  if (!l) return null
  const n = people(b, 1, RIDE.cng.seats)
  return {
    by: 'road',
    stages: [at(b.here, 'board', 'road', { n, who: 'riders' }), at(l.to, 'deliver', 'road')],
    metres: { road: l.m },
    people: n,
    timed: b.rng.chance(0.3),
    p: {
      to: nm(l.to),
      who:
        n === 1
          ? b.rng.pick(['a teacher', 'a nurse', 'a weaver', 'a fruit seller', 'a clerk', 'a carpenter'])
          : n === 2
            ? 'two students'
            : 'a family',
    },
  }
}
function shared(b: Builder): Draft | null {
  // pick people up along the road, drop them where they ask
  const st = [at(b.here, 'board', 'road', { n: 1, who: 'riders' })]
  let cur = b.here,
    m = 0,
    on = 1,
    total = 1
  const seen = new Set([b.here.id])
  for (let i = 0, n = b.rng.int(2, 3); i < n; i++) {
    const l = b.rng.weighted(legs({ ...b, loose: true }, cur, 'road', 120, 1800), (q) =>
      seen.has(q.to.id) ? 0 : near(q),
    )
    if (!l) break
    seen.add(l.to.id)
    m += l.m
    cur = l.to
    if (i === n - 1) st.push(at(l.to, 'deliver', 'road'))
    else {
      const add = Math.min(RIDE.cng.seats - on, b.rng.int(1, 2))
      if (add > 0) {
        st.push(at(l.to, 'board', 'road', { n: add, who: 'riders' }))
        on += add
        total += add
      } else st.push(at(l.to, 'reach', 'road'))
    }
  }
  if (st.length < 3 || st.at(-1)!.kind !== 'deliver') return null
  return {
    by: 'road',
    stages: st,
    metres: { road: m },
    people: total,
    p: { stops: st.length - 1, to: nm(cur) },
  }
}
function ferry(b: Builder): Draft | null {
  const l = b.rng.weighted(
    legs(b, b.here, 'water', LIMITS.minLegM, maxLeg('water'), (s) => s.kind !== 'spot' && s.kind !== 'bay'),
    near,
  )
  if (!l) return null
  const n = people(b, 2, RIDE.boat.seats)
  return {
    by: 'water',
    stages: [at(b.here, 'board', 'water', { n, who: 'villagers' }), at(l.to, 'deliver', 'water')],
    metres: { water: l.m },
    people: n,
    extra: b.ctx.season.launches ? 0 : 0.5,
    p: { to: nm(l.to), n, stranded: b.ctx.season.launches ? 0 : 1 },
  }
}
function cargo(b: Builder): Draft | null {
  const g = b.rng.weighted(GOODS, ([, from]) => (from.length ? (from.includes(b.here.area) ? 6 : 0) : 1))!,
    l = b.rng.weighted(
      legs(b, b.here, 'water', LIMITS.minLegM, maxLeg('water'), (s) =>
        ['ghat', 'bazar', 'town'].includes(s.kind),
      ),
      near,
    )
  if (!l) return null
  const kg = Math.round((g[2] * b.rng.range(0.6, 1.3)) / 10) * 10
  return {
    by: 'water',
    stages: [at(b.here, 'load', 'water', { what: g[0], kg }), at(l.to, 'deliver', 'water')],
    metres: { water: l.m },
    kg,
    timed: b.rng.chance(0.25),
    p: { what: g[0], kg, to: nm(l.to) },
  }
}
/** Visitors who want to see places. One vehicle out and back, or road out and lake home when both are here. */
function tour(b: Builder): Draft | null {
  const by = pickBy(b),
    n = people(b, 2, by === 'road' ? 3 : 6),
    want = b.rng.int(1, 3),
    st = [at(b.here, 'board', by, { n, who: 'visitors' })],
    seen = new Set([b.here.id]),
    spots = []
  let cur = b.here,
    m = 0
  for (let i = 0; i < want; i++) {
    const l = b.rng.weighted(
      legs(
        b,
        cur,
        by,
        120,
        maxLeg(by) / 2.4,
        (s) =>
          s.spot &&
          !seen.has(s.id) &&
          !(s.key === 'hanging_bridge' && b.ctx.season.bridgeUnder) &&
          !(s.spot === 'fall' && b.ctx.season.falls < 0.1),
      ),
      near,
    )
    if (!l) break
    seen.add(l.to.id)
    spots.push(nm(l.to))
    st.push(at(l.to, 'view', by, { spot: l.to.spot }, by === 'road' ? 12 : 20))
    m += l.m
    cur = l.to
  }
  if (!spots.length) return null
  const home =
    by === 'road' ? b.atlas.byRoad(cur.id, b.here.id) : b.atlas.byWater(cur.id, b.here.id, b.ctx.level)
  if (home == null) return null
  st.push(at(b.here, 'deliver', by))
  return {
    by,
    stages: st,
    metres: { [by]: m + home },
    people: n,
    views: spots.length,
    extra: b.ctx.season.visitors - 1,
    p: { spots, n },
  }
}
function clinic(b: Builder): Draft | null {
  const by = pickBy(b),
    want =
      by === 'road'
        ? ['kalyanpur_pump', 'kaptai_pump']
        : ['reserve_bazar', 'kaptai_jetty', 'longadu', 'barkal', 'naniarchar'],
    l = legs({ ...b, loose: true }, b.here, by, 300, maxLeg(by), (s) => want.includes(s.key))[0]
  if (!l) return null
  return {
    by,
    stages: [at(b.here, 'board', by, { n: 2, who: 'patient' }), at(l.to, 'deliver', by)],
    metres: { [by]: l.m },
    people: 2,
    timed: true,
    tight: true,
    p: { to: nm(l.to) },
  }
}
/** A bazar with no fuel. What you bring is on sale there for three days, so it helps you too. */
function fuelrun(b: Builder): Draft | null {
  const by = pickBy(b),
    src = b.atlas.real
      .filter((s) => (by === 'road' ? s.stand && s.sell.includes('o') : s.moor && s.sell.includes('d')))
      .map((s) => ({
        s,
        m: by === 'road' ? b.atlas.byRoad(b.here.id, s.id) : b.atlas.byWater(b.here.id, s.id, b.ctx.level),
      }))
      .filter((q): q is { s: Site; m: number } => q.m != null)
      .sort((p, q) => p.m - q.m)[0]
  if (!src) return null
  const l = b.rng.weighted(
    legs(b, src.s, by, LIMITS.minLegM, maxLeg(by) * 0.6, (s) => s.sell.includes('j')),
    near,
  )
  if (!l) return null
  const cans = b.rng.int(2, by === 'road' ? 4 : 8),
    st = [at(src.s, 'load', by, { what: 'fuel cans', cans }), at(l.to, 'deliver', by, { opens: 3 })]
  return {
    by,
    stages: st,
    metres: { [by]: src.m + l.m },
    kg: cans * 12,
    p: { cans, from: nm(src.s), to: nm(l.to) },
  }
}
function tow(b: Builder): Draft | null {
  const l = b.rng.weighted(legs({ ...b, loose: true }, b.here, 'water', 500, 3200), near)
  if (!l) return null
  const a = b.rng.range(0, 6.28),
    st = { ...at(l.to, 'find', 'water', { n: b.rng.int(2, 5) }, 160) }
  return {
    by: 'water',
    stages: [st, at(l.to, 'tow', 'water', {}, 12), at(b.here, 'deliver', 'water')],
    metres: { water: l.m * 2.2 },
    people: st.p.n,
    p: { at: nm(l.to), n: st.p.n },
  }
}
/** In the closed months the fisheries office pays boats to carry baby fish out and let them go. */
function fry(b: Builder): Draft | null {
  const src = ['fishery_ghat', 'kaptai_jetty', 'longadu', 'naniarchar', 'mahalchhari']
    .map((k) => b.atlas.byKey[k])
    .map((s) => ({ s, m: b.atlas.byWater(b.here.id, s.id, b.ctx.level) }))
    .filter((q): q is { s: Site; m: number } => q.m != null)
    .sort((p, q) => p.m - q.m)[0]
  if (!src) return null
  const st = [at(src.s, 'load', 'water', { what: 'fish fry', tanks: 4 })]
  let cur = src.s,
    m = src.m
  for (let i = 0; i < b.rng.int(1, 2); i++) {
    const l = b.rng.weighted(legs({ ...b, loose: true }, cur, 'water', 400, 3000), near)
    if (!l) break
    st.push(at(l.to, 'release', 'water', {}, 40))
    m += l.m
    cur = l.to
  }
  if (st.length < 2) return null
  const back = b.atlas.byWater(cur.id, src.s.id, b.ctx.level)
  st.push(at(src.s, 'deliver', 'water'))
  return {
    by: 'water',
    stages: st,
    metres: { water: m + back! },
    timed: true,
    p: { stops: st.length - 2, at: nm(cur) },
  }
}
/** A fisher comes aboard with the big net. While they are with you, you can fish the deep water, and the catch is shared. */
function haul(b: Builder): Draft | null {
  const land = [
      'fishery_ghat',
      'kaptai_jetty',
      'longadu',
      'naniarchar',
      'mahalchhari',
      'kattali',
      'maini',
      'bhasanya_adam',
    ].map((k) => b.atlas.byKey[k]),
    bay = b.rng.weighted(
      legs(
        b,
        b.here,
        'water',
        300,
        4200,
        (s) =>
          s.kind === 'bay' ||
          [
            'kattali',
            'balukhali',
            'bhasanya_adam',
            'jibtali',
            'maini',
            'tuk_tuk',
            'dhanpata',
            'naniarchar',
          ].includes(s.key),
      ),
      near,
    )
  if (!bay) return null
  const sell = land
    .map((s) => ({ s, m: b.atlas.byWater(bay.to.id, s.id, b.ctx.level) }))
    .filter((q): q is { s: Site; m: number } => q.m != null)
    .sort((p, q) => p.m - q.m)[0]
  if (!sell) return null
  const kg = Math.round(b.rng.range(14, 24) * (1.25 - 0.5 * b.ctx.moon))
  return {
    by: 'water',
    night: 1,
    stages: [
      at(b.here, 'board', 'water', { n: 1, who: 'fisher' }),
      at(bay.to, 'fish', 'water', { kg }, 120),
      at(sell.s, 'deliver', 'water', { sell: 1 }),
    ],
    metres: { water: bay.m + sell.m },
    people: 1,
    catchKg: kg,
    p: { kg, at: nm(bay.to), to: nm(sell.s) },
  }
}
/** The big one: bring visitors to a wild place, make camp, keep them warm, show them the sunrise, take them home. Moves around the map. */
function overnight(b: Builder): Draft | null {
  const both = b.ctx.has.road && b.ctx.has.water,
    L = b.ctx.level
  let by: By = b.ctx.has.water ? 'water' : 'road'
  const reachM = maxLeg(by) * 0.75,
    camps = b.atlas
      .reach(b.here.id, by, L, reachM)
      .filter((l) => l.to.camp && l.m > 350 && l.to.id !== b.here.id)
  const l = b.rng.weighted(camps, (q) =>
    b.ctx.recent.areas.includes(q.to.area) ? (b.loose ? 0.05 : 0) : 1 / (900 + q.m),
  )
  if (!l) return null
  const n = b.rng.int(2, 5),
    seats = by === 'road' ? 3 : 6,
    N = Math.min(n, seats),
    st = []
  let pre = 0
  if (both && b.rng.chance(0.55)) {
    const c = b.rng.weighted(legs({ ...b, loose: true }, b.here, 'road', 250, 2200), near)
    if (c) {
      st.push(
        at(c.to, 'board', 'road', { n: Math.min(3, N), who: 'visitors' }),
        at(b.here, 'swap', 'water', {}),
      )
      pre = c.m * 2
    }
  }
  const got = st.length ? st[0].p.n : N
  if (!st.length) st.push(at(b.here, 'board', by, { n: got, who: 'visitors' }))
  const guide = b.rng.chance(0.35)
  if (guide) st.push(at(b.here, 'board', by, { n: 1, who: 'guide' }))
  let m = l.m
  if (!b.ctx.season.ban && by === 'water' && b.rng.chance(0.4))
    st.push(at(l.to, 'fish', by, { kg: 2 + got }, 160))
  st.push(at(l.to, 'camp', by, { n: got }, 60))
  const s = b.atlas
    .reach(l.to.id, by, L, 2600)
    .filter(
      (q) =>
        q.to.spot &&
        q.to.id !== l.to.id &&
        q.to.id !== b.here.id &&
        !(q.to.key === 'hanging_bridge' && b.ctx.season.bridgeUnder) &&
        !(q.to.spot === 'fall' && b.ctx.season.falls < 0.1),
    )[0]
  let last = l.to
  if (s && b.rng.chance(0.6)) {
    st.push(at(s.to, 'view', by, { spot: s.to.spot, sunrise: 1 }, 20))
    m += s.m
    last = s.to
  }
  const home = by === 'road' ? b.atlas.byRoad(last.id, b.here.id) : b.atlas.byWater(last.id, b.here.id, L)
  if (home == null) return null
  st.push(at(b.here, 'deliver', by))
  m += home
  return {
    by,
    night: 1,
    stages: st,
    metres: { [by]: m, ...(pre ? { road: pre } : {}) },
    people: got,
    guide,
    views: st.some((q) => q.kind === 'view') ? 1 : 0,
    area: l.to.area,
    flat: PAY.bigBase + PAY.perNight * got,
    p: { n: got, at: nm(l.to), spot: s && nm(s.to) },
  }
}

// ---------------------------------------------------------------- twists, time, pay
function finish(
  ctx: Context,
  rng: Rng,
  type: string,
  d: Draft,
  heat: number,
  slot: number,
  base: string,
  anyLength = false,
): Job | null {
  const T = TYPES[type],
    m = d.metres,
    total = Object.values(m).reduce((a, b) => a + b, 0),
    driveS = Object.entries(m).reduce((s, [by, q]) => s + q / pace(ctx.ride[by as By]), 0),
    expectedS = Math.round(
      driveS +
        d.stages.reduce(
          (s, q) =>
            s +
            ((
              {
                view: PACE.viewS,
                load: PACE.loadS,
                board: PACE.boardS,
                fish: 95,
                camp: 60,
                find: 40,
                release: 12,
              } as Record<string, number>
            )[q.kind] || 4),
          0,
        ),
    )
  if (!anyLength && expectedS > (T.big ? LIMITS.maxBigS : LIMITS.maxJobS)) return null
  const litres = Object.fromEntries(
      Object.entries(m).map(([by, q]) => [
        ctx.ride[by as By].fuel,
        +((q / 1000) * ctx.ride[by as By].use).toFixed(1),
      ]),
    ),
    endHour = forward(ctx.hour, expectedS),
    areas = new Set(d.stages.map((s) => (s as Stage & { area?: string }).area)),
    twists: string[] = []
  let room = heat - 1 + (T.big ? 0.4 : 0)
  const fits = (k: string) => {
    const q = TWISTS[k]
    return !(
      q.cost > room ||
      twists.includes(k) ||
      (q.by && !m[q.by]) ||
      (q.seasons && !q.seasons.includes(ctx.season.key)) ||
      (q.types && !q.types.includes(type)) ||
      (q.areas && !d.stages.some((s) => (ctx.areaOf ? q.areas!.includes(ctx.areaOf(s.site)) : true))) ||
      (q.hours && !(endHour > q.hours[0] && ctx.hour < q.hours[1]) && !d.night) ||
      CLASH.some((c) => c.includes(k) && twists.some((z) => c.includes(z)))
    )
  }
  for (let i = 0; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => (fits(q) ? TWISTS[q].w : 0))
    if (!k || rng.chance(0.2)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.18 * heat) * (d.tight ? 0.9 : 1),
    round = (v: number) => Math.round(v / PAY.round) * PAY.round,
    dist = ((m.road || 0) / 1000) * PAY.cng + ((m.water || 0) / 1000) * PAY.boat,
    crowd = 1 + 0.07 * Math.max(0, (d.people || 1) - 1) + (d.kg || 0) / 4000
  const pay = round(
    (PAY.base[d.by === 'road' ? 'cng' : 'boat'] + dist * crowd) *
      (1 + PAY.heatBonus * (heat - 1)) *
      (1 + (d.extra || 0) * 0.6) *
      (d.tight ? 1.4 : 1) +
      (d.views || 0) * PAY.perView +
      (d.flat || 0) +
      (d.catchKg || 0) * FISH.priceKg * 0.5,
  )
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    by: d.by,
    stages: d.stages,
    metres: m,
    totalM: total,
    km: +((total * 5) / 1000).toFixed(1),
    people: d.people || 0,
    kg: d.kg || 0,
    area: d.area,
    night: !!d.night,
    twists,
    heat: +heat.toFixed(2),
    expectedS,
    litres,
    timeLimitS: d.timed ? Math.max(40, Math.ceil(expectedS * Math.max(LIMITS.slackMin, slack))) : null,
    pay: Math.max(60, pay),
    p: d.p,
  }
}
/** So no place is ever empty: the nearest place that can be reached, whatever was seen lately. */
function fallback(atlas: Atlas, ctx: Context, base: string, slot: number, heat: number) {
  const here = atlas.site(ctx.siteId)
  for (const by of (ctx.has.water ? ['water', 'road'] : ['road', 'water']) as By[]) {
    if (!ctx.has[by]) continue
    const l = atlas
      .reach(here.id, by, ctx.level, 9000)
      .filter((q) => q.to.kind !== 'bay')
      .slice(0, 3)
    for (const q of [...l.slice(slot), ...l.slice(0, slot)]) {
      const job = finish(
        { ...ctx, hour: 8 },
        makeRng(`${base}:${slot}:last`),
        by === 'road' ? 'fare' : 'ferry',
        {
          by,
          stages: [at(here, 'board', by, { n: 2, who: 'riders' }), at(q.to, 'deliver', by)],
          metres: { [by]: q.m },
          people: 2,
          p: { to: nm(q.to), n: 2, who: 'two students' },
        },
        Math.min(heat, 1),
        slot,
        base,
        true,
      )
      if (job) return job
    }
  }
  throw new Error(`no job at all from ${here.en}`) // the bot test proves this never happens
}
