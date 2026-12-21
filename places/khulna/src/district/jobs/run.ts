import type { Place } from '../world/world'
import type { Season, Host } from '../../district'
import { YEAR } from '../tuning'
export interface Stage {
  kind: string
  site: number
  p: Record<string, any>
  [k: string]: any
}
export interface Job {
  type: string
  big: boolean
  pay: number
  score: number
  metres: number
  timeLimitS: number | null
  twists: string[]
  stages: Stage[]
  [k: string]: any
}
export type Run = ReturnType<typeof newRun>
import { makeOffers, seasonOn } from './generator'
export const offersFor = (sites: Place[], run: Run) => makeOffers(sites, { ...run, stock: run.farm.store })
// One run: a homestead, a clock and jobs in, score out, for ever. Plain data and pure changes, so it can be saved at any moment.

import { newFarm, passTime, fireflyCount } from '../farm/farm'
import { CLOCK, MEMORY, PAY, SCORE, START, TOOLS } from '../tuning'

/** home: the home place from places.json (the one with a `home` block). who: 'man' or 'woman'. */
export const newRun = ({
  seed,
  season = 'monsoon',
  who = 'woman',
  home,
  cards = [],
}: {
  seed: string
  season?: Season
  who?: string
  home: Place
  cards?: string[]
}) => ({
  seed,
  season,
  who,
  siteId: home.id,
  homeId: home.id,
  jobIndex: 0,
  reroll: 0,
  lives: START.lives,
  money: START.money,
  score: 0,
  streak: 1,
  bestStreak: 1,
  day: 0,
  minute: CLOCK.startMin,
  farm: newFarm({ seed, home: home.home, season, ducks: START.ducks, hens: START.hens }),
  aboard: { crew: 0, ducks: 0, flies: 0 },
  recent: { types: [] as string[], sites: [] as number[], areas: [] as number[] },
  job: null as Job | null,
  stage: 0,
  stageProgress: 0,
  jobClockS: 0,
  sim: null as any, // sim: the live night, breach or sweep, so a job resumes half done
  tools: { jar: 0, bhar: 0, pitcher: 0, net: 0, lamp: 0, van: 0, tank: 0 },
  needs: { energy: 1, van: 1 },
  cards: [...cards], // firefly cards found so far, in this run or any before it
  pose: null,
  safePose: null,
  stats: {
    jobs: 0,
    big: 0,
    sold: 0,
    flies: 0,
    bestNight: 0,
    kg: 0,
    sacks: 0,
    metres: 0,
    near: 0,
    failed: 0,
    newCards: 0,
    days: 0,
  },
  over: null as { siteId: number; day: number } | null,
})
export const seasonOf = (run: Run) => seasonOn(run.season, run.day)
/** The offers read the farm's store, so the calm one can ask for what you hold. */
const gain = (run: Run, pts: number) => {
  const g = Math.round(pts * run.streak)
  run.score += g
  return g
}
const bump = (run: Run, by: number) => {
  run.streak = Math.min(SCORE.streakCap, Math.max(1, +(run.streak + by).toFixed(2)))
  run.bestStreak = Math.max(run.bestStreak, run.streak)
}
const push = <T>(list: T[], v: T, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n)

export const act = {
  /** Game minutes go by: the farm grows, eggs are laid, the year turns. Returns the farm's events for the log and the small numbers. */
  wait(run: Run, minutes: number, env = {}) {
    const F = run.farm,
      before = F.day,
      ev = passTime(F, minutes, { ...env, season: seasonOn(run.season, F.day) })
    run.day = F.day
    run.minute = F.minute
    F.season = seasonOn(run.season, run.day)
    if (F.day !== before) run.stats.days = F.day
    const n = ev.find((e) => e.k === 'fireflies')
    if (n) run.stats.bestNight = Math.max(run.stats.bestNight, n.n!)
    return ev
  },
  /** Sleep in the house until sunrise. Energy comes back. */
  sleep(run: Run) {
    const F = run.farm,
      rise = CLOCK.sun[F.season][0],
      m = F.minute < rise ? rise - F.minute : 24 * 60 - F.minute + rise
    run.needs.energy = 1
    return act.wait(run, m)
  },
  reroll(run: Run) {
    run.reroll += 1
  },
  take(run: Run, job: Job) {
    Object.assign(run, { job, stage: 0, stageProgress: 0, jobClockS: 0, sim: null })
  },
  /** Returns 'next' or 'done'. Boarding the crew is what unlocks the chain and the call: check can(run:Run) before showing a button. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage],
      p = s.p || {}
    if (s.kind === 'transfer' || s.kind === 'drive') run.siteId = s.site
    if (s.kind === 'board' && p.who === 'crew') run.aboard.crew += p.n
    if (s.kind === 'herd') run.aboard.ducks += p.n
    if (s.kind === 'deliver' && p.who === 'crew') run.aboard.crew = 0
    if (s.kind === 'deliver') run.aboard.ducks = 0
    run.stage += 1
    run.stageProgress = 0
    run.sim = null
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  /** result: 0 to 1, how well the hard part went. Selling pays through sell(), not here. */
  complete(run: Run, { result = 1, kg = 0, flies = 0, sacks = 0 } = {}) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      k = (late ? 0.5 : 1) * (0.4 + 0.6 * Math.min(1, result)),
      got = gain(run, j.score * k + kg * SCORE.perKg + flies * SCORE.perFirefly + sacks * SCORE.perSack),
      pay = Math.round(j.pay * k)
    run.money += pay
    Object.assign(run.stats, {
      jobs: run.stats.jobs + 1,
      big: run.stats.big + (j.big ? 1 : 0),
      kg: +(run.stats.kg + kg).toFixed(1),
      flies: run.stats.flies + flies,
      sacks: run.stats.sacks + sacks,
      metres: run.stats.metres + j.metres,
    })
    if (!late && result >= 0.7) bump(run, SCORE.streakJob * (j.big ? 2 : 1))
    leave(run)
    return { score: got, pay }
  },
  /** A failed job costs a third of the streak step, and one mark of your good name if it was a big one or a promise to a buyer. */
  fail(run: Run, { mark = run.job?.big } = {}) {
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run)
    return mark ? act.loseMark(run) : true
  },
  near(run: Run, closeness: number) {
    const g = gain(run, SCORE.near[0] + (SCORE.near[1] - SCORE.near[0]) * Math.min(1, Math.max(0, closeness)))
    bump(run, SCORE.streakNear)
    run.stats.near += 1
    return g
  },
  /** Your good name has three marks. With none left no buyer in Khulna will deal with you. Returns true if the run goes on. */
  loseMark(run: Run) {
    run.lives -= 1
    run.streak = 1
    if (run.lives <= 0) {
      run.over = { siteId: run.siteId, day: run.day }
      return false
    }
    return true
  },
  /** Stand still in the dark at a place's firefly corner. Returns the points, or 0 if you already have it. */
  card(run: Run, key: string) {
    if (run.cards.includes(key)) return 0
    run.cards.push(key)
    run.stats.newCards += 1
    return gain(run, SCORE.card)
  },
  sold(run: Run, taka: number, pieces = 0) {
    run.money += taka
    run.stats.sold += taka
    return gain(run, pieces * SCORE.perPiece)
  },
  buy(run: Run, tool: keyof typeof TOOLS) {
    const t = TOOLS[tool],
      n = run.tools[tool]
    if (n >= t.price.length || run.money < t.price[n]) return false
    run.money -= t.price[n]
    run.tools[tool] += 1
    if (tool === 'pitcher')
      (run.farm as import('../farm/farm').Farm).tools = { pitcher: t.adds[run.tools[tool] - 1] }
    return true
  },
  spend(run: Run, taka: number) {
    if (run.money < taka) return false
    run.money -= taka
    return true
  },
}
/** Which buttons exist right now. The chain and the call need the crew; the jar light needs fireflies in the jar. */
export const can = (run: Run) => ({
  chain: run.aboard.crew > 0 && run.job?.type === 'bandh',
  call: run.aboard.crew > 0 && run.job?.type === 'ber',
  graze: run.aboard.ducks > 0 || run.farm.ducks.out,
  jarLight: run.aboard.flies > 0,
})
function leave(run: Run) {
  const j = run.job!,
    at = j.stages.at(-1)!.site
  if (j.big) run.recent.areas = push(run.recent.areas, at, MEMORY.areas)
  run.recent.types = push(run.recent.types, j.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, at, MEMORY.sites)
  Object.assign(run, {
    job: null,
    stage: 0,
    stageProgress: 0,
    jobClockS: 0,
    sim: null,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    siteId: at,
    aboard: { crew: 0, ducks: 0, flies: 0 },
  })
}
export const toolAdds = (run: Run, t: keyof typeof TOOLS) =>
  run.tools[t] ? TOOLS[t].adds[run.tools[t] - 1] : 0
/** The row kept in Past runs and drawn on the share card. fireflies: the best night on your own land. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.stats.jobs}:${run.score}`,
  seed: run.seed,
  season: run.season,
  score: run.score,
  when,
  bestStreak: run.bestStreak,
  cards: run.cards.length,
  fireflies: run.stats.bestNight,
  tonight: fireflyCount(run.farm),
  ...run.stats,
})
