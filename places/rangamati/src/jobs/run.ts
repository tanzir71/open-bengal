// One run: days in, taka out, for ever. Plain data and small changes, so it can be saved at any moment.
import { makeOffers } from './generator'
import { level, season, forward } from './calendar'
import { tip } from './comfort'
import { value } from './fishing'
import { CLOCK, COMFORT, FUEL, JOMA, MEMORY, RIDE, SHOP, START } from '../tuning'

import type { Id } from '../world'
import type { Ride } from '../tuning'
import type { Setup, Run, Job, By, Atlas } from './types'
export const newRun = ({ seed, who = 'driver', siteId, day = START.day }: Setup): Run => ({
  seed,
  who,
  siteId,
  day,
  startDay: day,
  hour: START.hour,
  level: level(day),
  jobIndex: 0,
  reroll: 0,
  money: START.money,
  earned: 0,
  marks: 0,
  paidDays: 0,
  owns: { road: 'cng', water: 'boat' },
  parked: { road: siteId, water: siteId },
  fuel: { octane: START.octane, diesel: START.diesel },
  cans: 0,
  wood: START.wood,
  food: START.food,
  fish: 0,
  rui: 0,
  ice: false,
  hull: START.hull,
  rest: 0.7,
  aboard: { people: 0, guide: false, fisher: false },
  comfort: COMFORT.start,
  recent: { types: [], sites: [], areas: [] },
  job: null,
  stage: 0,
  jobClockS: 0,
  cards: {},
  unsold: 0,
  told: [],
  sold: {},
  pose: null, // written by the game at each save
  safePose: null, // the last quiet spot. Resume here if the pose was in a squall or near the herd
  stats: { jobs: 0, late: 0, people: 0, metres: 0, kg: 0, nights: 0, dry: 0 },
  over: null,
})
export const has = (run: Run) => ({
  road: run.parked.road === run.siteId,
  water: run.parked.water === run.siteId,
})
export const rides = (run: Run) => ({ road: RIDE[run.owns.road], water: RIDE[run.owns.water] })
export const offersFor = (atlas: Atlas, run: Run) =>
  makeOffers(atlas, { ...run, has: has(run), ride: rides(run), areaOf: (id) => atlas.site(id).area })
/** What the owner wants at the next dawn. A mark in the book can be cleared by paying one extra day. */
export const joma = (run: Run) => JOMA.at(run.day - run.startDay)
const push = <T>(list: T[], v: T, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n),
  earn = (run: Run, tk: number) => {
    run.money += tk
    run.earned += Math.max(0, tk)
    return tk
  }

export const act = {
  reroll(run: Run) {
    run.reroll += 1
  },
  take(run: Run, job: Job) {
    Object.assign(run, { job, stage: 0, jobClockS: 0, comfort: COMFORT.start + (run.rest - 0.5) * 0.2 })
  },
  /** Time passes while driving, waiting or fishing. Returns the number of dawns that went by: call dawn once for each. */
  pass(run: Run, seconds: number) {
    run.hour = forward(run.hour, seconds)
    if (run.job) run.jobClockS += seconds
    let n = 0
    while (run.hour >= 24 + CLOCK.jomaHour) {
      run.hour -= 24
      n++
    }
    return n
  },
  burn(run: Run, by: By, metres: number) {
    const R = RIDE[run.owns[by]],
      want = (metres / 1000) * R.use,
      have = run.fuel[R.fuel]
    run.fuel[R.fuel] = Math.max(0, +(have - want).toFixed(3))
    run.stats.metres += metres
    if (want > have && have >= 0) {
      run.stats.dry += 1
      return ((want - have) / R.use) * 1000
    }
    return 0
  }, // returns the metres still to go on the paddle
  /** price: Tk a litre at this place. */
  buyFuel(run: Run, by: By, litres: number, price: number) {
    const R = RIDE[run.owns[by]],
      q = Math.min(litres, R.tank - run.fuel[R.fuel], run.money / price)
    if (q <= 0) return 0
    run.fuel[R.fuel] += q
    run.money -= Math.ceil(q * price)
    return q
  },
  /** Returns 'next' or 'done'. People coming aboard change what you can do: run.aboard.fisher opens the big net, run.aboard.guide shows shoals and hidden falls on the chart. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage],
      p = s.p || {}
    if (s.kind === 'board') {
      if (p.who === 'guide') run.aboard.guide = true
      else if (p.who === 'fisher') {
        run.aboard.fisher = true
        run.aboard.people += 1
      } else run.aboard.people += p.n
    }
    if (s.kind === 'camp') run.stats.nights += 1
    run.stage += 1
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  complete(run: Run, siteId: Id) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      pay = Math.round((j.pay * (late ? 0.6 : 1)) / 10) * 10,
      extra = late ? 0 : tip(j.pay, run.comfort)
    earn(run, pay + extra)
    run.stats.jobs += 1
    run.stats.people += j.people
    if (late) run.stats.late += 1
    const open = j.stages.at(-1)!.p.opens
    if (open) run.sold[siteId] = run.day + open
    leave(run, siteId)
    return { pay, tip: extra, late: !!late }
  },
  fail(run: Run, siteId: Id) {
    leave(run, siteId)
  },
  /** Dawn: the owner comes for the joma. Pays what is due, clears old marks if there is money, or takes a mark. clear: pay one day extra to wipe a red mark, the second button in the joma book. Left out, it happens whenever there is money to spare. Returns false when the run is over. */
  dawn(run: Run, clear?: boolean) {
    const due = joma(run)
    run.day += 1
    run.level = level(run.day)
    run.reroll = 0
    let paid = false
    if (run.money >= due) {
      run.money -= due
      run.paidDays += 1
      paid = true
      if (run.marks && (clear ?? run.money >= due * 2) && run.money >= due) {
        run.money -= due
        run.marks -= 1
      }
    } else run.marks += 1
    run.last = { due, paid }
    if (run.marks >= JOMA.marks) {
      run.over = { siteId: run.siteId, day: run.day - run.startDay }
      return false
    }
    return true
  },
  /** A helper brings the other vehicle to a ghat that has both a road and a jetty. */
  send(run: Run, by: By, metres: number) {
    const cost = 60 + Math.round(((metres / 1000) * 40) / 10) * 10
    if (run.money < cost) return 0
    run.money -= cost
    run.parked[by] = run.siteId
    return cost
  },
  card(run: Run, placeId: Id, when: string) {
    const k = `${placeId}|${when}`
    if (run.cards[k]) return false
    run.cards[k] = run.day
    run.unsold += 1
    return true
  },
  /** At any bazar or landing. what: 'food', 'wood', 'ice' or 'can'. Returns false if there is no money or no room. */
  buy(run: Run, what: 'food' | 'can' | 'wood' | 'ice') {
    const full = { food: false, wood: run.wood >= SHOP.maxWood, can: run.cans >= SHOP.maxCans, ice: run.ice }[
      what
    ]
    if (full || run.money < SHOP[what]) return false
    run.money -= SHOP[what]
    if (what === 'food') run.food += SHOP.meals
    else if (what === 'wood') run.wood += 1
    else if (what === 'can') run.cans += 1
    else run.ice = true
    return true
  },
  /** A boatyard or a workshop. Mends as much of the hull as the money allows, a tenth at a time. */
  mend(run: Run) {
    let n = 0
    while (run.hull < 0.999 && run.money >= SHOP.repair) {
      run.hull = Math.min(1, +(run.hull + 0.1).toFixed(2))
      run.money -= SHOP.repair
      n++
    }
    return n
  },
  /** New postcards sell once each, at any bazar. */
  sellCards(run: Run) {
    const tk = run.unsold * SHOP.card
    run.unsold = 0
    return earn(run, tk)
  },
  /** The whole catch, at a landing. share: the part that is yours, half when a fisher is aboard. */
  sellFish(run: Run, share = 1) {
    const tk = Math.round((value(run.fish, run.hour % 24, run.ice, run.rui) * share) / 10) * 10
    Object.assign(run, { fish: 0, rui: 0, ice: false })
    return earn(run, tk)
  },
  /** Buy a better boat at a boatyard. The old one goes back to its owner and the joma stays the same. */
  upgrade(run: Run, by: By, key: Ride) {
    const R = RIDE[key]
    if (!('price' in R) || !R.price || run.money < R.price || run.owns[by] === key) return false
    run.money -= R.price
    run.owns[by] = key
    return true
  },
}
function leave(run: Run, siteId: Id) {
  const j = run.job!
  if (j.area) run.recent.areas = push(run.recent.areas, j.area, MEMORY.areas)
  run.recent.types = push(run.recent.types, j.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, siteId, MEMORY.sites)
  Object.assign(run, {
    job: null,
    stage: 0,
    jobClockS: 0,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    siteId,
    aboard: { people: 0, guide: false, fisher: false },
  })
  run.parked[j.by] = siteId
}
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.stats.jobs}:${run.earned}`,
  seed: run.seed,
  who: run.who,
  score: run.earned,
  days: run.day - run.startDay,
  ended: season(run.day).month,
  cards: Object.keys(run.cards).length,
  when,
  ...run.stats,
})
