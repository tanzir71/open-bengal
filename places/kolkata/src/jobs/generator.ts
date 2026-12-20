import type { Run, Day, Plan, Person } from './types'
import type { Dish } from './kitchen'
import type { City, Pitch } from '../world'
// Endless days. Pure: the same inputs always give the same day. No Three.js, no page, no clock, no Math.random.
// Seed + day number decide the weather, the market, what is going on in town and the three plans on the board, so a resumed run meets the same day.
import { makeRng } from './rng'
import {
  CAPACITY,
  DAY,
  DISH,
  DISTRICT,
  GAS,
  HEAT,
  NAME,
  PRICE,
  REASON,
  SEASON,
  SEASONS,
  SHOP,
  START,
  STOCK,
  blockOf,
} from '../tuning'
export const monthOf = (d: number) => Math.floor(d / DAY.perMonth),
  seasonOf = (run: Run, d = run.day) => SEASONS[(SEASONS.indexOf(run.season) + monthOf(d)) % 4]
/** Things that happen in a day. where: districts it suits. fx: crowd by block, or a flag the game reads. From: first day it may appear. */
export const TWISTS: Record<
  string,
  {
    w: number
    from: number
    where: string[] | null
    crowd?: number[]
    reason?: string
    not?: string[]
    only?: string[]
    flag?: string
    market?: Record<string, number>
  }
> = {
  match: { w: 3, from: 2, where: ['maidan', 'esplanade'], crowd: [1, 1, 2, 2.3, 1.2], reason: 'event' },
  exam: { w: 3, from: 0, where: ['college', 'hazra'], crowd: [1.2, 1.7, 1.5, 1, 1], not: ['puja'] },
  sale: {
    w: 3,
    from: 1,
    where: ['gariahat', 'hatibagan', 'esplanade'],
    crowd: [1, 1.2, 1.5, 1.6, 1],
    reason: 'event',
  },
  tram: {
    w: 2,
    from: 1,
    where: ['college', 'hatibagan', 'shyambazar', 'esplanade', 'gariahat'],
    crowd: [1, 1.25, 1.35, 1.25, 1],
  },
  dark: { w: 2, from: 3, where: null, crowd: [1, 1, 1, 1, 1], flag: 'dark', not: ['winter'] },
  round: { w: 3, from: 3, where: null, flag: 'round' },
  rival: { w: 3, from: 4, where: null, flag: 'rival' },
  onion: { w: 2, from: 2, where: null, market: { veg: 1.8 } },
  eggs: { w: 2, from: 2, where: null, market: { eggs: 1.5 } },
  change: { w: 2, from: 1, where: null, flag: 'change' },
  flood: {
    w: 4,
    from: 2,
    where: ['college', 'burrabazar', 'camac', 'park', 'gariahat'],
    crowd: [0.6, 0.6, 0.6, 0.7, 0.7],
    flag: 'flood',
    only: ['monsoon'],
  },
}
/** The big ones. They move round the city and do not come back soon. order: plates by a fixed hour. lend: what comes with the job. */
export const BIG: Record<
  string,
  {
    w: number
    name: string
    at: string[]
    hours: number[]
    crowd?: number
    purse?: number
    only?: string[]
    order?: { dish: Dish; n: [number, number]; by: number }
  }
> = {
  match_night: {
    w: 3,
    name: 'Match night',
    at: ['maidan', 'esplanade'],
    hours: [16, 23],
    crowd: 2.0,
    purse: 0.1,
  },
  puja_night: {
    w: 9,
    name: 'Puja night',
    at: ['hatibagan', 'shyambazar', 'gariahat', 'hazra', 'lakes', 'college'],
    hours: [18, 25],
    crowd: 2.2,
    purse: 0.12,
    only: ['puja'],
  },
  office_lunch: {
    w: 3,
    name: 'Office lunch order',
    at: ['bbdbagh', 'camac', 'park'],
    hours: [10, 15],
    order: { dish: 'roll', n: [32, 46], by: 13 },
  },
  film_crew: {
    w: 2,
    name: 'Night shoot',
    at: ['park', 'shyambazar', 'princep', 'howrah', 'college'],
    hours: [19, 25],
    order: { dish: 'chow', n: [30, 44], by: 23 },
  },
  wedding: {
    w: 3,
    name: 'Wedding house',
    at: ['hazra', 'gariahat', 'shyambazar', 'burrabazar'],
    hours: [17, 23],
    order: { dish: 'bhaji', n: [36, 54], by: 21 },
    only: ['winter', 'summer'],
  },
  market_dawn: {
    w: 2,
    name: 'Loaders at dawn',
    at: ['sealdah', 'burrabazar', 'howrah'],
    hours: [6, 12],
    crowd: 1.9,
    purse: 0,
  },
  book_fair: {
    w: 4,
    name: 'Book fair week',
    at: ['college', 'maidan'],
    hours: [12, 21],
    crowd: 1.8,
    purse: 0.05,
    only: ['winter'],
  },
  rain_shelter: {
    w: 4,
    name: 'Station in the rain',
    at: ['howrah', 'sealdah'],
    hours: [15, 23],
    crowd: 1.7,
    purse: 0.15,
    only: ['monsoon'],
  },
  river_fest: {
    w: 2,
    name: 'Evening on the ghat',
    at: ['princep', 'lakes'],
    hours: [16, 23],
    crowd: 2.0,
    purse: 0.12,
  },
  late_taxis: {
    w: 2,
    name: 'Taxi drivers, all night',
    at: ['park', 'howrah', 'sealdah'],
    hours: [19, 25],
    crowd: 1.6,
    purse: 0.05,
  },
}
const pickSite = (city: City, rng: ReturnType<typeof makeRng>, id: string) =>
  rng.pick(city.pitches.filter((p) => p.district === id))

/** Weather, market prices and what is on. The same for the whole city. */
export function makeDay(_city: City, run: Run, d = run.day) {
  const rng = makeRng(`${run.seed}:day:${d}`),
    season = seasonOf(run, d),
    S = SEASON[season],
    weekend = d % 2 === 1,
    sky = rng.weighted(Object.keys(S.sky), (k) => (d === 0 ? +(k === 'clear') : S.sky[k]))!
  const wet =
    (
      {
        rain: rng.pick([
          [3, 4],
          [2, 3],
          [1, 2, 3],
          [2, 3, 4],
        ]),
        drizzle: [rng.int(1, 3)],
        storm: [rng.int(2, 3)],
      } as Record<string, number[]>
    )[sky] || []
  const market = Object.fromEntries(Object.keys(STOCK).map((k) => [k, +rng.range(...SHOP.swing).toFixed(2)])),
    on: Day['on'] = [],
    heat = HEAT.at(d) * ((d + 1) % HEAT.breatherEvery === 0 ? 0.6 : 1)
  let room = heat
  for (let i = 0; i < 3 && room > 0.5; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return d < T.from ||
        on.some((o) => o.id === q) ||
        (T.only && !T.only.includes(season)) ||
        T.not?.includes(season) ||
        (q === 'flood' && sky !== 'rain')
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.22)) break
    const T = TWISTS[k],
      at = T.where ? rng.pick(T.where) : null
    on.push({ id: k, at, hour: k === 'round' ? rng.int(13, 20) : k === 'dark' ? rng.int(18, 20) : null })
    for (const [m, x] of Object.entries(T.market || {})) market[m] = +(market[m] * x).toFixed(2)
    room -= 0.9
  }
  return {
    day: d,
    month: monthOf(d),
    inMonth: d % DAY.perMonth,
    season,
    weekend,
    sky,
    wet,
    market,
    on,
    heat: +heat.toFixed(2),
  }
}
/** Customers an hour at this place and hour, before the player's own choices. extra: a plan's own crowd. */
export function crowdAt(day: Day, district: string, h: number, extra = 1) {
  const D = DISTRICT[district],
    b = blockOf(h)
  if (b < 0) return 0
  let c =
    D.crowd[b] *
    SEASON[day.season].crowd[b] *
    (day.weekend ? (['bbdbagh', 'college', 'burrabazar'].includes(district) ? 0.55 : 1.15) : 1) *
    (1 - 0.05 * D.stalls)
  for (const o of day.on) {
    const T = TWISTS[o.id]
    if (o.at === district && T.crowd) c *= T.crowd[b]
  }
  if (day.wet.includes(b)) c *= day.sky === 'drizzle' ? 0.85 : 0.55
  if (day.sky === 'hot' && b === 1) c *= 0.8
  return c * extra
}
/** Why people would pay more just now. Returns { total, why: [...] }. */
export function reasons(day: Day, run: Run, district: string, h: number, left = 99, plan?: Plan | null) {
  const why = [],
    b = blockOf(h)
  if (day.wet.includes(b) && run.own.includes('tarp')) why.push('rain')
  if (h >= 21) why.push('late')
  if (h < 8) why.push('early')
  const dk = day.on.find((o) => o.id === 'dark')
  if (dk && h >= dk.hour! && h < dk.hour! + 2 && run.own.includes('lamp')) why.push('dark')
  if (
    (plan?.big && BIG[plan.type]?.purse) ||
    day.on.some((o) => o.at === district && TWISTS[o.id].reason === 'event')
  )
    why.push('event')
  if (DISTRICT[district].stalls < 2 && h >= 19) why.push('alone')
  if (left <= 8) why.push('lastFew')
  return {
    why,
    total: Math.min(
      PRICE.reasonCap,
      why.reduce((n, w) => n + REASON[w], 0),
    ),
  }
}
/** How the player's own choices change the crowd: name, price, tarp, lamp, stools, a rival beside you. */
export function pull(day: Day, run: Run, district: string, h: number, price = 1) {
  const b = blockOf(h),
    n = run.name[district] ?? START.elsewhere
  let m = NAME.pull(n) * (price < 1 ? 1 + PRICE.cheapPull * (1 - price) * 1.6 : 1)
  if (day.wet.includes(b) && run.own.includes('tarp')) m *= 1.45
  if (h >= 18 && run.own.includes('lamp')) m *= 1.1
  if (run.own.includes('stools')) m *= 1.08
  if (day.on.some((o) => o.id === 'rival') && b >= 2) m *= price > 1 ? 0.68 : 0.82
  const dk = day.on.find((o) => o.id === 'dark')
  if (dk && h >= dk.hour! && h < dk.hour! + 2) m *= run.own.includes('lamp') ? 1.5 : 0.45
  return m
}
/** Everyone who comes in one hour, always the same for the same seed. u decides who still comes when the crowd is thinner: keep those with u < rate / cap. */
export function arrivals(run: Run, day: Day, pitch: Pitch, h: number) {
  const D = DISTRICT[pitch.district],
    rng = makeRng(`${run.seed}:${day.day}:${pitch.id}:${h}`),
    cap = 30,
    out: Person[] = [],
    taste = D.taste
  for (let i = 0; i < cap; i++) {
    const r = rng.next(),
      dish = r < taste[0] ? 'roll' : r < taste[0] + taste[1] ? 'chow' : 'bhaji',
      n = rng.weighted([1, 2, 3, 4], (q) => [62, 26, 8, 4][q - 1])!
    out.push({
      id: `${h}.${i}`,
      u: i / cap + rng.next() / cap,
      at: rng.next() * DAY.hourS,
      who: rng.pick(D.who),
      dish,
      n,
      chicken: dish !== 'bhaji' && rng.chance(0.26 * D.purse),
      ceiling: D.purse * (PRICE.floor + PRICE.spread * rng.next()),
      patienceS: rng.range(28, 60),
      pays: rng.weighted(
        ['exact', 'qr', 'note'] as ('exact' | 'qr' | 'note')[],
        (q) => ({ exact: 5, qr: 4, note: 1.6 })[q],
      )!,
      odd: rng.next(),
    })
  }
  return out.sort((a, b) => a.at - b.at)
}
/** Will this person buy at this price? price is the board multiplier for the dish. */
export const buys = (c: Person, price: number, reason: number) => price <= c.ceiling * (1 + reason)

// ---------------------------------------------------------------- plans for the day
const hoursOf = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)
export const capacity = (run: Run, helper: boolean) =>
  CAPACITY.perHour +
  (run.own.includes('burner') ? CAPACITY.secondBurner : 0) +
  (run.own.includes('tawa') ? CAPACITY.bigTawa : 0) +
  (helper ? CAPACITY.helper : 0)
/** What a steady hand would take home from a plan: the number on the card. Not a promise. */
export function estimate(_city: City | null, run: Run, day: Day, plan: Plan) {
  let take = 0,
    plates = 0
  const cap = capacity(run, plan.lend === 'helper' || run.helper),
    avg = (d: string) => {
      const t = DISTRICT[d].taste,
        net = (k: Dish) =>
          DISH[k].price -
          Object.entries(DISH[k].uses).reduce((n, [i, q]) => n + STOCK[i].cost * day.market[i] * q, 0)
      return t[0] * net('roll') + t[1] * net('chow') + t[2] * net('bhaji') + 3
    }
  for (const h of hoursOf(plan.hours[0], plan.hours[1])) {
    const want = Math.min(
      crowdAt(day, plan.district, h, plan.crowd || 1) * pull(day, run, plan.district, h) * 0.86 * 1.54,
      cap * 1.24,
    )
    plates += want
    take += want * avg(plan.district)
  }
  if (plan.order) {
    take = take * 0.45 + plan.order.pay * 0.55
    plates = plates * 0.45 + plan.order.n
  }
  const gas = (((plan.hours[1] - plan.hours[0]) * GAS.idlePerHour + plates * 0.65) * GAS.refill) / 100
  return { take: Math.max(0, Math.round((take * 0.9 - gas) / 10) * 10), plates: Math.round(plates) }
}
/** The shopping list that suits a plan, a little short on purpose: running out is a choice the player gets to make. */
export function shopping(run: Run, day: Day, plan: Plan) {
  const est = estimate(null, run, day, plan).plates,
    t = DISTRICT[plan.district].taste,
    q = { roll: est * t[0], chow: est * t[1], bhaji: est * t[2] }
  if (plan.order) q[plan.order.dish] = (q[plan.order.dish] || 0) * 0.5 + plan.order.n
  const need: Record<string, number> = {}
  for (const [k, n] of Object.entries(q))
    for (const [i, u] of Object.entries(DISH[k as Dish].uses)) need[i] = (need[i] || 0) + n * u
  need.chicken = (q.roll + q.chow) * 0.24
  return Object.fromEntries(
    Object.entries(need).map(([i, n]) => [i, Math.max(0, Math.ceil(n * 1.0 - (run.stock[i] || 0)))]),
  )
}
/** Three plans on the tea stall's board: calm is always your own spot. Nobody has to take one: the whole city is open. */
export function makePlans(city: City, run: Run, d = run.day) {
  const day = makeDay(city, run, d),
    home = city.pitches[run.home],
    out: Plan[] = []
  const add = (p: Plan) => {
    p.id = `${run.seed}:${d}:${p.slot}`
    p.est = estimate(city, run, day, p)
    out.push(p)
  }
  const peak = (id: string) => {
    let best = null
    for (let a = 8; a <= 18; a++) {
      const s = hoursOf(a, a + 5).reduce((n, h) => n + crowdAt(day, id, h), 0)
      if (!best || s > best[1]) best = [a, s]
    }
    return [best![0], best![0] + 5]
  }
  add({
    slot: 0,
    type: 'home',
    big: false,
    district: home.district,
    pitch: home.id,
    hours: peak(home.district),
  })
  {
    const rng = makeRng(`${run.seed}:${d}:fair`),
      seen = run.recent.districts,
      lively = day.on.filter((o) => o.at && o.at !== home.district && TWISTS[o.id].crowd && o.id !== 'flood')
    const id =
      lively.length && rng.chance(0.75)
        ? rng.pick(lively).at!
        : rng.weighted(
            Object.keys(DISTRICT).filter((k) => k !== home.district && !seen.includes(k)),
            (k) => {
              const [a, b] = peak(k)
              return hoursOf(a, b).reduce((n, h) => n + crowdAt(day, k, h), 0) ** 2
            },
          )!
    const p = pickSite(city, rng, id)
    add({
      slot: 1,
      type: 'away',
      big: false,
      district: id,
      pitch: p.id,
      hours: peak(id),
      tip: day.on.find((o) => o.at === id)?.id || null,
    })
  }
  {
    const rng = makeRng(`${run.seed}:${d}:bold`)
    let k = null
    for (let t = 0; t < 30 && !k; t++)
      k = rng.weighted(Object.keys(BIG), (q) =>
        BIG[q].only && !BIG[q].only.includes(day.season)
          ? 0
          : run.recent.big.includes(q) && t < 12
            ? 0
            : BIG[q].w,
      )
    const B = BIG[k!],
      place = rng.weighted(B.at, (id) => (run.recent.districts.includes(id) ? 0.25 : 1))!,
      p = pickSite(city, rng, place),
      plan: Plan = {
        slot: 2,
        type: k!,
        big: true,
        district: place,
        pitch: p.id,
        hours: [...B.hours],
        crowd: B.crowd || 1,
        lend: 'helper',
      }
    if (B.order) {
      const n = Math.round(rng.int(...B.order.n) * Math.min(1.35, 0.8 + 0.14 * day.heat)),
        unit = DISH[B.order.dish].price * 1.12
      plan.order = { dish: B.order.dish, n, by: B.order.by, pay: Math.round((n * unit) / 10) * 10 }
    }
    add(plan)
  }
  return { day, plans: out }
}
