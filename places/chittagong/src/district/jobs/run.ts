import type { Run, Job, Site } from './types'
// One run: shifts in, money home, for ever. Plain data and pure changes, so it can be saved at any moment.
import { makeOffers } from './generator'
import { MEMORY, PAY, SCORE, START, TOOLS, TICKETS, DUES, CARE, CLOCK } from '../tuning'
import { clockAt, seasonAt } from './clock'
import { hash } from './rng'

/** who: 'man' or 'woman'. season: where the year starts. logbook: ships worked in earlier runs, kept by the player. */
export const newRun = ({
  seed,
  season,
  who = 'man',
  siteId = 0,
  logbook = [],
  storms = true,
}: {
  seed: string
  season: string
  who?: string
  siteId?: number
  logbook?: Run['logbook']
  storms?: boolean
}): Run => ({
  seed,
  season,
  who,
  siteId,
  storms,
  jobIndex: 0,
  reroll: 0,
  punches: 0,
  money: START.money,
  score: 0,
  streak: 1,
  bestStreak: 1,
  min: 0,
  phase: (hash(seed) % 1000) / 1000, // game minutes since the start, and where this run's tide table begins
  tickets: [...START.tickets],
  tools: { boots: 0, gloves: 0, headlamp: 0, radio: 0, bike: 0 },
  needs: { energy: 1, fuel: 1 },
  dues: { next: DUES.everyDays, paid: 0, short: 0 },
  aboard: { gang: 0, crew: 0, signaller: 0, clerk: 0, sareng: 0, people: 0 },
  recent: { types: [], sites: [], areas: [] },
  job: null,
  stage: 0,
  stageProgress: 0,
  jobClockS: 0,
  sim: null, // sim: the live yard, deck, crane, lighter or storm, so a shift resumes half done
  logbook: [...logbook],
  pose: null,
  safePose: null,
  stats: {
    jobs: 0,
    big: 0,
    moves: 0,
    rehandles: 0,
    tonnes: 0,
    people: 0,
    metres: 0,
    near: 0,
    failed: 0,
    ships: 0,
    tryouts: 0,
  },
  over: null,
})
export const offersFor = (sites: Site[], run: Run) => makeOffers(sites, { ...run, tickets: run.tickets })
export const seasonOf = (run: Run) => seasonAt(run.season, run.jobIndex)
export const clockOf = (run: Run) => clockAt(run.min, START.hourOfDay)
const gain = (run: Run, pts: number) => {
  const g = Math.round(pts * run.streak)
  run.score += g
  return g
}
const bump = (run: Run, by: number) => {
  run.streak = Math.min(SCORE.streakCap, Math.max(1, +(run.streak + by).toFixed(2)))
  run.bestStreak = Math.max(run.bestStreak, run.streak)
}
const push = (list: any, v: any, n: number) => [v, ...list.filter((x: any) => x !== v)].slice(0, n)
/** What is owed on the next due day: the mess and money home, a little more each time. */
export const dueAmount = (run: Run) =>
  Math.round(((DUES.rent + DUES.home) * Math.pow(1 + DUES.growth, run.dues.paid)) / 10) * 10

export const act = {
  reroll(run: Run) {
    run.reroll += 1
  },
  take(run: Run, job: Job) {
    Object.assign(run, { job, stage: 0, stageProgress: 0, jobClockS: 0, sim: null })
  },
  /** Game minutes pass (1 a real second). Energy drains while working; the due day comes round. Returns a note for the HUD or null. */
  time(run: Run, minutes: number, working = true) {
    run.min += minutes
    if (run.job) run.jobClockS += minutes
    if (working) run.needs.energy = Math.max(0, run.needs.energy - minutes / CARE.energyMin)
    const c = clockAt(run.min, START.hourOfDay)
    if (c.day > run.dues.next || (c.day === run.dues.next && c.hour >= DUES.hour)) return act.payDues(run)
    return null
  },
  /** Every fourth evening the mess and home are paid, by itself. Short is a punch on your card. */
  payDues(run: Run) {
    const due = dueAmount(run)
    run.dues.next += DUES.everyDays
    if (run.money >= due) {
      run.money -= due
      run.dues.paid += 1
      return { paid: due }
    }
    const part = run.money
    run.money = 0
    run.dues.short += 1
    run.dues.paid += 1
    const goesOn = act.punch(run)
    return { paid: part, short: due - part, goesOn }
  },
  /** Returns 'next' or 'done'. Boarding people is what unlocks their buttons: check can(run) before showing one. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage],
      p = s.p || {}
    if (s.kind === 'transfer' || s.kind === 'drive') run.siteId = s.site
    if (s.kind === 'board') {
      run.aboard[p.who] = (run.aboard[p.who] || 0) + (p.n || 1)
      if (p.signaller) run.aboard.signaller = 1
    }
    run.stage += 1
    run.stageProgress = 0
    run.sim = null
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  /** result: 0 to 1, how well the hard part went. moves, tonnes, people: what was really done. */
  complete(run: Run, { result = 1, moves = 0, rehandles = 0, tonnes = 0, people = 0 } = {}) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      k = (late ? PAY.lateFactor : 1) * (PAY.floor + (1 - PAY.floor) * Math.min(1, result))
    const got = gain(
        run,
        j.score * k + moves * SCORE.perMove + tonnes * SCORE.perTonne + people * SCORE.perPassenger,
      ),
      pay = Math.round((j.pay * k) / 10) * 10
    run.money += pay
    const S = run.stats
    Object.assign(S, {
      jobs: S.jobs + 1,
      big: S.big + (j.big ? 1 : 0),
      moves: S.moves + moves,
      rehandles: S.rehandles + rehandles,
      tonnes: S.tonnes + Math.round(tonnes),
      people: S.people + people,
      metres: S.metres + j.metres,
      ships: S.ships + (j.p.ship ? 1 : 0),
    })
    let ticket = null
    if (j.tryout && result >= 0.7 && !run.tickets.includes(j.tryout)) {
      run.tickets.push(j.tryout)
      ticket = j.tryout
      S.tryouts += 1
    }
    if (j.p.ship)
      run.logbook = [
        { ship: j.p.ship, berth: j.p.berth, moves, day: clockAt(run.min).day, seed: run.seed },
        ...run.logbook,
      ].slice(0, 200)
    if (!late && result >= 0.7) bump(run, SCORE.streakJob * (j.big ? 2 : 1))
    leave(run)
    return { score: got, pay, late: !!late, ticket }
  },
  /** A failed job costs streak. A failed big job, or harm you caused, punches your card too. Returns true if the run goes on. */
  fail(run: Run, { harm = false } = {}) {
    const big = run.job?.big
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run)
    return big || harm ? act.punch(run) : true
  },
  near(run: Run, closeness: number) {
    const g = gain(run, SCORE.near[0] + (SCORE.near[1] - SCORE.near[0]) * Math.min(1, Math.max(0, closeness)))
    bump(run, SCORE.streakNear)
    run.stats.near += 1
    return g
  },
  /** Your gate pass takes three punches. With the third the pass is taken and the run ends. Returns true if it goes on. */
  punch(run: Run) {
    run.punches += 1
    run.streak = 1
    if (run.punches >= START.punches) {
      run.over = { siteId: run.siteId, why: 'punches' }
      return false
    }
    return true
  },
  buy(run: Run, tool: keyof Run['tools']) {
    const t = TOOLS[tool],
      n = run.tools[tool]
    if (n >= t.price.length || run.money < t.price[n]) return false
    run.money -= t.price[n]
    run.tools[tool] += 1
    return true
  },
  /** Tickets are sold at the training centre by Gate 1 once you have done enough jobs, or won in a try-out. */
  ticket(run: Run, id: string) {
    const T = TICKETS[id as keyof typeof TICKETS]
    if (run.tickets.includes(id) || run.money < T.price || run.stats.jobs < ('minJobs' in T ? T.minJobs : 0))
      return false
    run.money -= T.price
    run.tickets.push(id)
    return true
  },
  tea(run: Run) {
    if (run.money < CARE.tea) return false
    run.money -= CARE.tea
    run.needs.energy = Math.min(1, run.needs.energy + CARE.teaEnergy)
    return true
  },
  meal(run: Run) {
    if (run.money < CARE.meal) return false
    run.money -= CARE.meal
    run.needs.energy = Math.min(1, run.needs.energy + CARE.mealEnergy)
    return true
  },
  /** At the mess. Six game hours pass and energy is full. The due day can come round while you sleep. */
  sleep(run: Run) {
    const note = act.time(run, CARE.sleepH * 60, false)
    run.needs.energy = 1
    return note
  },
}
/** Which buttons exist right now. Nobody gets Send without a gang, the landing guide without a signaller, the hours on tags without a clerk.
 *  nightBar: a lighter may cross the bars in the dark only with the sareng aboard, or with the radio at its second step. Otherwise it waits at the anchorage for dawn. */
export const can = (run: Run) => ({
  sendGang: run.aboard.gang > 0,
  guide: run.aboard.signaller > 0,
  hours: run.aboard.clerk > 0,
  sendCrew: run.aboard.crew > 0,
  nightBar: run.aboard.sareng > 0 || run.tools.radio >= 2,
})
function leave(run: Run) {
  const j = run.job!,
    at = j.stages.at(-1)!.site
  if (j.area) run.recent.areas = push(run.recent.areas, j.area, MEMORY.areas)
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
    aboard: { gang: 0, crew: 0, signaller: 0, clerk: 0, sareng: 0, people: 0 },
  })
}
export const toolAdds = (run: Run, t: keyof Run['tools']) =>
  run.tools[t] ? TOOLS[t].adds[run.tools[t] - 1] : 0
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.stats.jobs}:${run.score}`,
  seed: run.seed,
  season: run.season,
  who: run.who,
  score: run.score,
  when,
  bestStreak: run.bestStreak,
  days: clockAt(run.min).day,
  tickets: run.tickets.length,
  ...run.stats,
})
