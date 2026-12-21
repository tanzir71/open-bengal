// From reference/missions/run.js
// One run: seasons of sixteen played days, for ever, until three seasons fall short of the dues. Plain data and pure changes, so it can be saved at any moment.
import type { Lot, Tree } from './orchard'
export type Job = {
  type: string
  area?: string
  stages: Stage[]
  id: string
  kg: number
  crew: number
  slot: number
  metres: number
  expectedS: number
  heat: number
  night: boolean
  deadlineH: number | null
  timeLimitS: number | null
  score: number
  pay: number
  twists: string[]
  p: Record<string, any>
  big?: boolean
}
export type Stage = {
  kind: string
  site: number
  x: number
  z: number
  radiusM: number
  p: Record<string, any>
}
import { makeRng } from './rng.js'
import { plant, morning, ripen } from './orchard.js'
import { START, MEMORY, SCORE, YEARS, DAYS, HOMES, ORCHARD } from '../tuning.js'

const DOY = [41, 55, 71, 95, 112, 128, 135, 142, 145, 150, 161, 166, 175, 186, 196, 253] // day of the year of each played day, for ripening between them
const yearOf = (seed: string, season: number, gentle: boolean) => {
  const r = makeRng(`${seed}:year:${season}`),
    k =
      gentle && season === 1
        ? 'normal'
        : r.weighted(Object.keys(YEARS) as (keyof typeof YEARS)[], (q) => YEARS[q].w)!
  return { key: k, ...YEARS[k] }
}
/** Storm days and the Eid week are drawn from the seed when a season starts, so they can be shown on the calendar strip. */
const weatherOf = (seed: string, season: number, year: ReturnType<typeof yearOf>) => {
  const r = makeRng(`${seed}:weather:${season}`),
    storms = []
  for (let d = 2; d < 14; d++)
    if (r.next() < 0.16 * year.storms)
      storms.push({ day: d, hour: r.int(13, 18), strength: +(0.7 + 0.6 * r.next()).toFixed(2) })
  return { storms, holiday: r.int(8, 12) }
}

/** who: 'man' or 'woman', chosen on the new run screen and kept for the run. pickers: false switches night pickers off. */
export function newRun({
  seed,
  home = 'puthia',
  gentle = false,
  who = 'man',
  pickers = true,
}: {
  seed: string
  home?: string
  gentle?: boolean
  who?: string
  pickers?: boolean
}) {
  const H = HOMES[home as keyof typeof HOMES],
    year = yearOf(seed, 1, gentle),
    w = weatherOf(seed, 1, year)
  return {
    seed,
    home,
    gentle,
    who,
    pickers,
    season: 1,
    day: 0,
    hour: 5,
    year,
    storms: w.storms,
    holiday: w.holiday,
    siteKey: H.place,
    siteId: null as number | null,
    money: START.money,
    dues: START.dues,
    marks: START.marks,
    score: 0,
    earned: 0,
    streak: 1,
    bestStreak: 1,
    name: {} as Record<string, number>,
    gear: { sprayer: false, pump: false, crates: 0, phone: false, vehicle: 'cycle', dog: false },
    trees: plant(H, seed, year),
    lots: [] as Lot[],
    fallenKg: 0,
    permit: false,
    jobIndex: 0,
    reroll: 0,
    recent: { types: [] as string[], sites: [] as number[], areas: [] as string[] },
    aboard: { crew: 0, bepari: false, boxes: 0 },
    job: null as Job | null,
    stage: 0,
    stageProgress: 0,
    jobClockS: 0,
    pose: null as import('../sim/walk').Pose | null,
    safePose: null as import('../sim/walk').Pose | null,
    notes: [],
    seasons: [] as { season: number; year: string; earned: number; paid: number; short: boolean }[],
    stats: { jobs: 0, kgSold: 0, kgPicked: 0, kgLost: 0, dhaltaKg: 0, failed: 0, nights: 0, best: 0 },
    over: null as { season: number } | null,
  }
}
export type Base = ReturnType<typeof newRun>
const gain = (run: Base, pts: number) => {
  const g = Math.round(pts * run.streak)
  run.score += g
  return g
}
const bump = (run: Base, by: number) => {
  run.streak = Math.min(SCORE.streakCap, Math.max(1, +(run.streak + by).toFixed(2)))
  run.bestStreak = Math.max(run.bestStreak, run.streak)
}
const push = <T>(list: T[], v: T, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n)

export const act = {
  reroll(run: Base) {
    run.reroll += 1
  },
  take(run: Base, job: Job) {
    Object.assign(run, { job, stage: 0, stageProgress: 0, jobClockS: 0 })
  },
  /** Returns 'next' or 'done'. A crew boarding is what unlocks crew picking and the catch sheet: check run.aboard.crew > 0 before showing those buttons. */
  stageDone(run: Base) {
    const s = run.job!.stages[run.stage],
      p = s.p || {}
    if (s.kind === 'transfer') run.siteId = s.site
    if (s.kind === 'crew') run.aboard.crew += p.n
    if (s.kind === 'pack') run.aboard.boxes += p.boxes
    if (s.kind === 'deliver' && p.boxes) run.aboard.boxes = 0
    if (s.kind === 'deliver' || s.kind === 'train') run.aboard.crew = 0
    run.stage += 1
    run.stageProgress = 0
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  complete(run: Base, siteId: number) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      got = gain(run, j.score * (late ? 0.5 : 1)),
      pay = Math.round(j.pay * (late ? 0.5 : 1))
    run.money += pay
    run.earned += pay
    run.stats.jobs += 1
    if (!late) bump(run, SCORE.streakJob)
    leave(run, siteId)
    return got
  },
  fail(run: Base, siteId: number) {
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run, siteId)
  },
  /** Money from your own fruit: a sale at an arot, the kg desk, a courier box, the train, retail or pulp. dhalta: kg given away beyond 40 a maund. */
  sold(run: Base, taka: number, kg: number, dhalta = 0, haat: string | null = null) {
    run.money += taka
    run.earned += taka
    run.stats.kgSold += kg
    run.stats.dhaltaKg += dhalta
    gain(run, kg * SCORE.perKg)
    if (haat) run.name[haat] = Math.min(5, (run.name[haat] || 0) + kg / 2000)
  },
  spend(run: Base, taka: number) {
    run.money -= taka
    return run.money >= 0
  },
  /** Go to the next played day: fruit ripens, the orchard reacts, and after the last day the season is settled. Returns the morning card. */
  nextDay(run: Base) {
    const gap = DOY[run.day + 1] - DOY[run.day]
    run.lots = ripen(run.lots, run.day + 1, gap)
    run.fallenKg = 0
    run.permit = false
    if (run.day + 1 >= DAYS.length) return settle(run)
    run.day += 1
    run.hour = 5
    run.jobIndex += 0
    const notes = morning(run, run.trees, run.day)
    run.stats.kgLost += notes.reduce((a, n) => a + n.kg, 0)
    return { kind: 'morning', day: run.day, notes }
  },
}
/** End of season: pay the dues. Short is a mark; the third mark ends the run. Then a new year with its own weather. */
function settle(run: Base) {
  const paid = Math.min(run.money, run.dues),
    short = paid < run.dues,
    card = { kind: 'settle', season: run.season, earned: run.earned, dues: run.dues, paid, short }
  run.money -= paid
  if (short) {
    run.marks -= 1
    run.streak = 1
  }
  run.seasons.push({ season: run.season, year: run.year.key, earned: run.earned, paid, short })
  run.stats.best = Math.max(run.stats.best, run.earned)
  if (run.marks <= 0) {
    run.over = { season: run.season }
    return { ...card, over: true }
  }
  run.season += 1
  run.day = 0
  run.hour = 5
  run.earned = 0
  run.dues = Math.round((run.dues * START.duesGrow) / 1000) * 1000
  run.year = yearOf(run.seed, run.season, run.gentle)
  const w = weatherOf(run.seed, run.season, run.year)
  run.storms = w.storms
  run.holiday = w.holiday
  run.trees = plant(HOMES[run.home as keyof typeof HOMES], `${run.seed}:${run.season}`, run.year)
  run.lots = []
  morning(run, run.trees, 0)
  return card
}
function leave(run: Base, siteId: number) {
  const j = run.job!
  if (j.area) run.recent.areas = push(run.recent.areas, j.area, MEMORY.areas)
  run.recent.types = push(run.recent.types, j.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, siteId, MEMORY.sites)
  Object.assign(run, {
    job: null,
    stage: 0,
    stageProgress: 0,
    jobClockS: 0,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    siteId,
    aboard: { crew: 0, bepari: false, boxes: 0 },
  })
}
/** What the player can do right now. A pickup changes the verbs: show a button only while its line here is true.
 *  crew: hands aboard, so the crew picks with ropes and baskets and someone holds the catch sheet. boxes: courier boxes to hand in.
 *  sprayer, pump, phone, dog: bought gear. hiredSpray: no sprayer, so a spray job lends one for the day. */
export const can = (run: Base) => ({
  crewPick: run.aboard.crew > 0,
  sheet: run.aboard.crew > 0,
  ropes: Math.min(run.aboard.crew, 3),
  handIn: run.aboard.boxes > 0,
  sprayer: run.gear.sprayer,
  hiredSpray: !run.gear.sprayer && run.job?.type === 'spray',
  pump: run.gear.pump,
  phoneOrders: run.gear.phone,
  dog: run.gear.dog,
  cart: run.gear.vehicle,
})
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Base, when = 0) => ({
  id: `${run.seed}:${run.season}:${run.score}`,
  seed: run.seed,
  home: run.home,
  seasons: run.season,
  score: run.score,
  best: run.stats.best,
  when,
  kgSold: run.stats.kgSold,
  dhaltaKg: Math.round(run.stats.dhaltaKg),
  jobs: run.stats.jobs,
})
export { DOY, ORCHARD }

export type Row = ReturnType<typeof summary>

import { makeOffers, type Site } from './generator'
export const offersFor = (sites: Site[], run: Base) =>
  makeOffers(sites, { ...run, siteId: run.siteId ?? sites.find((s) => s.key === run.siteKey)!.id })
