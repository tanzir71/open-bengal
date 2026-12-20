import type { Season } from './tuning'
import type { Used, Lot, Catch } from './fish'
import type { Sold } from './market'
import type { Place, Point } from './world'
import type { settle } from './market'
export type Trip = import('./generator').Offer
export type Run = ReturnType<typeof newRun>
export type Past = ReturnType<typeof summary>
// One life at sea, as plain data. Every change goes through act, so the run can be saved at any moment and picked up again.
import { BOAT, DAY, GEAR, MEMORY, NEEDS, PRICES, START } from './tuning.js'
import { fresh } from './fish.js'

export const newRun = ({
  seed,
  season,
  gentle = false,
  who = 'majhi',
  place = 'kuakata',
  x = -7,
  z = 96,
}: {
  seed: string
  season: Season
  gentle?: boolean
  who?: string
  place?: string
  x?: number
  z?: number
}) => ({
  seed,
  season,
  gentle,
  who,
  t: START.minute,
  boats: START.boats,
  money: START.money,
  dadon: START.dadon,
  earned: 0,
  boat: { x, z, ry: 2.4, diesel: START.diesel, cans: 1, hull: START.hull, water: 0, engine: 'ok' }, // engine: ok, flooded, broken
  strength: START.strength,
  ice: START.ice,
  wood: 0,
  hold: [] as Lot[],
  gear: { net: 0, lamp: 0, engine: 0, hull: 0, hold: 0, radio: 0, camp: 0 },
  trip: null as Trip | null,
  stage: 0,
  trips: 0,
  again: 0,
  place,
  recent: { types: [] as string[], places: [] as string[] },
  fished: {} as Used,
  sold: {} as Sold,
  taken: [] as string[],
  notes: [] as (Point & { text: string })[],
  camp: null as import('./camp').Camp | null,
  stakes: [],
  safe: null, // the last quiet spot. Resume here if saved in a storm
  stats: {
    days: 0,
    kg: 0,
    nights: 0,
    storms: 0,
    people: 0,
    released: 0,
    km: 0,
    boatsLost: 0,
    best: null as null | { k: string; kg: number; tk: number },
  },
  over: null as null | { t: number; at: string; bn: string },
})
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  push = (l: string[], v: string, n: number) => [v, ...l.filter((q) => q !== v)].slice(0, n)
export const holdKg = (run: Run) => +run.hold.reduce((a, q) => a + q.kg, 0).toFixed(1)
/** Share of the hold that is on ice. */
export const iced = (run: Run) => clamp(run.ice / Math.max(1, holdKg(run) * NEEDS.iceNeedPerKg * 4))

export const act = {
  /** Time passes: ice melts, you tire. Call with the minutes since the last call. */
  pass(run: Run, min: number, { resting = false } = {}) {
    run.t += min
    run.ice = Math.max(
      0,
      run.ice -
        ((NEEDS.iceMeltPerH * GEAR.hold.steps[run.gear.hold].melt * min) / 60) * (run.ice > 0 ? 1 : 0),
    )
    if (!resting) run.strength = clamp(run.strength - (NEEDS.strengthPerH * min) / 60)
    run.stats.days = Math.floor(run.t / DAY)
  },
  /** Metres moved. how: 'engine', 'sail' or 'row'. Burns diesel or strength. */
  move(run: Run, metres: number, how = 'engine', cruise = false) {
    const km = metres / 100
    run.stats.km += km
    if (how === 'engine')
      run.boat.diesel = Math.max(0, run.boat.diesel - km * BOAT.literPerKm * (cruise ? BOAT.cruiseBurn : 1))
    if (how === 'row') run.strength = clamp(run.strength - (NEEDS.strengthRowPerH * metres) / (BOAT.row * 60))
    run.boat.hull = clamp(run.boat.hull - km * NEEDS.hullWearPerKm)
  },
  can(run: Run) {
    if (run.boat.cans < 1 || run.boat.diesel > BOAT.tankL - 1) return false
    run.boat.cans -= 1
    run.boat.diesel = Math.min(BOAT.tankL, run.boat.diesel + BOAT.canL)
    return true
  },
  stow(run: Run, haul: Catch) {
    const room = Math.max(0, GEAR.hold.steps[run.gear.hold].kg - holdKg(run))
    let left = room
    for (const q of haul.items) {
      const kg = Math.min(left, q.kg)
      if (kg < 0.2) continue
      left -= kg
      run.hold.push({ ...q, kg: +kg.toFixed(1) })
      run.stats.kg += kg
    }
    run.stats.released += haul.back.reduce((a, q) => a + q.kg, 0)
    run.strength = clamp(run.strength - NEEDS.strengthHaul)
    return room < haul.kg
  },
  /** Sell one lot. s comes from market.settle. */
  sell(run: Run, index: number, s: ReturnType<typeof settle>, placeId: string) {
    const q = run.hold.splice(index, 1)[0],
      day = Math.floor(run.t / DAY),
      p = (run.sold[placeId] ||= {}),
      g = p[q.k]
    p[q.k] = { kg: (g && day - g.day < 2 ? g.kg : 0) + q.kg, day }
    run.money += s.tk
    run.dadon -= s.dadon
    run.earned += s.tk + s.dadon
    if (!run.stats.best || s.gross > run.stats.best.tk) run.stats.best = { k: q.k, kg: q.kg, tk: s.gross }
    return s.tk
  },
  spend(run: Run, tk: number) {
    if (run.money < tk) return false
    run.money -= tk
    return true
  },
  fuel(run: Run, litres: number, tkPerL: number) {
    const l = Math.min(litres, BOAT.tankL - run.boat.diesel, Math.floor(run.money / tkPerL))
    if (l <= 0) return 0
    run.money -= Math.round(l * tkPerL)
    run.boat.diesel += l
    return l
  },
  buy(run: Run, key: keyof typeof GEAR) {
    const next = GEAR[key].steps[run.gear[key] + 1]
    if (!next || !act.spend(run, next.tk)) return false
    run.gear[key] += 1
    return true
  },
  eat(run: Run) {
    run.strength = clamp(run.strength + NEEDS.meal)
  },
  take(run: Run, job: Trip) {
    run.trip = job
    run.stage = 0
    run.again = 0
  },
  next(run: Run) {
    run.stage += 1
    return run.stage >= run.trip!.stages.length
  },
  /** Trip over. late halves the pay. The catch itself is sold at the arot at the order's better price. */
  done(run: Run, ok: boolean) {
    const j = run.trip!
    let got = 0
    if (ok) {
      const late = j.by && run.t > j.by
      got = Math.round(j.pay * (late ? 0.5 : 1))
      run.money += got
      run.earned += got
      run.stats.people += j.people
    }
    run.recent.types = push(run.recent.types, j.type, MEMORY.types)
    for (const s of j.stages)
      if (s.place !== 'sea') run.recent.places = push(run.recent.places, s.place, MEMORY.places)
    run.trip = null
    run.stage = 0
    run.trips += 1
    run.again = 0
    return got
  },
  hurt(run: Run, share: number) {
    run.boat.hull = clamp(run.boat.hull - share * GEAR.hull.steps[run.gear.hull].guard)
    return run.boat.hull > 0
  },
  /** The shampan goes down. You wash up at the nearest shore with the clothes you stand in. Three and the run is over. */
  lose(run: Run, shore: Place) {
    run.boats -= 1
    run.stats.boatsLost += 1
    run.hold = []
    run.ice = 0
    run.wood = 0
    if (run.trip) act.done(run, false)
    run.strength = 0.45
    run.t += 300
    if (run.boats <= 0) {
      run.over = { t: run.t, at: shore.en, bn: shore.bn }
      return false
    }
    run.dadon += PRICES.newBoat
    Object.assign(run.boat, {
      x: shore.x,
      z: shore.z,
      diesel: 10,
      cans: 0,
      hull: 0.8,
      water: 0,
      engine: 'ok',
    })
    run.gear.net = Math.max(0, run.gear.net - 1)
    return true
  },
  towed(run: Run, port: Place) {
    const fee = Math.round(Math.max(600, run.hold.reduce((a, q) => a + q.kg * 60, 0) * PRICES.towShare))
    if (run.money >= fee) run.money -= fee
    else {
      run.dadon += fee - run.money
      run.money = 0
    }
    Object.assign(run.boat, {
      x: port.x,
      z: port.z,
      engine: 'ok',
      water: 0,
      diesel: Math.max(5, run.boat.diesel),
    })
    run.strength = clamp(run.strength - 0.1, 0.15)
    return fee
  },
}
/** Freshness of the whole hold, for the HUD. */
export const holdFresh = (run: Run) => {
  const kg = holdKg(run)
  return kg ? run.hold.reduce((a, q) => a + q.kg * fresh(q.k, run.t - q.t, iced(run)), 0) / kg : 1
}
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.stats.days}:${run.earned}`,
  seed: run.seed,
  season: run.season,
  gentle: !!run.gentle,
  score: run.earned,
  when,
  days: run.stats.days,
  kg: Math.round(run.stats.kg),
  nights: run.stats.nights,
  storms: run.stats.storms,
  people: run.stats.people,
  km: Math.round(run.stats.km),
  at: run.over?.at || null,
})
