// The homestead at Sahas as plain data: beds on the gher dyke, the pond, the gher, ducks, hens, palms and the fireflies on your land.
// No Three.js, no clock of its own. The game calls passTime() as game minutes go by, and the verbs below when the player does something.
// The question it asks every day: what first, with only two hands and one kolshi?
import { makeRng } from '../jobs/rng'
import { BED, CLOCK, CROPS, FIREFLY, FISH, FOWL, PALM, POND, PRICE, SEED } from '../tuning'

import type { Season } from '../../district'
interface Plot {
  id: string
  at: number[]
}
interface Corner {
  at: number[]
  kind: string
  r: number
}
type Home = {
  beds: Plot[]
  macha: Plot[]
  palms: number[][]
  dates: number[][]
  fireflies: Corner[]
  house: { at: number[] }
  pond: { at: number[] }
}
type Crop = { k: string; age: number; nextAt: number; picks: number; gone: 0 | string; dry?: number }
export interface Bed extends Plot {
  crop: Crop | null
  water: number
  salt: number
  snail: number
  jonaki: number
  weeds: number
  sprayed: number
  macha: boolean
  clean: boolean
  ducked: boolean
}
type Brood = { age: number; n: number }
type Patch = Corner & { health: number; n: number }
export type Farm = ReturnType<typeof newFarm> & { tools?: { pitcher?: number } }
export type Event = {
  k: string
  n?: number
  bed?: string
  why?: string
  share?: number
  kolshi?: number
  palm?: string
}
/** home: the `home` block of places.json. */
export function newFarm({
  seed,
  home,
  season,
  ducks = 8,
  hens = 6,
}: {
  seed: string
  home: Home
  season: Season
  ducks?: number
  hens?: number
}) {
  const rng = makeRng(seed + ':farm'),
    crop = (k: string, age: number): Crop => ({ k, age, nextAt: CROPS[k].days, picks: 0, gone: 0 })
  const starter = {
    winter: ['lal_shak', 'tomato', 'mula'],
    spring: ['lal_shak', 'dherosh', 'kumra'],
    monsoon: ['puishak', 'dherosh', 'shosha'],
    autumn: ['lal_shak', 'begun', 'mula'],
  }[season]
  const beds: Bed[] = [...home.beds, ...home.macha].map((b, i) => ({
    id: b.id,
    at: b.at,
    macha: b.id.startsWith('m'),
    crop:
      i < 7
        ? crop(
            b.id.startsWith('m') ? (season === 'winter' ? 'shim' : 'lau') : starter[i % 3],
            rng.range(0.5, 3.2),
          )
        : null,
    water: 0.7,
    salt: 0.05,
    snail: 0,
    jonaki: 0.1,
    weeds: rng.range(0, 0.3),
    sprayed: 0,
    ducked: false,
    clean: true,
  }))
  const fish = Object.entries(FISH).map(([k, f]) => ({
    k,
    n: Math.round(260 * f.share),
    kg: +(f.kg[0] + (f.kg[1] - f.kg[0]) * 0.35).toFixed(3),
  }))
  const palms = home.palms.map((at, i) => ({
    id: 'p' + i,
    at,
    bunches: Array.from({ length: 8 }, (_, j) => +(j * PALM.newEvery + rng.range(0, 2)).toFixed(1)).filter(
      (a) => a < PALM.falls,
    ),
  }))
  return {
    day: 0,
    minute: CLOCK.startMin,
    season,
    rain: false,
    light: false,
    home: { house: home.house, pond: home.pond }, // light: the yard bulb. It costs fireflies within 15 m
    beds,
    pond: { level: 0.85, salt: 0.08, poison: 0, fed: 0, gasping: 0, fish },
    gher: { level: 0.8, golda: { n: 400, kg: 0.02 }, fed: 0 },
    ducks: {
      n: ducks,
      ducklings: [] as Brood[],
      out: false,
      where: 'house',
      fed: 0,
      waiting: 0,
      grass: 0,
      hungry: false,
    },
    hens: { n: hens, chicks: [] as Brood[], shut: true, waiting: 0, broody: null as null | { age: number } },
    palms,
    dates: home.dates.map((at, i) => ({
      id: 'k' + i,
      at,
      pot: null as null | { at: number; l: number; full: boolean },
    })),
    patches: home.fireflies.map((f) => ({ ...f, health: FIREFLY.healthStart, n: 0 })),
    store: { egg_duck: 6, egg_hen: 4, lau: 2 } as Record<string, number>,
    log: [],
  }
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
const add = (F: Farm, k: string, n: number) => {
  F.store[k] = +((F.store[k] || 0) + n).toFixed(2)
}
export const sunrise = (F: Farm) => CLOCK.sun[F.season][0]
export const sunset = (F: Farm) => CLOCK.sun[F.season][1]
export const isDark = (F: Farm) => F.minute < sunrise(F) || F.minute > sunset(F) + 20
/** A bed's crop by state: seedling, growing, ready (tender), overgrown, or done. */
export function cropState(b: Bed) {
  if (!b.crop || b.crop.gone === 'dry' || b.crop.gone === 'salt' || b.crop.gone === 'season')
    return b.crop ? 'dead' : 'empty'
  const c = CROPS[b.crop.k]
  if (b.crop.picks >= c.picks) return 'done'
  if (b.crop.age < 1) return 'seedling'
  if (b.crop.age < b.crop.nextAt) return 'growing'
  return b.crop.age - b.crop.nextAt <= c.window ? 'ready' : 'overgrown'
}

/** Let time pass. Everything that happens at dawn, at dusk and through the night is done here. env: { season, rain } */
export function passTime(
  F: Farm,
  minutes: number,
  env: { away?: boolean; season?: Season; rain?: boolean; nearCoop?: boolean; safe?: boolean } = {},
) {
  const ev: Event[] = []
  if (env.season) F.season = env.season
  F.rain = !!env.rain
  let left = minutes
  while (left > 0) {
    const step = Math.min(left, 10)
    left -= step
    const was = F.minute
    F.minute += step
    const rise = sunrise(F),
      set = sunset(F)
    if (was < set + 30 && F.minute >= set + 30) {
      if (env.away) neighbour(F, 'dusk')
      ev.push(...dusk(F))
    }
    if (F.minute >= 24 * 60) {
      F.minute -= 24 * 60
      F.day += 1
      ev.push(...night(F, env.safe))
    }
    if (was < rise && F.minute >= rise) {
      ev.push(...dawn(F))
      if (env.away) ev.push(...neighbour(F, 'dawn'))
    }
    if (F.pond.gasping > 0) {
      F.pond.gasping -= step
      if (F.pond.gasping <= 0) {
        for (const f of F.pond.fish) f.n = Math.round(f.n * (1 - POND.gaspLoss))
        ev.push({ k: 'fishLost', share: POND.gaspLoss })
      }
    }
    if (!env.safe && !isDark(F) && !env.nearCoop)
      F.hens.chicks.forEach((c, i) => {
        if (c.n > 0 && makeRng(`kite:${F.day}:${F.minute}:${i}`).chance((FOWL.kitePerHour * step) / 60)) {
          c.n -= 1
          ev.push({ k: 'kite' })
        }
      })
  }
  return ev
}

/** The neighbour rule, while the player is outside Khulna (env.away): the least a neighbour does. Pen the birds at dusk; at dawn let the ducks out,
 *  put the eggs in the store and water any bed that is nearly dry from the pond, enough for the day. Nothing is picked, sold or sprayed. */
function neighbour(F: Farm, when: string) {
  if (when === 'dusk') {
    act.ducksIn(F)
    act.coop(F, true)
    return []
  }
  act.eggs(F)
  act.ducksOut(F, 'pond')
  act.coop(F, false)
  let n = 0
  for (const b of F.beds)
    if (b.crop && !b.crop.gone && b.water < 0.2)
      for (let k = 0; k < 3 && b.water < Math.min(1, BED.need[F.season] + 0.1); k++)
        if (act.water(F, b.id, 'pond')) n++
  return n ? [{ k: 'neighbour', kolshi: n }] : []
}
/** Dusk: ducks still out, the coop door, the fireflies come up. */
function dusk(F: Farm) {
  const ev = [],
    rng = makeRng(`dusk:${F.day}`)
  F.patches.forEach((p) => (p.n = adults(F, p)))
  ev.push({ k: 'fireflies', n: F.patches.reduce((a, p) => a + p.n, 0) })
  if (F.ducks.out) ev.push({ k: 'ducksOut', n: F.ducks.n })
  return ev
}
/** Midnight: snails eat, jackals and civets try their luck, the year turns. */
function night(F: Farm, safe = false) {
  const ev = [],
    rng = makeRng(`night:${F.day}`)
  if (!safe && F.ducks.out) {
    let lost = 0
    for (let i = 0; i < F.ducks.n; i++) if (rng.chance(FOWL.jackal / 2)) lost++
    F.ducks.n -= lost
    if (lost) ev.push({ k: 'jackal', n: lost })
  }
  if (!safe && !F.hens.shut && F.hens.n > 0 && rng.chance(FOWL.civet)) {
    F.hens.n -= 1
    ev.push({ k: 'civet' })
  }
  for (const b of F.beds) {
    if (!b.crop || b.crop.gone) continue
    const protect = Math.max(
        b.jonaki * BED.protect.jonaki,
        b.ducked ? BED.protect.ducks : 0,
        b.sprayed > 0 ? BED.protect.spray : 0,
      ),
      bite = BED.snail[F.season] * (1 - protect) * (b.macha ? 0.4 : 1)
    b.snail = clamp(b.snail * BED.snailHeal + bite)
    b.ducked = false // the leaves grow back; last night's bite fades if (bite > 0.2) ev.push({ k: 'snails', bed: b.id });
  }
  return ev
}
/** Dawn: everything grows a day, eggs are laid, the pond may gasp, a new bunch forms on each palm, sap is waiting in the pots. */
function dawn(F: Farm) {
  const ev = [],
    rng = makeRng(`dawn:${F.day}`),
    S = F.season,
    wet = S === 'monsoon' || F.rain
  for (const b of F.beds) {
    const had = wet ? 1 : b.water // a bed watered yesterday grows on that water today
    if (wet) {
      b.water = 1
      b.salt = clamp(b.salt - BED.rainWash)
    } else b.water = clamp(b.water - BED.need[S] * (1 - (F.tools?.pitcher || 0)))
    b.weeds = clamp(b.weeds + BED.weeds)
    if (b.sprayed > 0) b.sprayed -= 1
    b.jonaki = clamp(b.jonaki - FIREFLY.larvaDecay)
    if (!b.crop || b.crop.gone) continue
    const c = CROPS[b.crop.k],
      tol = c.salt
    if (b.water <= 0) {
      b.crop.dry = (b.crop.dry || 0) + 1
      if (b.crop.dry >= BED.dryDaysKill) {
        b.crop.gone = 'dry'
        ev.push({ k: 'died', bed: b.id, why: 'dry' })
        continue
      }
    } else b.crop.dry = 0
    if (b.salt > tol + BED.overSaltKill) {
      b.crop.gone = 'salt'
      ev.push({ k: 'died', bed: b.id, why: 'salt' })
      continue
    }
    if (!c.seasons.includes(S) && rng.chance(0.3)) {
      b.crop.gone = 'season'
      ev.push({ k: 'died', bed: b.id, why: 'season' })
      continue
    }
    const grow =
      (had < BED.dryStops ? 0 : 1) *
      (b.salt > tol ? 0.5 : 1) *
      (1 - BED.weedSlow * b.weeds) *
      (1 - 0.5 * b.snail)
    const before = cropState(b)
    b.crop.age = +(b.crop.age + grow).toFixed(2)
    const now = cropState(b)
    if (now !== before && (now === 'ready' || now === 'overgrown')) ev.push({ k: now, bed: b.id })
  }
  // ducks and hens
  const D = F.ducks,
    laid = Math.floor(D.n * FOWL.duckEggs * (D.hungry ? FOWL.hungryEggs : 1) + rng.next())
  if (D.where === 'house') D.waiting += laid
  else D.grass += laid
  D.hungry = !D.out && D.fed < D.n * FOWL.feedKgDay
  D.fed = 0
  D.ducklings.forEach((d) => (d.age += 1))
  const grown = D.ducklings.filter((d) => d.age >= FOWL.layAge)
  D.n += grown.reduce((a, d) => a + d.n, 0)
  D.ducklings = D.ducklings.filter((d) => d.age < FOWL.layAge)
  const H = F.hens
  H.waiting += Math.floor(H.n * FOWL.henEggs + rng.next())
  H.chicks.forEach((c) => (c.age += 1))
  if (H.broody) {
    H.broody.age += 1
    if (H.broody.age >= FOWL.hatchDays) {
      H.chicks.push({ n: FOWL.chicks, age: 0 })
      H.broody = null
      ev.push({ k: 'hatched', n: FOWL.chicks })
    }
  } else if (H.waiting >= FOWL.broodAfter && rng.chance(0.4)) {
    H.broody = { age: 0 }
    H.waiting -= FOWL.broodAfter
    ev.push({ k: 'broody' })
  }
  // pond and gher
  const P = F.pond
  P.level = clamp(P.level - POND.dry[S])
  P.salt = clamp(P.salt + (S === 'spring' ? 0.02 : S === 'monsoon' ? -0.1 : 0.003)) // the pond gets saltier as it shrinks in the dry months
  if (P.poison > 0) P.poison -= 1
  const g =
    POND.grow[S] *
    (1 + POND.feedGrow * Math.min(1, P.fed / 3)) *
    (P.poison > 0 ? 0 : 1) *
    (P.level < POND.lowLevel ? 0.3 : 1)
  P.fed = 0
  for (const f of P.fish) f.kg = +Math.min(FISH[f.k].kg[1], f.kg * (1 + g)).toFixed(3)
  const mass = P.fish.reduce((a, f) => a + f.n * f.kg, 0)
  if ((S === 'spring' || S === 'monsoon') && mass > POND.gaspKg && rng.chance(POND.gasp)) {
    P.gasping = POND.gaspMin
    ev.push({ k: 'gasping' })
  }
  F.gher.golda.kg = +Math.min(0.12, F.gher.golda.kg * (1 + POND.grow[S] * (F.gher.fed ? 1.4 : 1))).toFixed(3)
  F.gher.fed = 0
  // palms and date pots
  for (const p of F.palms) {
    p.bunches = p.bunches.map((a) => +(a + 1).toFixed(1))
    const fell = p.bunches.filter((a) => a >= PALM.falls).length
    if (fell) ev.push({ k: 'fell', palm: p.id, n: fell })
    p.bunches = p.bunches.filter((a) => a < PALM.falls)
    if (F.day % PALM.newEvery === 0) p.bunches.push(0)
  }
  for (const d of F.dates)
    if (d.pot && !d.pot.full) {
      d.pot.l = +(PALM.dates.lPerHour * Math.max(0, (24 * 60 - d.pot.at + sunrise(F)) / 60)).toFixed(1)
      d.pot.full = true
    }
  F.patches.forEach((p) => (p.n = 0))
  return ev
}
/** How many fireflies light up in a corner of your land tonight. */
export function adults(F: Farm, p: Patch) {
  let n = FIREFLY.season[F.season] * p.health * Math.PI * p.r * p.r * FIREFLY.peakPerM2
  if (F.light && F.home && dist(p.at, F.home.house.at) < FIREFLY.lightM) n *= FIREFLY.lightCuts
  if (F.rain) n *= 0.1
  return Math.round(n)
}
export const fireflyCount = (F: Farm) => F.patches.reduce((a, p) => a + p.n, 0)

// ---------------------------------------------------------------- the verbs. Each returns what happened, or null if it could not be done.
export const act = {
  sow(F: Farm, bedId: string, k: string) {
    const b = F.beds.find((q) => q.id === bedId),
      c = CROPS[k],
      st = b && cropState(b)
    if (
      !b ||
      !c ||
      !['empty', 'dead', 'done'].includes(st!) ||
      !c.seasons.includes(F.season) ||
      (c.macha && !b.macha)
    )
      return null
    b.crop = { k, age: 0, nextAt: c.days, picks: 0, gone: 0 }
    b.snail = 0
    b.clean = b.sprayed <= 0
    return { cost: SEED.price }
  },
  /** source: 'pond', 'canal' or 'tank'. Canal water in spring is salty. */
  water(F: Farm, bedId: string, source = 'pond') {
    const b = F.beds.find((q) => q.id === bedId)
    if (!b) return null
    if (source === 'pond' && F.pond.level < 0.08) return null
    b.water = clamp(b.water + BED.perKolshi)
    b.salt = clamp(
      b.salt +
        (source === 'canal' ? BED.saltCanal[F.season] : source === 'pond' ? F.pond.salt * BED.saltPond : 0),
    )
    if (source === 'pond') F.pond.level = clamp(F.pond.level - POND.perKolshi)
    return { water: b.water, salt: b.salt }
  },
  weed(F: Farm, bedId: string) {
    const b = F.beds.find((q) => q.id === bedId)
    if (!b) return null
    b.weeds = 0
    return {}
  },
  /** Quick and sure, and it costs: no fireflies near it for days, the pond nearby goes off its food, and the produce is no longer clean. */
  spray(F: Farm, bedId: string) {
    const b = F.beds.find((q) => q.id === bedId)
    if (!b) return null
    b.sprayed = 3
    b.snail = Math.max(0, b.snail - 0.3)
    b.jonaki = 0
    b.clean = false
    for (const p of F.patches) if (dist(p.at, b.at) < FIREFLY.sprayM) p.health *= FIREFLY.sprayHits
    if (dist(F.home.pond.at, b.at) < 30) F.pond.poison = 3
    return { cost: PRICE.bish }
  },
  harvest(F: Farm, bedId: string) {
    const b = F.beds.find((q) => q.id === bedId)
    if (!b?.crop) return null
    const s = cropState(b)
    if (s !== 'ready' && s !== 'overgrown') return null
    const c = CROPS[b.crop.k],
      n = +(c.per * (1 - 0.6 * b.snail)).toFixed(1)
    add(F, b.crop.k + (s === 'overgrown' ? '_old' : ''), n)
    if (b.clean) add(F, 'clean_' + b.crop.k, n)
    b.crop.picks += 1
    b.snail = Math.max(0, b.snail - 0.2)
    b.crop.nextAt = b.crop.age + 1
    if (b.crop.picks >= c.picks) b.crop.gone = 'done'
    return { k: b.crop.k, n, unit: c.unit, overgrown: s === 'overgrown' }
  },
  /** The flock walked through these beds: snails eaten tonight, seedlings trampled. */
  graze(F: Farm, bedIds: string[]) {
    let trampled = 0
    for (const id of bedIds) {
      const b = F.beds.find((q) => q.id === id)
      if (!b || b.macha) continue
      b.ducked = true
      if (b.crop && b.crop.age < 1) {
        b.crop.age = Math.max(0, b.crop.age - BED.trample)
        trampled++
      }
    }
    return { trampled }
  },
  ducksOut(F: Farm, where = 'pond') {
    F.ducks.out = true
    F.ducks.where = where
    return {}
  },
  ducksIn(F: Farm, n = F.ducks.n) {
    const lost = F.ducks.n - n
    F.ducks.n = n
    F.ducks.out = false
    F.ducks.where = 'house'
    return { lost }
  },
  feedDucks(F: Farm, kg: number) {
    F.ducks.fed += kg
    return { cost: kg * PRICE.kura }
  },
  eggs(F: Farm) {
    const d = F.ducks.waiting,
      h = F.hens.waiting,
      g = F.ducks.grass
    add(F, 'egg_duck', d + g)
    add(F, 'egg_hen', h)
    F.ducks.waiting = 0
    F.ducks.grass = 0
    F.hens.waiting = 0
    return { duck: d + g, hen: h }
  },
  coop(F: Farm, shut: boolean) {
    F.hens.shut = shut
    return {}
  },
  shoo(F: Farm) {
    return { scared: true }
  },
  feedPond(F: Farm, kg: number) {
    F.pond.fed += kg
    return { cost: kg * PRICE.khoil }
  },
  aerate(F: Farm) {
    if (F.pond.gasping <= 0) return null
    F.pond.gasping = 0
    return { saved: true }
  },
  stock(F: Farm, k: string, n: number) {
    const f = F.pond.fish.find((q) => q.k === k)
    if (!f) return null
    const w = FISH[k].kg[0],
      tot = f.n * f.kg + n * w
    f.n += n
    f.kg = +(tot / f.n).toFixed(3)
    return { cost: n * PRICE.pona }
  },
  /** What a cast net or a line brings out of the pond. share: the part of each kind the throw covered, from skills.js. Small fish go back. */
  takeFish(F: Farm, share: number, keepKg = POND.keepKg, where = F.pond) {
    const got = []
    for (const f of where.fish) {
      const n = Math.round(f.n * share)
      if (!n) continue
      if (f.kg >= keepKg || (f.k !== 'rui' && f.kg >= keepKg * 0.25)) {
        f.n -= n
        add(F, f.k, +(n * f.kg).toFixed(2))
        got.push({ k: f.k, n, kg: +(n * f.kg).toFixed(2) })
      } else got.push({ k: f.k, n, kg: 0, back: true })
    }
    return got
  },
  /** Climb a palm and take a bunch. which: 'dab' or 'narkel'. lowered: tied down by rope. Returns pieces, or null if that bunch is not ready. */
  pick(F: Farm, palmId: string, which: 'dab' | 'narkel', lowered = true, crack = 0) {
    const p = F.palms.find((q) => q.id === palmId)
    if (!p) return null
    const [lo, hi] = PALM[which],
      i = p.bunches.findIndex((a) => a >= lo && a <= hi + 1)
    if (i < 0) return null
    p.bunches.splice(i, 1)
    const n = 6 - Math.round(crack * 6 * (lowered ? 0 : 1))
    add(F, which, n)
    return { which, n }
  },
  setPot(F: Farm, dateId: string) {
    const d = F.dates.find((q) => q.id === dateId)
    if (!d || F.season !== 'winter' || d.pot) return null
    d.pot = { at: F.minute, l: 0, full: false }
    return {}
  },
  /** After sunrise the sap sours by a quarter an hour. */
  takePot(F: Farm, dateId: string) {
    const d = F.dates.find((q) => q.id === dateId)
    if (!d?.pot) return null
    const late = Math.max(0, (F.minute - sunrise(F)) / 60),
      l = d.pot.l,
      good = +(l * Math.max(0, 1 - PALM.dates.soursPerHour * late)).toFixed(1)
    d.pot = null
    add(F, 'rosh', good)
    return { l, good }
  },
  boil(F: Farm) {
    const l = F.store.rosh || 0
    if (l < 1) return null
    const kg = +(l / PALM.dates.litresPerKgGur).toFixed(1)
    F.store.rosh = 0
    add(F, 'gur', kg)
    return { kg }
  },
  /** Fireflies let go on a bed or a corner: on a bed their young guard it from snails; anywhere they raise the land's health. */
  release(F: Farm, at: number[], n: number) {
    let best = null
    for (const b of F.beds)
      if (dist(b.at, at) < FIREFLY.bedM && (!best || dist(b.at, at) < dist(best.at, at))) best = b
    if (best) best.jonaki = clamp(best.jonaki + n * FIREFLY.larvaPerFirefly)
    const p = F.patches.reduce(
      (q, r) => (!q || dist(r.at, at) < dist(q.at, at) ? r : q),
      null as Patch | null,
    )
    if (p) p.health = clamp(p.health + n * FIREFLY.releaseHealth, 0, 1.5)
    return { bed: best?.id || null, n }
  },
  eat(F: Farm, k: string) {
    if (!(F.store[k] > 0)) return null
    add(F, k, -1)
    return { k }
  },
  /** Sell from the store. Returns taka. */
  sell(F: Farm, k: string, n: number, { haatDay = false, clean = false } = {}) {
    const have = F.store[k] || 0,
      q = Math.min(have, n)
    if (q <= 0) return 0
    const old = k.endsWith('_old'),
      base = PRICE[k.replace('_old', '')] || 0,
      cleanN = clean ? Math.min(q, F.store['clean_' + k] || 0) : 0
    add(F, k, -q)
    if (cleanN) add(F, 'clean_' + k, -cleanN)
    return Math.round(
      (q * base * (old ? SEED.overgrownPays : 1) + cleanN * base * (PRICE.clean - 1)) *
        (haatDay ? PRICE.haatDay : 1),
    )
  },
}
/** What is ready now: the list the yard panel shows. */
export function chores(F: Farm) {
  const out = []
  const ready = F.beds.filter((b) => cropState(b) === 'ready').length,
    dry = F.beds.filter((b) => b.crop && !b.crop.gone && b.water < 0.3).length
  if (F.ducks.waiting + F.hens.waiting > 0) out.push({ k: 'eggs', n: F.ducks.waiting + F.hens.waiting })
  if (ready) out.push({ k: 'harvest', n: ready })
  if (dry) out.push({ k: 'water', n: dry })
  if (F.pond.gasping > 0) out.push({ k: 'aerate', min: F.pond.gasping })
  if (!isDark(F) && !F.ducks.out && F.minute < sunset(F) - 60) out.push({ k: 'ducksOut' })
  if (F.ducks.out && F.minute > sunset(F) - 45) out.push({ k: 'ducksIn' })
  if (F.minute > sunset(F) && !F.hens.shut) out.push({ k: 'coop' })
  const pots = F.dates.filter((d) => d.pot?.full).length
  if (pots) out.push({ k: 'pots', n: pots })
  return out
}
