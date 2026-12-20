import type { World } from './world'
import type { Sky } from './sky'
export type Used = Record<string, { t: number; share: number }>
export type Lot = {
  k: string
  kg: number
  q: number
  t: number
  size?: string
  f?: number
  gear?: string
  premium?: number
}
type Species = {
  en: string
  bn: string
  kind: string
  tk: number
  w: number
  depth: number[]
  months: number[]
  peak?: number[]
  day: number
  night: number
  gear: string[]
  spoil: number
  sizes?: [string, number][]
  dry?: boolean
  est?: number
  coast?: number
}
export type Shoal = {
  id: string
  x: number
  z: number
  depth: number
  density: number
  main: string
  d: number
  r: number
  sign: string
  i: number
  j: number
}
export type Catch = ReturnType<ReturnType<typeof makeFish>['haul']>
// Where the fish are and what comes up in the net. Pure. Shoals move with the tide and are never stored: only the patches you have fished are.
import { DAY, FISH, GEAR, MARKET } from './tuning.js'
import { makeRng } from './rng.js'

/** months: half months from 0 (early January) to 23. depth in metres. when: share of the catch by day and by night. tk is the landing price for a good one. est: the price is an estimate. */
export const SPECIES: Record<string, Species> = {
  ilish: {
    en: 'Ilish',
    bn: 'ইলিশ',
    kind: 'Hilsa',
    tk: 1900,
    w: 5,
    depth: [4, 40],
    months: [11, 20],
    peak: [13, 18],
    day: 0.8,
    night: 1,
    gear: ['drift'],
    spoil: 1.2,
    sizes: [
      ['small', 0.45],
      ['middle', 0.8],
      ['large', 1.35],
    ],
  },
  loitta: {
    en: 'Loitta',
    bn: 'লইট্টা',
    kind: 'Bombay duck',
    tk: 170,
    w: 8,
    depth: [3, 25],
    months: [18, 6],
    peak: [20, 3],
    day: 1,
    night: 0.8,
    gear: ['drift', 'stake'],
    spoil: 1.8,
    dry: true,
    est: 1,
  },
  poa: {
    en: 'Poa',
    bn: 'পোয়া',
    kind: 'Croaker',
    tk: 320,
    w: 6,
    depth: [2, 18],
    months: [0, 23],
    day: 0.7,
    night: 1,
    gear: ['drift', 'cast', 'line'],
    spoil: 1,
    est: 1,
  },
  rupchanda: {
    en: 'Rupchanda',
    bn: 'রূপচাঁদা',
    kind: 'Pomfret',
    tk: 950,
    w: 3,
    depth: [9, 45],
    months: [0, 23],
    peak: [18, 4],
    day: 1,
    night: 0.7,
    gear: ['drift'],
    spoil: 1,
    est: 1,
  },
  koral: {
    en: 'Koral',
    bn: 'কোরাল',
    kind: 'Sea bass',
    tk: 850,
    w: 3,
    depth: [1, 10],
    months: [0, 23],
    day: 0.6,
    night: 1,
    gear: ['cast', 'line'],
    spoil: 0.9,
    est: 1,
    coast: 1,
  },
  chhuri: {
    en: 'Chhuri',
    bn: 'ছুরি',
    kind: 'Ribbonfish',
    tk: 260,
    w: 6,
    depth: [5, 30],
    months: [18, 7],
    day: 0.7,
    night: 1,
    gear: ['drift', 'stake'],
    spoil: 1.2,
    dry: true,
    est: 1,
  },
  lakkha: {
    en: 'Lakkha',
    bn: 'লাক্ষা',
    kind: 'Indian salmon',
    tk: 1100,
    w: 2,
    depth: [8, 35],
    months: [19, 5],
    day: 1,
    night: 0.8,
    gear: ['drift', 'line'],
    spoil: 1,
    est: 1,
  },
  chingri: {
    en: 'Chingri',
    bn: 'চিংড়ি',
    kind: 'Shrimp',
    tk: 620,
    w: 5,
    depth: [1, 12],
    months: [0, 23],
    peak: [12, 19],
    day: 0.5,
    night: 1.2,
    gear: ['cast', 'stake'],
    spoil: 1.8,
    dry: true,
    est: 1,
    coast: 1,
  },
  maitta: {
    en: 'Maitta',
    bn: 'মাইট্টা',
    kind: 'Spanish mackerel',
    tk: 640,
    w: 2,
    depth: [10, 60],
    months: [17, 6],
    day: 1,
    night: 0.6,
    gear: ['drift', 'line'],
    spoil: 1,
    est: 1,
  },
  squid: {
    en: 'Squid',
    bn: 'স্কুইড',
    kind: 'Squid',
    tk: 380,
    w: 4,
    depth: [9, 60],
    months: [0, 23],
    day: 0,
    night: 1,
    gear: ['lamp'],
    spoil: 1.4,
    est: 1,
  },
  phasa: {
    en: 'Phasa',
    bn: 'ফাইস্যা',
    kind: 'Anchovy',
    tk: 190,
    w: 6,
    depth: [2, 20],
    months: [0, 23],
    day: 0.4,
    night: 1,
    gear: ['lamp', 'cast', 'stake'],
    spoil: 1.6,
    dry: true,
    est: 1,
  },
  tuna: {
    en: 'Surma tuna',
    bn: 'টুনা',
    kind: 'Little tuna',
    tk: 300,
    w: 2,
    depth: [18, 400],
    months: [0, 23],
    day: 1,
    night: 0.7,
    gear: ['drift', 'line', 'lamp'],
    spoil: 1.1,
    est: 1,
  },
}
const within = (h: number, [a, b]: number[]) => (a <= b ? h >= a && h <= b : h >= a || h <= b)
/** How likely a species is here and now. 0 means it cannot be caught. */
export function weight(
  k: string,
  {
    half,
    depth,
    night,
    coast,
    gear,
  }: { half: number; depth: number; night: boolean; coast: number; gear?: string },
) {
  const s = SPECIES[k]
  if (!within(half, s.months) || depth < s.depth[0] * 0.7 || depth > s.depth[1] * 1.25) return 0
  if (gear && !s.gear.includes(gear)) return 0
  return (
    s.w *
    (s.peak && within(half, s.peak) ? 1.9 : 1) *
    (night ? s.night : s.day) *
    (s.coast ? (coast < 700 ? 1.6 : 0.25) : 1)
  )
}

/** @param {ReturnType<import('./world.js').makeWorld>} world @param {ReturnType<import('./sky.js').makeSky>} sky */
export function makeFish(world: World, sky: Sky, seed: string) {
  const C = FISH.cell,
    key = (i: number, j: number) => i + '_' + j
  /** The shoal in one patch of sea for this half tide, or null. used: run.fished, how much was taken and when. */
  function shoal(i: number, j: number, t: number, used: Used = {}): Shoal | null {
    const win = Math.floor(t / FISH.windowMin),
      r = makeRng(`${seed}:fish:${i}:${j}:${win}`),
      x0 = (i + 0.5) * C,
      z0 = (j + 0.5) * C,
      coast = world.coast(x0, z0)
    if (coast < 12) return null
    const off = Math.min(1, coast / 4500),
      m = sky.moon(t),
      tideUp = Math.abs(m * 2 - 1)
    if (!r.chance(FISH.perCell * (1 + FISH.offshoreGain * off) * (0.85 + 0.35 * tideUp))) return null
    const u = t / FISH.windowMin - win - 0.5,
      a = r.range(0, 6.283),
      drift = r.range(20, 90),
      x = x0 + r.range(-0.3, 0.3) * C + Math.cos(a) * u * drift,
      z = z0 + r.range(-0.3, 0.3) * C + Math.sin(a) * u * drift
    if (world.edge(x, z) < 10) return null
    const depth = world.depth(x, z),
      light = sky.light(t),
      night = light === 'night',
      half = sky.half(sky.dayOf(t)),
      kinds = Object.keys(SPECIES),
      main = r.weighted(kinds, (k) => weight(k, { half, depth, night, coast }))
    if (!main) return null
    const took = used[key(i, j)],
      rest = took ? Math.min(1, (t - took.t) / (FISH.restDays * DAY)) : 1,
      density = r.range(0.35, 1) * (1 + 0.5 * off) * (took ? 1 - took.share * (1 - rest) : 1)
    return {
      d: 0,
      id: key(i, j),
      i,
      j,
      x,
      z,
      r: r.range(22, 58),
      density,
      main,
      depth,
      sign: night ? 'glow' : r.chance(0.55) ? 'birds' : r.chance(0.6) ? 'ripple' : 'none',
    }
  }
  /** Every shoal within range, nearest first. */
  const near = (x: number, z: number, t: number, range = 600, used: Used = {}) => {
    const l = [],
      I0 = Math.floor((x - range) / C),
      I1 = Math.floor((x + range) / C),
      J0 = Math.floor((z - range) / C),
      J1 = Math.floor((z + range) / C)
    for (let i = I0; i <= I1; i++)
      for (let j = J0; j <= J1; j++) {
        const s = shoal(i, j, t, used)
        if (s) {
          s.d = Math.hypot(s.x - x, s.z - z)
          if (s.d <= range) l.push(s)
        }
      }
    return l.sort((a, b) => a.d - b.d)
  }
  /** Minutes the lamp has burned and the moon decide how far it gathers fish. 1 is no help. */
  const gather = (lampMin: number, moon: number, step: number) =>
    1 + GEAR.lamp.steps[step].pull * 0.75 * Math.min(1, lampMin / FISH.lampFullMin) * (1.15 - 0.7 * moon)
  /**
   * One haul. cover: 0 to 1, how well the net crossed the shoal. soak: minutes in the water. skill: 0 to 1, from the haul itself. gather: from the lamp.
   * Returns what came up, and what must go back. The same shoal, net and number give the same fish.
   */
  function haul(
    s: Shoal,
    t: number,
    o: {
      gear?: string
      cover?: number
      soak?: number
      skill?: number
      net?: number
      lampGather?: number
      n?: number
    },
  ) {
    const { gear = 'drift', cover = 0.6, soak = 90, skill = 0.7, net = 0, lampGather = 1, n = 0 } = o,
      r = makeRng(`${seed}:haul:${s.id}:${Math.floor(t / 10)}:${n}`),
      day = sky.dayOf(t),
      half = sky.half(day),
      ban = sky.bans(day),
      night = sky.light(t) === 'night',
      coast = world.coast(s.x, s.z)
    const size =
        gear === 'drift'
          ? GEAR.net.steps[net].m / FISH.netMRef
          : gear === 'lamp'
            ? 0.75
            : gear === 'cast'
              ? 0.3
              : 0.35,
      soaked = gear === 'cast' ? 1 : Math.min(1, 0.25 + (0.75 * soak) / FISH.soakFullMin),
      kg =
        FISH.kgBase *
        s.density *
        size *
        (0.15 + 0.85 * cover) *
        soaked *
        (0.55 + 0.45 * skill) *
        lampGather *
        r.range(0.75, 1.25)
    const ok = (k: string) => weight(k, { half, depth: s.depth, night, coast, gear }),
      kinds: [string, number][] = [],
      items: Lot[] = [],
      back: Lot[] = []
    if (ok(s.main) > 0) kinds.push([s.main, 0.68])
    const other = r.weighted(Object.keys(SPECIES), (k) => (k === s.main ? 0 : ok(k)))
    if (other) kinds.push([other, kinds.length ? 0.32 : 0.6])
    const third = r.weighted(Object.keys(SPECIES), (k) => (kinds.some((q) => q[0] === k) ? 0 : ok(k)))
    if (third && r.chance(0.45)) kinds.push([third, 0.18])
    const dear = (k: string) => 1 / (1 + SPECIES[k].tk / 520) // costly fish are fewer
    for (const [k, share] of kinds) {
      const S = SPECIES[k]
      let left = kg * share * dear(k) * 1.6
      if (left < 0.4) continue
      if (k !== 'ilish') {
        items.push({ k, kg: +left.toFixed(1), q: 1, t })
        continue
      }
      const mixr = ban.jatka ? [0.5, 0.33, 0.17] : [0.22, 0.45, 0.33]
      S.sizes!.forEach(([size_, f], i) => {
        const w = +(left * mixr[i]).toFixed(1)
        if (w < 0.3) return
        ;(ban.hilsa || (ban.jatka && size_ === 'small') ? back : items).push({
          k,
          size: size_,
          f,
          kg: w,
          q: 1,
          t,
        })
      })
    }
    const turtle = gear !== 'cast' && r.chance(0.035)
    return {
      items,
      back,
      turtle,
      snag: gear !== 'cast' && s.depth < 4 && r.chance(0.12),
      kg: +items.reduce((a, q) => a + q.kg, 0).toFixed(1),
    }
  }
  const mark = (used: Used, s: Shoal, t: number, share: number) => {
    const now = used[s.id],
      old = now ? now.share * (1 - Math.min(1, (t - now.t) / (FISH.restDays * DAY))) : 0
    used[s.id] = { t, share: Math.min(0.95, old + share) }
    const keys = Object.keys(used)
    if (keys.length > 160) for (const k of keys) if (t - used[k].t > FISH.restDays * DAY) delete used[k]
  }
  return { shoal, near, gather, haul, mark }
}
/** Freshness from 1 to 0. minutes is time out of the water, iced is the share of it on ice. */
export const fresh = (k: string, minutes: number, iced: number) => {
  const h = minutes / 60,
    life = (iced * FISH.spoilH.iced + (1 - iced) * FISH.spoilH.bare) / SPECIES[k].spoil
  return Math.max(0, 1 - (h / life) ** 1.4)
}
