import type { Place } from '../world/world'
import type { Run, Job, Stage } from './run'
import type { Season } from '../../district'
type Context = Pick<
  Run,
  'seed' | 'jobIndex' | 'siteId' | 'recent' | 'season' | 'minute' | 'day' | 'reroll' | 'cards'
> & { stock?: Record<string, number> }
type Rng = ReturnType<typeof makeRng>
type PickSite = {
  sites: Place[]
  ctx: Context
  rng: Rng
  loose: boolean
  season: Season
  min: number
  heat: number
  here: Place
  home: Place
  slot: number
}
type Builder = PickSite & { at: Place }
type Draft = { stages: Stage[]; s: number; metres: number; p: Record<string, any>; [k: string]: any }
type Kind = {
  w: number
  from: number
  big?: boolean
  hours: number[]
  seasons?: string[]
  has: (p: Place) => boolean
  build: (b: Builder) => Draft | null
}
// Endless jobs. Pure: the same inputs always give the same three offers. No Three.js, no DOM, no Math.random, no Date.
// Seed + job number + place + slot decides everything, so a resumed run, or a friend typing the same seed, meets the same jobs.
import { makeRng } from '../jobs/rng'
import { BANDH, BER, CLOCK, CROPS, HEAT, LIMITS, PACE, PAY, PRICE, SCORE, YEAR } from '../tuning'

/** Places come straight from public/khulna/world/places.json. What a place can host is read from what it has:
 *  haat = a market, pond, grove = coconut palms, field = beds, firefly corners and date palms, flock = a duck beel, bandh = an embankment
 *  links = [[placeId, road metres], ...] nearest first. home is your own homestead. */
export const seasonOn = (start: Season, day: number): Season =>
  YEAR.order[(YEAR.order.indexOf(start) + Math.floor(day / CLOCK.daysPerSeason)) % 4] as Season
export const sunOf = (season: Season) => CLOCK.sun[season]
export const weekday = (day: number) => day % 7

/** w: weight, cost: heat it uses up, only: job types, seasons: when it can happen. */
export const TWISTS: Record<string, { w: number; cost: number; only: string[]; seasons?: string[] }> = {
  haatday: { w: 4, cost: 0.1, only: ['haat', 'van'] }, // only on the place's own haat days, from haatDays in places.json
  clean: { w: 3, cost: 0.3, only: ['haat'] },
  rain: {
    w: 4,
    cost: 0.3,
    seasons: ['spring', 'monsoon'],
    only: ['haat', 'van', 'dab', 'pond', 'hash', 'jonaki', 'bandh', 'ber'],
  },
  heat: { w: 3, cost: 0.3, seasons: ['spring'], only: ['haat', 'dab', 'ber'] },
  fog: { w: 4, cost: 0.35, seasons: ['winter'], only: ['van', 'gachhi', 'haat'] },
  puncture: { w: 2, cost: 0.3, only: ['haat', 'van'] },
  traffic: { w: 3, cost: 0.35, only: ['van', 'haat'] },
  wind: { w: 3, cost: 0.4, seasons: ['spring', 'monsoon', 'autumn'], only: ['dab', 'jonaki', 'bandh'] },
  wasps: { w: 2, cost: 0.35, only: ['dab'] },
  tall: { w: 3, cost: 0.3, only: ['dab', 'gachhi'] },
  hyacinth: { w: 3, cost: 0.35, seasons: ['monsoon', 'autumn'], only: ['pond', 'ber'] },
  gasping: { w: 2, cost: 0.2, seasons: ['spring', 'monsoon'], only: ['pond'] },
  jumpers: { w: 3, cost: 0.35, only: ['ber'] },
  deep: { w: 2, cost: 0.4, only: ['ber'] },
  jackal: { w: 3, cost: 0.45, only: ['hash'] },
  dog: { w: 3, cost: 0.3, only: ['hash'] },
  road: { w: 3, cost: 0.35, only: ['hash'] },
  moon: { w: 3, cost: 0.35, only: ['jonaki'] },
  bulb: { w: 4, cost: 0.3, only: ['jonaki'] },
  cold: { w: 3, cost: 0.15, seasons: ['winter'], only: ['gachhi'] },
  springtide: { w: 4, cost: 0.5, only: ['bandh'] },
  night: { w: 3, cost: 0.5, only: ['bandh'] },
  current: { w: 3, cost: 0.45, only: ['bandh'] },
  second: { w: 2, cost: 0.6, only: ['bandh'] },
}
const CLASH = [
  ['rain', 'heat'],
  ['rain', 'fog'],
  ['moon', 'rain'],
  ['wind', 'wasps'],
  ['springtide', 'second'],
  ['haatday', 'clean'],
]
/** from: first job number it may appear at. hours: minutes after midnight it may be offered. big: the bold slot is kept for these. */
const DAY = [5 * 60, 17 * 60]
export const TYPES: Record<string, Kind> = {
  haat: { w: 6, from: 0, hours: [5 * 60, 15 * 60], has: (s) => !!s.haat, build: haat },
  van: { w: 3, from: 1, hours: [6 * 60, 17 * 60], has: (s) => !!s.haat, build: van },
  dab: { w: 5, from: 0, hours: [5 * 60, 13 * 60], has: (s) => s.grove?.palms.length >= 6, build: dab },
  pond: { w: 5, from: 0, hours: DAY, has: (s) => !!s.pond, build: pond },
  hash: { w: 4, from: 2, hours: [14 * 60, 16 * 60 + 30], has: (s) => !!s.flock, build: hash },
  jonaki: {
    w: 7,
    from: 1,
    hours: [15 * 60, 22 * 60],
    seasons: ['spring', 'monsoon', 'autumn'],
    has: (s) => s.field?.fireflies.length >= 3,
    build: jonaki,
  },
  gachhi: {
    w: 7,
    from: 1,
    hours: [13 * 60, 17 * 60 + 30],
    seasons: ['winter'],
    has: (s) => s.field?.dates.length >= 4,
    build: gachhi,
  },
  bandh: {
    w: 6,
    from: 2,
    big: true,
    hours: [0, 24 * 60],
    has: (s) => !!s.bandh?.pit && !!s.bandh?.high,
    build: bandh,
  },
  ber: {
    w: 5,
    from: 1,
    big: true,
    hours: [6 * 60, 15 * 60],
    has: (s) => !!s.pond && s.pond.w >= 50,
    build: ber,
  },
}
export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)
const SEASONW: Record<string, Record<string, number>> = {
  bandh: { winter: 0.4, spring: 1, monsoon: 1.5, autumn: 2 },
  jonaki: { spring: 0.7, monsoon: 1.2, autumn: 0.7 },
  ber: { winter: 1.3, spring: 1, monsoon: 0.5, autumn: 1 },
}
/** The first board is the same for everyone: sell what the farm made, climb for coconuts, and cast a net. */
const FIRST = [
  ['haat', 'dumuria'],
  ['dab', 'kharnia'],
  ['pond', 'dakatia'],
]

/** Three offers for where the player is. Always three, always playable. ctx is the run: seed, jobIndex, siteId, reroll, season, day, minute, stock, recent, cards. */
export function makeOffers(sites: Place[], ctx: Context): Job[] {
  const season = seasonOn(ctx.season, ctx.day || 0),
    min = ctx.minute ?? CLOCK.startMin,
    base = `${ctx.seed}:${ctx.jobIndex}:${ctx.siteId}:${ctx.reroll || 0}`,
    heat = heatAt(ctx.jobIndex),
    out = [],
    used = new Set(),
    spots = new Set()
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14,
        first = ctx.jobIndex === 0 && !ctx.reroll && FIRST[slot]
      const type = first
        ? first[0]
        : rng.weighted(Object.keys(TYPES), (k) => {
            const T = TYPES[k]
            if (
              ctx.jobIndex < T.from ||
              used.has(k) ||
              (T.seasons && !T.seasons.includes(season)) ||
              (!loose && (min < T.hours[0] || min > T.hours[1]))
            )
              return 0
            if (slot < 2 && T.big) return 0
            if (slot === 2 && !T.big && t < 30 && ctx.jobIndex > 0) return 0
            return (
              T.w *
              (SEASONW[k]?.[season] ?? 1) *
              (ctx.recent.types.includes(k) && !loose && !T.big ? 0.25 : 1)
            )
          })
      const b = type && {
        sites,
        ctx,
        rng,
        loose,
        season,
        min,
        heat: heat * HEAT.offers[slot],
        here: sites[ctx.siteId],
        home: sites.find((s) => s.home) || sites[0],
        slot,
      }
      const at = b && (first ? sites.find((s) => s.key === first[1]) : pickPlace(b, TYPES[type!], spots)),
        draft = at && TYPES[type!].build({ ...b!, at } as Builder)
      if (draft)
        job = finish(ctx, rng, type!, draft, heat * HEAT.offers[slot], slot, base, season, at as Place)
    }
    job ||= fallback(sites, ctx, base, slot, heat * HEAT.offers[slot], season)
    used.add(job.type)
    spots.add(job.area)
    out.push(job)
  }
  return out
}
const roadM = (from: Place, to: Place) =>
  from.id === to.id ? 0 : (from.links.find(([id]) => id === to.id)?.[1] ?? 1e9)
/** Near places are likelier, places with no firefly card yet are twice as likely, and the big jobs may be anywhere. */
function pickPlace(b: PickSite, T: Kind, spots: Set<unknown>) {
  const seen = b.ctx.cards || [],
    recent = T.big ? b.ctx.recent.areas : b.ctx.recent.sites
  return b.rng.weighted(b.sites, (s) => {
    if (!T.has(s) || spots.has(s.key) || s.home) return 0
    const m = roadM(b.here, s)
    let w = T.big ? 1 : 1 / (500 + m)
    if (!T.big && m > 6000) w *= 0.3
    if (recent.includes(s.id)) w *= b.loose ? 0.1 : 0
    if (!seen.includes(s.key)) w *= 2
    return w
  })
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if this place cannot host one.
const st = (s: Place, kind: string, p: Record<string, any> = {}, xz = s.board, radiusM = 8): Stage => ({
  kind,
  site: s.id,
  x: xz[0],
  z: xz[1],
  radiusM,
  p: { at: s.en, ...p },
})
/** Getting there: nothing if you are there, your own van if it is near, the bus if it is far. */
function go(b: Builder, from = b.here, to = b.at) {
  const m = roadM(from, to)
  return !m
    ? { stages: [], s: 0, m: 0 }
    : m <= LIMITS.maxDriveM
      ? { stages: [st(to, 'drive', { m, from: from.en })], s: m / PACE.van, m }
      : { stages: [st(to, 'transfer', { m, from: from.en })], s: PACE.transferS, m: 0 }
}
const inSeason = (season: Season) => Object.keys(CROPS).filter((k) => CROPS[k].seasons.includes(season))
const goods = (season: Season) => [
  ...inSeason(season),
  'egg_duck',
  'egg_hen',
  'dab',
  'narkel',
  ...(season === 'winter' ? ['gur'] : []),
  'rui',
  'tilapia',
]
const amount = (k: string, heat: number, rng: Rng) => {
  const c = CROPS[k]
  const base = c
    ? c.unit === 'piece'
      ? 4
      : 5
    : k.startsWith('egg')
      ? 12
      : k === 'gur'
        ? 2
        : k === 'dab' || k === 'narkel'
          ? 6
          : 3
  return Math.max(1, Math.round(base * (0.6 + 0.35 * heat) * rng.range(0.8, 1.25)))
}
const unitOf = (k: string) =>
  CROPS[k]?.unit === 'piece' || k.startsWith('egg') || k === 'dab' || k === 'narkel' ? 'piece' : 'kg'
const BUYERS = [
  'a sweet shop',
  'a wedding cook',
  'a hotel cook',
  'an aratdar',
  'a school canteen',
  'a tea stall',
  'a launch crew',
  'a hostel mess',
]

/** Sell to order. The calm offer asks only for what you already hold; the others ask you to harvest first. */
function haat(b: Builder) {
  const want = b.rng.shuffle(goods(b.season)),
    stock = b.ctx.stock || {},
    held = want.filter((k) => (stock[k] || 0) > 0),
    list = (b.slot === 0 && held.length ? held : want).slice(0, b.heat > 2 ? 3 : 2)
  const items = list
    .map((k) => {
      const n = amount(k, b.heat, b.rng)
      return { k, n: b.slot === 0 && stock[k] ? Math.min(n, stock[k]) : n, unit: unitOf(k) }
    })
    .filter((i) => i.n > 0)
  if (!items.length) return null
  // the goods are in your store at home, so every order starts there: harvest what is short, load the van, ride
  const short = items.some((i) => (stock[i.k] || 0) < i.n),
    stages = [],
    toHome = b.here.id !== b.home.id ? go(b, b.here, b.home) : { stages: [], s: 0, m: 0 }
  stages.push(...toHome.stages, st(b.home, 'gather', { items, short }, b.home.board, 10))
  const g = go(b, b.home, b.at),
    worth = items.reduce((a, i) => a + i.n * (PRICE[i.k] || 50), 0)
  stages.push(...g.stages, st(b.at, 'sell', { items, buyer: b.rng.pick(BUYERS), worth }, b.at.haat, 10))
  return {
    stages,
    s: toHome.s + g.s + (short ? 150 : 20) + 30,
    metres: toHome.m + g.m,
    items,
    worth,
    timed: true,
    p: { items, buyer: stages.at(-1)!.p.buyer, worth },
  }
}
/** Carry a neighbour's load on your van to a haat. Close passes pay. */
function van(b: Builder) {
  const from = b.here,
    l = b.rng.weighted(
      from.links.filter(
        ([id, m]) =>
          b.sites[id].haat &&
          m >= LIMITS.minLegM &&
          m <= LIMITS.maxDriveM &&
          (b.loose || !b.ctx.recent.sites.includes(id)),
      ),
      ([id, m]) => 1 / (400 + m),
    )
  if (!l) return null
  const to = b.sites[l[0]],
    kg = b.rng.int(6, 12) * 20,
    what = b.rng.pick([
      'sacks of rice',
      'jute bales',
      'crates of eggs',
      'baskets of brinjal',
      'golpata thatch',
      'bags of khoil',
    ])
  return {
    at: to,
    stages: [
      st(from, 'load', { kg, what }),
      st(to, 'drive', { m: l[1], kg }),
      st(to, 'unload', { kg, what }, to.haat, 10),
    ],
    s: l[1] / (PACE.van * 0.85) + 40,
    metres: l[1],
    kg,
    timed: b.rng.chance(0.5),
    p: { kg, what, to: to.en },
  }
}
/** Climb a neighbour's palms and bring down what is ready. Green dab sell for their water, brown narkel for the flesh. Young ones stay. */
function dab(b: Builder) {
  const g = go(b),
    s = b.at,
    k = Math.min(s.grove.palms.length, b.rng.int(3, 4) + (b.heat > 2.2 ? 2 : 0)),
    palms = b.rng.shuffle(s.grove.palms.map((_: unknown, i: number) => i) as number[]).slice(0, k),
    dab_ = b.rng.int(2, 4) * k,
    nar = b.rng.int(0, 2) * Math.ceil(k / 2)
  return {
    stages: [
      ...g.stages,
      st(s, 'climb', { palms, dab: dab_, narkel: nar }, s.grove.at, 26),
      st(s, 'deliver', { dab: dab_, narkel: nar }),
    ],
    s: g.s + k * 55 + 20,
    metres: g.m,
    pieces: dab_ + nar,
    timed: b.min > 9 * 60,
    p: { palms: k, dab: dab_, narkel: nar },
  }
}
/** Cast a net in a neighbour's pond: bring in the weight asked, and put the small ones back. */
function pond(b: Builder) {
  const g = go(b),
    s = b.at,
    kg = Math.round((6 + 4 * b.heat) * b.rng.range(0.85, 1.2))
  return {
    stages: [
      ...g.stages,
      st(s, 'cast', { kg, w: s.pond.w, d: s.pond.d }, s.pond.ghat, 6),
      st(s, 'deliver', { kg }),
    ],
    s: g.s + 60 + kg * 9,
    metres: g.m,
    kg,
    p: { kg },
  }
}
/** Walk a farmer's ducks home from the beel before dark. They follow you if you walk; they scatter if you run. */
function hash(b: Builder) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(12, 18) + Math.round(b.heat * 4)
  return {
    stages: [
      ...g.stages,
      st(s, 'herd', { n, m: s.flock.m, from: s.flock.beel, to: s.flock.pen }, s.flock.beel, 12),
      st(s, 'deliver', { n }, s.flock.pen, 6),
    ],
    s: g.s + s.flock.m / 1.1 + 70,
    metres: g.m + s.flock.m,
    birds: n,
    p: { n },
  }
}
/** Tonight: a farmer's beds are losing to snails. Carry fireflies from the corners where they gather to his beds, so they breed there. */
function jonaki(b: Builder) {
  const g = go(b),
    s = b.at,
    n = Math.round((14 + 7 * b.heat) * b.rng.range(0.9, 1.15)),
    beds = b.rng.int(3, 6)
  return {
    night: true,
    stages: [
      ...g.stages,
      st(
        s,
        'jonaki',
        { n, beds, corners: s.field.fireflies.length, pattern: s.jonaki?.pattern || 'double' },
        s.field.at,
        50,
      ),
      st(s, 'deliver', { n }),
    ],
    s: g.s + 110 + n * 6,
    metres: g.m,
    flies: n,
    p: { n, beds },
  }
}
/** Winter. Shave the cut and hang a pot on each date palm at dusk; take them down at dawn before the sun sours the sap; boil it into gur. */
function gachhi(b: Builder) {
  const g = go(b),
    s = b.at,
    k = Math.min(s.field.dates.length, 3 + Math.round(b.heat / 1.5)),
    palms = b.rng.shuffle(s.field.dates.map((_: unknown, i: number) => i) as number[]).slice(0, k)
  return {
    overnight: true,
    stages: [
      ...g.stages,
      st(s, 'pots', { palms }, s.field.dates[palms[0]], 30),
      st(s, 'sleep', {}),
      st(s, 'collect', { palms }, s.field.dates[palms[0]], 30),
      st(s, 'boil', { palms: k }, s.board, 8),
    ],
    s: g.s + k * 70 + 60,
    metres: g.m,
    p: { palms: k },
  }
}
/** Big. A breach in the bandh at a moving place. Gather a crew: while they are with you they pass sacks hand to hand. */
function bandh(b: Builder) {
  const g = go(b),
    s = b.at,
    crew = Math.min(LIMITS.crewMax, b.rng.int(4, 6) + Math.round(b.heat / 1.5)),
    area = +(BANDH.area[0] + (BANDH.area[1] - BANDH.area[0]) * Math.min(1, (b.heat - 0.6) / 3)).toFixed(1),
    holdS = Math.round(BANDH.holdS[0] + (BANDH.holdS[1] - BANDH.holdS[0]) * Math.min(1, b.heat / 4)),
    B_ = s.bandh
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n: crew, who: 'crew' }, B_.pit, 10),
      st(s, 'hold', { area, holdS, ducks: BANDH.ducks, gher: B_.gher, high: B_.high }, B_.breach, 60),
      st(s, 'deliver', { who: 'crew', n: crew }, s.board),
    ],
    s: g.s + holdS + 60,
    metres: g.m,
    crew,
    p: { crew, area, holdS },
  }
}
/** Big. Pull a seine net through a big pond with a crew, then sort: keep the big, put the small back. */
function ber(b: Builder) {
  const g = go(b),
    s = b.at,
    crew = b.rng.int(4, 6),
    sweepS = Math.round(BER.sweepS[0] + (BER.sweepS[1] - BER.sweepS[0]) * Math.min(1, b.heat / 4)),
    kg = Math.round(40 + 18 * b.heat)
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n: crew, who: 'crew' }, s.pond.ghat, 10),
      st(s, 'sweep', { sweepS, kg, w: s.pond.w, d: s.pond.d }, s.pond.at, 40),
      st(s, 'sort', { sortS: BER.sortS }, s.pond.ghat, 8),
      st(s, 'deliver', { who: 'crew', n: crew }, s.board),
    ],
    s: g.s + sweepS + BER.sortS + 60,
    metres: g.m,
    crew,
    kg,
    p: { crew, kg },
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
  season: Season,
  at: Place,
): Job | null {
  const twists: string[] = []
  let room = heat - 1 + (TYPES[type].big ? 0.5 : 0)
  for (let i = 0; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return twists.includes(q) ||
        T.cost > room ||
        (q === 'haatday' && !((d.at || at).haatDays || []).includes(weekday(ctx.day || 0))) ||
        !T.only.includes(type) ||
        (T.seasons && !T.seasons.includes(season)) ||
        CLASH.some((c) => c.includes(q) && twists.some((m) => c.includes(m)))
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const place = d.at || at,
    expectedS = Math.round(d.s + d.stages.length * PACE.dwellS),
    timed = d.timed
  if (expectedS > LIMITS.maxJobS) return null
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.15 * heat),
    round = (v: number, q: number) => Math.round(v / q) * q,
    big = !!TYPES[type].big
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    big,
    site: place.id,
    area: place.key,
    season,
    night: !!d.night || twists.includes('night'),
    overnight: !!d.overnight,
    stages: d.stages,
    metres: Math.round(d.metres),
    crew: d.crew || 0,
    kg: d.kg || 0,
    items: d.items || null,
    twists,
    heat: +heat.toFixed(2),
    expectedS,
    timeLimitS: timed ? Math.ceil(expectedS * slack) : null,
    pay: Math.max(
      PAY.round,
      round((expectedS / 60) * PAY.perMinute * (1 + PAY.heatBonus * heat) * (big ? PAY.bigX : 1), PAY.round),
    ),
    score: Math.round(
      (expectedS / 60) * SCORE.perMinute * (1 + SCORE.heatBonus * heat) * (big ? PAY.bigX : 1),
    ),
    p: { at: place.en, ...d.p },
  }
}
/** So no place is ever empty: carry a load to the nearest haat, whatever was seen lately. */
function fallback(sites: Place[], ctx: Context, base: string, slot: number, heat: number, season: Season) {
  const here = sites[ctx.siteId],
    [id, m] = here.links.find(([i]) => sites[i].haat) || here.links[0],
    to = sites[id],
    far = m > LIMITS.maxDriveM
  const j = finish(
    ctx,
    makeRng(`${base}:${slot}:last`),
    'van',
    {
      at: to,
      stages: [
        st(here, 'load', { kg: 120, what: 'sacks of rice' }),
        st(to, far ? 'transfer' : 'drive', { m, kg: 120 }),
        st(to, 'unload', { kg: 120, what: 'sacks of rice' }, to.haat || to.board, 10),
      ],
      s: far ? PACE.transferS + 40 : m / PACE.van + 40,
      metres: far ? 0 : m,
      kg: 120,
      p: { kg: 120, what: 'sacks of rice', to: to.en },
    },
    heat,
    slot,
    base,
    season,
    to,
  )
  if (!j) throw new Error(`no job at all from ${here.en}`) // the bot test proves this never happens
  return j
}
