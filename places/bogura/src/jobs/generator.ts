import type { Pitch, Town } from '../world'
import type { Pot } from './bhar'
import type { Customer, Day, Kind, Plan, Run, Size } from './types'
// Endless days. Pure: the same inputs always give the same day. No Three.js, no page, no clock, no Math.random.
// Seed + day number decide the weather, the milk, the pots, what is on in town and the three plans on the tea stall's board, so a resumed run meets the same days.
import {
  COST,
  DAY,
  DEMAND,
  DISTRICT,
  HEAT,
  KARAI,
  KIND,
  MILK,
  MOVE,
  NAME,
  PRICE,
  RAMADAN,
  REASON,
  SEASON,
  SEASONS,
  SIZE,
  SOUR,
  START,
  blockOf,
} from '../tuning'
import { makeRng } from './rng'
export const monthOf = (d: number) => Math.floor(d / DAY.perMonth)
/** Ramadan is a month of its own: month RAMADAN.first, then every RAMADAN.every months, one month earlier each time. */
export const isRamadan = (m: number) => m >= RAMADAN.first && (m - RAMADAN.first) % (RAMADAN.every - 1) === 0
export const seasonOf = (run: Run, d = run.day) => SEASONS[(SEASONS.indexOf(run.season) + monthOf(d)) % 4]
/** Things that happen in a day. where: districts it suits. From: first day it may appear. */
export const TWISTS: Record<
  string,
  {
    w: number
    from: number
    where: string[] | null
    crowd?: number[]
    not?: string[]
    flag?: string
    seasons?: string[]
    reason?: string
  }
> = {
  exam: {
    w: 3,
    from: 0,
    where: ['college', 'kalitola', 'uposhohor'],
    crowd: [1.2, 1.7, 1.6, 1, 1],
    not: ['ramadan'],
  },
  haat: { w: 3, from: 1, where: ['rajabazar', 'fatehali', 'uposhohor'], crowd: [1.6, 1.5, 1.1, 1, 1] },
  trains: { w: 3, from: 1, where: ['station', 'tinmatha'], crowd: [1.5, 1.2, 1.4, 1.3, 1.2], flag: 'gate' },
  coaches: { w: 3, from: 1, where: ['charmatha', 'thanthania'], crowd: [1.1, 1.3, 1.3, 1.5, 1.6] },
  wedding: {
    w: 2,
    from: 2,
    where: ['jaleshwaritola', 'nawabbari', 'uposhohor'],
    crowd: [1, 1.3, 1.5, 1.2, 1],
    reason: 'festival',
    seasons: ['winter', 'spring'],
  },
  watered: { w: 2, from: 3, where: null, flag: 'watered' },
  shortmilk: { w: 2, from: 2, where: null, flag: 'shortmilk' },
  potsdear: { w: 2, from: 2, where: null, flag: 'potsdear' },
  rival: {
    w: 3,
    from: 4,
    where: ['charmatha', 'thanthania', 'station', 'tinmatha', 'satmatha'],
    flag: 'rival',
  },
  round: { w: 2, from: 3, where: ['fatehali', 'rajabazar', 'satmatha', 'nawabbari'], flag: 'round' },
  dogs: { w: 2, from: 1, where: ['sutrapur', 'chelopara', 'malotinagar', 'kalitola'], flag: 'dogs' },
  crows: { w: 2, from: 1, where: ['fatehali', 'rajabazar', 'station'], flag: 'crows' },
  dug: {
    w: 2,
    from: 2,
    where: ['satmatha', 'kalitola', 'college', 'sutrapur', 'jaleshwaritola'],
    flag: 'dug',
    crowd: [0.85, 0.85, 0.85, 0.85, 0.85],
  },
}
/** The big ones. They move round the town and out of it, and do not come back soon. order: pots by an hour. far: a place off the map, reached by a transfer. */
export const BIG: Record<
  string,
  {
    name: string
    w: number
    like?: string
    far?: string[]
    at?: string[]
    hours: number[]
    order?: { kind: Kind; size: Size; n: [number, number]; by: number; pay: number; tied?: boolean }
    seasons?: string[]
    only?: string[]
    not?: string[]
    crowd?: number
    travel?: number
    purse?: number
    sellers?: number
    sizes?: number[]
    eid?: boolean
  }
> = {
  wedding: {
    w: 4,
    name: 'Wedding order',
    like: 'sutrapur',
    far: ['kahalu', 'gabtali', 'shajahanpur', 'shibganj'],
    hours: [6, 13],
    order: { kind: 'lal', size: 'hari', n: [30, 64], by: 12, pay: 1.12 },
    seasons: ['winter', 'spring'],
  },
  sherpur: {
    w: 3,
    name: 'Highway at Sherpur',
    like: 'tinmatha',
    far: ['sherpur'],
    hours: [8, 16],
    crowd: 2.2,
    travel: 0.85,
    purse: 0.1,
    sellers: 6,
  },
  mela: {
    w: 3,
    name: 'Mela at Mohasthan',
    like: 'uposhohor',
    far: ['mohasthan'],
    hours: [10, 18],
    crowd: 2.4,
    purse: 0.08,
    sizes: [0.6, 0.35, 0.05],
    seasons: ['spring', 'winter'],
  },
  coach: {
    w: 3,
    name: 'Night coach to Dhaka',
    at: ['charmatha', 'thanthania'],
    hours: [14, 21],
    order: { kind: 'lal', size: 'sora', tied: true, n: [24, 48], by: 20, pay: 1.05 },
  },
  iftar: {
    w: 9,
    name: 'Iftar order',
    at: ['thanthania', 'fatehali', 'satmatha'],
    hours: [11, 17],
    order: { kind: 'tok', size: 'sora', n: [30, 60], by: 16, pay: 1.1 },
    only: ['ramadan'],
  },
  eid: { w: 30, name: 'Eid morning', at: ['sutrapur'], hours: [6, 12], crowd: 2.7, purse: 0.15, eid: true },
  college: {
    w: 2,
    name: 'College function',
    at: ['college'],
    hours: [8, 14],
    order: { kind: 'shada', size: 'cup', n: [90, 170], by: 13, pay: 1.0 },
    not: ['ramadan'],
  },
  puja: {
    w: 4,
    name: 'Puja evenings',
    at: ['kalitola', 'chelopara', 'jaleshwaritola'],
    hours: [14, 21],
    crowd: 2.0,
    purse: 0.1,
    seasons: ['monsoon'],
  },
  trains: {
    w: 2,
    name: 'Every train in',
    at: ['station'],
    hours: [6, 14],
    crowd: 1.9,
    travel: 0.7,
    purse: 0.05,
  },
  doirow: {
    w: 2,
    name: 'Doi row short',
    at: ['tinmatha'],
    hours: [6, 11],
    order: { kind: 'lal', size: 'sora', n: [24, 40], by: 10, pay: 0.8 },
  },
}
/** Places off the map, for the transfer. km from Satmatha, and how you get there. Coordinates are real, for a larger map later. */
export const FAR: Record<
  string,
  {
    name: string
    bn: string
    km: number
    by: 'bus' | 'cng' | 'van'
    hours: number
    lon: number
    lat: number
    scene: string
  }
> = {
  sherpur: {
    name: 'Sherpur',
    bn: 'শেরপুর',
    km: 24,
    by: 'bus',
    hours: 1.5,
    lon: 89.4203,
    lat: 24.6649,
    scene: 'highway',
  },
  mohasthan: {
    name: 'Mohasthan',
    bn: 'মহাস্থান',
    km: 13,
    by: 'cng',
    hours: 1,
    lon: 89.3452,
    lat: 24.9506,
    scene: 'mela',
  },
  kahalu: {
    name: 'Kahalu',
    bn: 'কাহালু',
    km: 18,
    by: 'van',
    hours: 1.5,
    lon: 89.2569,
    lat: 24.8517,
    scene: 'village',
  },
  gabtali: {
    name: 'Gabtali',
    bn: 'গাবতলী',
    km: 9,
    by: 'van',
    hours: 1,
    lon: 89.4513,
    lat: 24.877,
    scene: 'village',
  },
  shajahanpur: {
    name: 'Shajahanpur',
    bn: 'শাজাহানপুর',
    km: 12,
    by: 'van',
    hours: 1,
    lon: 89.3912,
    lat: 24.7642,
    scene: 'village',
  },
  shibganj: {
    name: 'Shibganj',
    bn: 'শিবগঞ্জ',
    km: 21,
    by: 'van',
    hours: 1.5,
    lon: 89.3598,
    lat: 25.014,
    scene: 'village',
  },
}
/** Weather, milk, pots and what is on. The same for the whole town. */
export function makeDay(run: Run, d = run.day) {
  const rng = makeRng(`${run.seed}:day:${d}`),
    m = monthOf(d),
    ramadan = isRamadan(m),
    season = seasonOf(run, d),
    S = SEASON[season],
    sky = rng.weighted(Object.keys(S.sky), (k) => (d === 0 ? +(k === 'clear' || k === 'fog') : S.sky[k]))!
  const wet =
      (
        {
          rain: rng.pick([
            [2, 3],
            [1, 2],
            [2, 3, 4],
            [3, 4],
          ]),
          drizzle: [rng.int(1, 3)],
          storm: [rng.int(2, 4)],
        } as Record<string, number[]>
      )[sky] || [],
    eid = ramadan && d % DAY.perMonth === DAY.perMonth - 1
  const milk: Day['milk'] = {
      price: Math.round(
        MILK.price *
          MILK.season[season as keyof typeof MILK.season] *
          (ramadan ? MILK.ramadan : 1) *
          rng.range(0.95, 1.06),
      ),
      supply: rng.int(...MILK.supply) * 1 + 10 * Math.min(4, Math.floor(m / 2)),
    },
    pots = +rng.range(...COST.potSwing).toFixed(2)
  const on: Day['on'] = [],
    heat = HEAT.at(d) * ((d + 1) % HEAT.breatherEvery === 0 ? 0.6 : 1)
  let room = heat
  for (let i = 0; i < 3 && room > 0.5; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return d < T.from ||
        on.some((o) => o.id === q) ||
        (T.seasons && !T.seasons.includes(season)) ||
        (T.not?.includes('ramadan') && ramadan)
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.2)) break
    const T = TWISTS[k]
    on.push({
      id: k,
      at: T.where ? rng.pick(T.where) : null,
      hour: ['round', 'gate'].includes(k) || k === 'trains' ? rng.int(8, 15) : null,
    })
    room -= 0.9
  }
  if (on.some((o) => o.id === 'shortmilk')) milk.supply = Math.round(milk.supply * 0.7)
  if (on.some((o) => o.id === 'potsdear')) milk.potFactor = 1.4
  return {
    day: d,
    month: m,
    inMonth: d % DAY.perMonth,
    season,
    ramadan,
    eid,
    weekend: d % 2 === 1,
    sky,
    wet,
    milk,
    pots: pots * (milk.potFactor || 1),
    on,
    heat: +heat.toFixed(2),
    temp: SOUR.dayTemp[season as keyof typeof SOUR.dayTemp] + (sky === 'hot' ? 4 : 0) - (wet.length ? 3 : 0),
  }
}
/** Buyers an hour at this place and hour, before the player's own choices. extra: a plan's own crowd. */
export function crowdAt(day: Day, district: string, h: number, extra = 1) {
  const D = DISTRICT[district],
    b = blockOf(h)
  if (b < 0) return 0
  let c =
    D.crowd[b] *
    SEASON[day.season].crowd[b] *
    (day.ramadan ? RAMADAN.crowd[b] : 1) *
    (day.weekend ? (['college', 'rajabazar'].includes(district) ? 0.6 : 1.1) : 1) *
    (1 - 0.06 * D.sellers)
  for (const o of day.on) {
    const T = TWISTS[o.id]
    if (o.at === district && T.crowd) c *= T.crowd[b]
  }
  if (day.wet.includes(b)) c *= day.sky === 'drizzle' ? 0.85 : 0.5
  if (day.sky === 'hot' && b === 2) c *= 0.75
  return c * extra * DEMAND
}
/** What people here want: shares of shada, lal, tok, after the season and Ramadan. */
export const tasteAt = (day: Day, district: string) => {
  const t = DISTRICT[district].taste.map(
      (v, i) => v * SEASON[day.season].taste[i] * (day.ramadan ? RAMADAN.taste[i] : 1),
    ),
    s = t[0] + t[1] + t[2]
  return t.map((v) => v / s)
}
/** Why people would pay more just now. Returns { total, why: [...] }. */
export function reasons(
  day: Day,
  run: Run,
  district: string,
  h: number,
  left = 99,
  plan?: Plan,
  pot?: Pot | null,
) {
  const why: (keyof typeof REASON)[] = [],
    b = blockOf(h)
  if (day.wet.includes(b) && run.own.includes('umbrella')) why.push('rain')
  if (
    (plan?.big && BIG[plan.type]?.purse) ||
    day.eid ||
    day.on.some((o) => o.at === district && TWISTS[o.id].reason === 'festival')
  )
    why.push('festival')
  if (DISTRICT[district].travel > 0.3 || plan?.far) why.push('travel')
  if (left <= 4) why.push('lastFew')
  if (run.beej.line >= 21) why.push('oldBeej')
  if (pot?.state === 'firm') why.push('firm')
  if (DISTRICT[district].sellers === 0 || (h >= 18 && DISTRICT[district].sellers < 2)) why.push('alone')
  return {
    why,
    total: Math.min(
      PRICE.reasonCap,
      why.reduce((n, w) => n + REASON[w], 0),
    ),
  }
}
/** How the player's own choices change the crowd: name, price, the bell, the umbrella, a rival, the committee round. */
export function pull(day: Day, run: Run, district: string, h: number, price = 1) {
  const b = blockOf(h),
    n = run.name[district] ?? START.elsewhere
  let m = NAME.pull(n) * (price < 1 ? 1 + PRICE.cheapPull * (1 - price) * 1.6 : 1)
  if (run.own.includes('bell')) m *= 1.1
  if (day.wet.includes(b) && run.own.includes('umbrella')) m *= 1.4
  if (day.on.some((o) => o.id === 'rival' && o.at === district)) m *= price > 1 ? 0.66 : 0.82
  return m
}
/** Everyone who comes in one hour, always the same for the same seed. Keep those with u < rate / 30. want: kind, size and how many; tie: for a journey. */
export function arrivals(run: Run, day: Day, pitch: Pick<Pitch, 'id' | 'district'>, h: number, plan?: Plan) {
  const D = DISTRICT[pitch.district],
    rng = makeRng(`${run.seed}:${day.day}:${pitch.id}:${h}`),
    cap = 30,
    out: Customer[] = [],
    taste = tasteAt(day, pitch.district),
    sz = plan?.sizes || D.size,
    travel = plan?.travel ?? D.travel
  for (let i = 0; i < cap; i++) {
    const r = rng.next(),
      kind = r < taste[0] ? 'shada' : r < taste[0] + taste[1] ? 'lal' : 'tok',
      q = rng.next(),
      size = q < sz[0] ? 'cup' : q < sz[0] + sz[1] ? 'sora' : 'hari',
      n = rng.weighted([1, 2, 3, 4], (k) => (size === 'cup' ? [50, 30, 12, 8] : [70, 20, 7, 3])[k - 1])!
    out.push({
      id: `${h}.${i}`,
      u: i / cap + rng.next() / cap,
      at: rng.next() * DAY.hourS,
      who: rng.pick(D.who),
      kind,
      size,
      n,
      tie: rng.chance(travel),
      ceiling: D.purse * (PRICE.floor + PRICE.spread * rng.next()),
      patienceS: rng.range(22, 50),
      unsure: rng.chance(0.18),
      odd: rng.next(),
    })
  }
  return out.sort((a, b) => a.at - b.at)
}
/** Will this person buy at this price? price: the slate multiplier for the kind. tasted: they had a spoon. */
export const buys = (c: Customer, price: number, reason: number, tasted = false) =>
  price <= c.ceiling * (1 + reason + (tasted ? 0.15 : 0)) && (!c.unsure || tasted || c.odd < 0.5)
/** Price of one pot, before the slate. Turning doi goes for less; sour sells only at tok's price. */
export const potPrice = (pot: Pot) =>
  Math.round(
    (KIND[pot.state === 'sour' ? 'tok' : pot.kind].price *
      SIZE[pot.size].price *
      (pot.state === 'turning' ? 0.7 : pot.state === 'soft' ? 0.85 : pot.state === 'runny' ? 0.5 : 1)) /
      5,
  ) * 5
// ---------------------------------------------------------------- the plans on the board, chosen in the evening for tomorrow
const hoursOf = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)
const near = (town: Town, id: number, n: number) => {
  const p = town.pitches[id]
  return [...p.links]
    .sort((a, b) => a[1] - b[1])
    .map(([q, m]) => ({ id: q, m }))
    .filter(({ id: q }) => town.pitches[q].district !== p.district || q !== id)
    .slice(0, n)
}
/** The cost of a sora of each kind tonight: milk, sugar, wood and the pot. */
export const unitCost = (day: Day, kind: Kind) => {
  const L = 1 / KIND[kind].yieldPerL
  return Math.round(
    L * (day.milk.price + COST.woodPerL + (KIND[kind].sugar ? COST.sugarPerL * COST.sugarKg : 0)) +
      COST.pots.sora * day.pots,
  )
}
/** What a steady hand would take home: the number on the card. Not a promise. */
export function estimate(_town: Town, run: Run, day: Day, plan: Plan) {
  let take = 0,
    pots = 0
  const t = tasteAt(day, plan.district || 'satmatha'),
    net = (k: Kind) => (KIND[k].price - unitCost(day, k)) * 0.8,
    avg = t[0] * net('shada') + t[1] * net('lal') + t[2] * net('tok')
  const hours = hoursOf(...plan.hours).slice(0, plan.far ? -Math.ceil(FAR[plan.far].hours) : undefined)
  for (const h of hours) {
    const want = Math.min(
      crowdAt(day, plan.district || 'satmatha', h, plan.crowd || 1) *
        pull(day, run, plan.district || 'satmatha', h) *
        0.7,
      13,
    )
    pots += want
    take += want * avg
  }
  if (plan.order) {
    take = take * 0.35 + plan.order.pay * 0.6
    pots = pots * 0.35 + plan.order.n * SIZE[plan.order.size].sora
  }
  if (plan.far)
    take -=
      MOVE.transfer[
        (FAR[plan.far].by === 'van' ? 'vanHire' : FAR[plan.far].by) as keyof typeof MOVE.transfer
      ] * (plan.lend === 'van' ? 0 : 1)
  return { take: Math.max(0, Math.round(take / 10) * 10), pots: Math.round(pots) }
}
/** Tonight's batch for a plan: litres, the kinds and the pot sizes. A little short on purpose: running out is a choice. */
export function batchFor(town: Town, run: Run, day: Day, plan: Plan) {
  const est = estimate(town, run, day, plan).pots,
    t = tasteAt(day, plan.district || 'satmatha'),
    sizes = plan.sizes || DISTRICT[plan.district || 'satmatha'].size,
    kinds = { shada: t[0], lal: t[1], tok: t[2] }
  if (plan.order) {
    kinds[plan.order.kind] = (kinds[plan.order.kind] || 0) + 1.5
  }
  const total = Object.values(kinds).reduce((a, b) => a + b, 0),
    litres = Math.min(day.milk.supply, Math.max(20, Math.round(est / 0.75 / 10) * 10))
  const mix = plan.order
    ? {
        [plan.order.size]: Math.min(0.9, (plan.order.n * SIZE[plan.order.size].sora) / Math.max(1, est)),
        cup: sizes[0] * 0.3,
        hari: plan.order.size === 'hari' ? 0 : sizes[2] * 0.5,
      }
    : { cup: sizes[0] * 0.6, hari: sizes[2] * 0.6 }
  return {
    litres,
    kinds: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, +(v / total).toFixed(2)])),
    mix,
  }
}
/** Three plans on the tea stall's board for tomorrow: calm is always your own round. Nobody has to take one: the whole town is open. */
export function makePlans(town: Town, run: Run, d = run.day) {
  const day = makeDay(run, d),
    home = town.pitches[run.home],
    out: Plan[] = []
  const add = (draft: Partial<Plan>) => {
    const p = draft as Plan
    p.id = `${run.seed}:${d}:${p.slot}`
    p.est = estimate(town, run, day, p)
    p.batch = batchFor(town, run, day, p)
    out.push(p)
  }
  const peak = (id: string, len = 5): [number, number] => {
    let best = null
    for (let a = 6; a <= 21 - len; a++) {
      const s = hoursOf(a, a + len).reduce((n, h) => n + crowdAt(day, id, h), 0)
      if (!best || s > best[1]) best = [a, s]
    }
    return [best![0], best![0] + len]
  }
  {
    const route = [
      home.id,
      ...near(town, home.id, 8)
        .filter(({ id }) => town.pitches[id].district !== home.district)
        .slice(0, 3)
        .map((x) => x.id),
    ]
    add({
      slot: 0,
      type: 'round',
      big: false,
      district: home.district,
      pitch: home.id,
      route,
      hours: day.ramadan ? [12, 18] : [6, 12],
    })
  }
  {
    const rng = makeRng(`${run.seed}:${d}:fair`),
      seen = run.recent.districts,
      lively = day.on.filter((o) => o.at && o.at !== home.district && TWISTS[o.id].crowd && o.id !== 'dug')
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
    const ps = town.pitches.filter((p) => p.district === id),
      p = rng.pick(ps)
    add({
      slot: 1,
      type: 'busy',
      big: false,
      district: id,
      pitch: p.id,
      route: [p.id],
      hours: peak(id),
      tip: day.on.find((o) => o.at === id)?.id || null,
    })
  }
  {
    const rng = makeRng(`${run.seed}:${d}:bold`),
      tag = day.eid ? 'eid' : day.ramadan ? 'ramadan' : day.season
    let k = null
    for (let t = 0; t < 30 && !k; t++)
      k = rng.weighted(Object.keys(BIG), (q) => {
        const B = BIG[q]
        if (B.eid) return day.eid ? B.w : 0
        if (B.only && !B.only.includes(tag)) return 0
        if (B.seasons && !B.seasons.includes(day.season)) return 0
        if (B.not?.includes('ramadan') && day.ramadan) return 0
        return run.recent.big.includes(q) && t < 12
          ? 0
          : B.w * (q === 'wedding' ? SEASON[day.season].weddings : 1)
      })
    const B = BIG[k!],
      plan: Partial<Plan> = {
        slot: 2,
        type: k!,
        big: true,
        hours: [B.hours[0], B.hours[1]],
        crowd: B.crowd || 1,
        lend: 'helper',
        name: B.name,
        sizes: B.sizes,
        travel: B.travel,
      }
    if (B.far) {
      const f = rng.pick(B.far)
      Object.assign(plan, {
        far: f,
        district: B.like,
        pitch: null,
        route: [],
        lend: B.order ? 'van' : 'helper',
      })
    } else {
      const place = rng.weighted(B.at!, (id) => (run.recent.districts.includes(id) ? 0.25 : 1)),
        p = rng.pick(town.pitches.filter((q) => q.district === place))
      Object.assign(plan, { district: place, pitch: p.id, route: [p.id] })
    }
    if (B.order) {
      const most = Math.floor(
          (Math.min(day.milk.supply, KARAI.perChula * (run.own.includes('chula') ? 2 : 1)) *
            KIND[B.order.kind].yieldPerL *
            0.8) /
            SIZE[B.order.size].sora,
        ),
        n = Math.max(
          6,
          Math.min(most, Math.round(rng.int(...B.order.n) * Math.min(1.3, 0.8 + 0.14 * day.heat))),
        )
      plan.order = {
        kind: B.order.kind,
        size: B.order.size,
        tied: !!B.order.tied,
        n,
        by: B.order.by,
        pay: Math.round((n * KIND[B.order.kind].price * SIZE[B.order.size].price * B.order.pay) / 10) * 10,
      }
    }
    add(plan)
  }
  return { day, plans: out }
}
