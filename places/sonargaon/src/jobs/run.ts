// One run: throws of the loom, for ever. Plain data and pure changes, so it can be saved at any moment.
import type { Site, Deed, Cause } from './types'
import type { Walker } from '../sim/walk'
import { askFor, booksAfter, motifsAt, papersMissing, rentOf, townAt, worthAt, nice } from './timeline.js'
import {
  RIDES,
  CAUSES,
  DUES,
  duesAt,
  ERAS,
  FUTURE,
  GOODS,
  HOME,
  LAND,
  LOOM,
  MEMORY,
  SCORE,
  START,
  STIR,
  TRADE,
} from '../tuning.js'

export const newRun = ({ seed, who = 'f', loom = 42 }: { seed: string; who?: string; loom?: number }) => ({
  seed,
  who,
  hire: '',
  told: [] as number[],
  era: START.era,
  siteId: loom,
  loom,
  throws: 0,
  clocks: ERAS.map(() => 0),
  seenAt: ERAS.map(() => 0),
  open: ERAS.flatMap((e, i) => (e.opens === 0 ? [i] : [])),
  purse: START.purse.slice(),
  deeds: [] as Deed[],
  causes: [] as Cause[],
  chests: [] as { plot: number; era: number; goods: string[] }[],
  cart: [] as Item[],
  sold: {} as Record<string, number>,
  motifs: [] as string[],
  parts: { spool: 0, cart: 0, wax: 0, bell: 0 },
  spoolM: START.spoolM,
  stir: 0,
  lives: START.lives,
  dues: { n: 0, paid: 0, inThrows: DUES.every },
  jobIndex: 0,
  reroll: 0,
  score: 0,
  streak: 1,
  bestStreak: 1,
  aboard: { witnesses: 0, people: 0 },
  recent: { types: [] as string[], sites: [] as number[], areas: [] as string[], eras: [] as number[] },
  job: null as Job | null,
  stage: 0,
  stageProgress: 0,
  jobClockS: 0,
  dayS: 0,
  food: 1,
  thread: null as Walker | null, // written by the game at each save. thread: the way walked today, as [x, z] pairs, and where it is cut
  pose: null,
  safePose: null as Walker | null,
  stats: { jobs: 0, home: 0, metres: 0, near: 0, failed: 0, cuts: 0, stranded: 0, bought: 0, best: 0 },
  over: null as { throws: number } | null,
})

export type Item = { good: string; old: boolean }
export type Stage = {
  kind: string
  site: number
  x: number
  z: number
  radiusM: number
  p: Record<string, any>
}
export type Job = {
  id: string
  type: string
  era: number
  where: number
  stages: Stage[]
  people: number
  area?: string
  deed: Pick<Deed, 'plot' | 'era'> | null
  cause: Cause | null
  twists: string[]
  expectedS: number
  dayS: number[]
  timeLimitS: number | null
  pay: number
  score: number
  p: Record<string, any>
  metres: number
  slot: number
  throws: number
}
export type Run = ReturnType<typeof newRun>
export type News = {
  rent: number
  rows: number[][]
  seasons: number
  dues: null | { amount: number; paid: boolean }
  opened: number[]
}
import { makeOffers } from './generator'
export const offersFor = makeOffers
export const cartRoom = (run: Run) =>
  LOOM.cart.steps[run.parts.cart] +
  (RIDES[run.hire as keyof typeof RIDES]?.loads ?? 0) -
  run.cart.reduce((a, g) => a + GOODS[g.good].w, 0)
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
const stir = (run: Run, by: number) => {
  run.stir = +Math.min(STIR.max, Math.max(0, run.stir + by)).toFixed(2)
}
const pay = (run: Run, n: number) => {
  if (run.purse[run.era] < n) return false
  run.purse[run.era] -= n
  return true
}

export const act = {
  // ---------- the loom
  /** Throw to another stop, or stay the night at this one. Returns what the munshi has to say: rent kept, dues taken, stops opened. */
  jump(sites: Site[], run: Run, era: number) {
    if (!run.open.includes(era)) return null
    run.throws += 1
    run.hire = ''
    run.era = era
    run.clocks[era] += 1
    run.siteId = run.loom
    run.sold = {}
    run.dayS = 0
    run.thread = null
    stir(run, -STIR.calmPerThrow)
    const town = townAt(sites, run, era),
      seasons = Math.min(LAND.rentCap, run.throws - run.seenAt[era]),
      rows = town.map((p) => [p.id, rentOf(p) * seasons]).filter((r) => r[1]),
      rent = rows.reduce((a, r) => a + r[1], 0)
    run.seenAt[era] = run.throws
    run.purse[era] += rent
    const news: News = { rent, rows, seasons, dues: null, opened: [] }
    run.dues.inThrows -= 1
    if (run.dues.inThrows <= 0) {
      const n = duesAt(run.dues.n),
        ok = run.purse[HOME] >= n
      run.dues.inThrows = DUES.every
      if (ok) {
        run.purse[HOME] -= n
        run.dues.n += 1
        run.dues.paid += 1
        gain(run, SCORE.dues)
        for (const [i, e] of ERAS.entries())
          if (e.opens <= run.dues.paid && !run.open.includes(i)) {
            run.open = [...run.open, i].sort()
            news.opened.push(i)
          }
      } else {
        run.lives -= 1
        run.streak = 1
        if (run.lives <= 0) run.over = { throws: run.throws }
      }
      news.dues = { amount: n, paid: ok }
    }
    run.stats.best = Math.max(run.stats.best, worthAt(townAt(sites, run, HOME)))
    return news
  },
  /** Stay the night out there, on a job that says so. A new day at the same stop. It counts as a throw, and the thread stays where it lies. */
  stay(sites: Site[], run: Run, site: number) {
    const { thread } = run,
      news = act.jump(sites, run, run.era)
    run.siteId = site
    run.thread = thread
    return news
  },
  // ---------- land. Only what this stop's purse can pay
  buy(sites: Site[], run: Run, plot: number) {
    const p = townAt(sites, run, run.era)[plot],
      ask = askFor(run, run.era, p)
    if (!ask || !pay(run, ask)) return false
    run.deeds.push({ plot, era: run.era, paper: 0, paid: ask })
    run.stats.bought += 1
    stir(run, STIR.buy)
    gain(run, SCORE.plot)
    return true
  },
  paperCost: (run: Run, _deed?: Deed) => nice(ERAS[run.era].base * LAND.paper),
  /** At the land office, at any stop the deed has reached unbroken. */
  paper(sites: Site[], run: Run, i: number) {
    const d = run.deeds[i]
    if (
      !d ||
      d.era > run.era ||
      !papersMissing(d) ||
      townAt(sites, run, run.era)[d.plot].state !== 'mine' ||
      !booksAfter(ERAS[run.era].year) ||
      !pay(run, act.paperCost(run, d))
    )
      return false
    d.paper += 1
    return true
  },
  canBuild(sites: Site[], run: Run, plot: number, kind: string) {
    const s = sites[plot],
      C = CAUSES[kind],
      p = townAt(sites, run, run.era)[plot]
    return (
      p.state === 'mine' &&
      (!C.water || s.water <= C.water) &&
      (kind !== 'bandh' || s.bank) &&
      run.causes.filter((c) => c.plot === plot && !c.town).length < 2 &&
      !run.causes.some((c) => c.plot === plot && c.kind === kind)
    )
  },
  buildCost: (run: Run, kind: string) => nice(ERAS[run.era].base * CAUSES[kind].cost),
  build(sites: Site[], run: Run, plot: number, kind: string) {
    if (!act.canBuild(sites, run, plot, kind) || !pay(run, act.buildCost(run, kind))) return false
    run.causes.push({ plot, kind, era: run.era })
    stir(run, STIR.cause)
    act.findMotifs(sites, run)
    return true
  },
  /** New patterns in the cloth since the last look. */
  findMotifs(sites: Site[], run: Run) {
    const found = motifsAt(sites, run, 9999)
      .map((m) => m.key + ':' + m.area)
      .filter((k) => !run.motifs.includes(k))
    run.motifs.push(...found)
    for (const _ of found) gain(run, SCORE.motif)
    return found
  },
  sell(sites: Site[], run: Run, plot: number) {
    const p = townAt(sites, run, run.era)[plot]
    if (p.state !== 'mine') return 0
    const n = nice(p.price * LAND.sellBack)
    const d = run.deeds.find(
      (d) => d.plot === p.id && d.era === p.deed!.era && (d.soldAt ?? Infinity) > run.era,
    )
    if (!d) return 0
    d.soldAt = run.era
    run.purse[run.era] += n
    return n
  },
  // ---------- goods
  take(run: Run, good: string) {
    const n = GOODS[good].buy[run.era]
    if (!n || cartRoom(run) < GOODS[good].w || !pay(run, n)) return false
    run.cart.push({ good, old: false })
    return true
  },
  priceOf(run: Run, item: Item) {
    const n = (item.old ? GOODS[item.good].old : GOODS[item.good].fresh)[run.era]
    return Math.floor(n * TRADE.glut ** (run.sold[item.good] || 0))
  },
  trade(run: Run, i: number) {
    const it = run.cart[i],
      n = it && act.priceOf(run, it)
    if (!n) return 0
    run.cart.splice(i, 1)
    run.sold[it.good] = (run.sold[it.good] || 0) + 1
    run.purse[run.era] += n
    stir(run, GOODS[it.good].stir)
    return n
  },
  /** One chest a plot. Only on your own ground. */
  bury(sites: Site[], run: Run, plot: number) {
    if (
      townAt(sites, run, run.era)[plot].state !== 'mine' ||
      run.chests.some((c) => c.plot === plot) ||
      !run.cart.length
    )
      return false
    run.chests.push({ plot, era: run.era, goods: run.cart.splice(0, TRADE.chest).map((g) => g.good) })
    return true
  },
  dig(sites: Site[], run: Run, plot: number) {
    const c = run.chests.find((q) => q.plot === plot && q.era <= run.era)
    if (!c || townAt(sites, run, run.era)[plot].state !== 'mine') return 0
    const old = ERAS[run.era].year - ERAS[c.era].year >= TRADE.oldAfter
    let n = 0
    while (c.goods.length && cartRoom(run) >= GOODS[c.goods[0]].w) {
      run.cart.push({ good: c.goods.shift()!, old })
      n++
    }
    if (!c.goods.length) run.chests = run.chests.filter((q) => q !== c)
    return n
  },
  /** Loom parts, sold only at the hundredth year. */
  improve(run: Run, part: keyof typeof LOOM) {
    const L = LOOM[part],
      i = run.parts[part]
    if (run.era !== FUTURE || i >= L.cost.length || !pay(run, L.cost[i])) return false
    run.parts[part] += 1
    if (part === 'spool') run.spoolM = L.steps[i + 1]
    return true
  },
  // ---------- jobs
  reroll(run: Run) {
    run.reroll += 1
  },
  accept(run: Run, job: Job) {
    Object.assign(run, { job, stage: 0, stageProgress: 0, jobClockS: 0 })
  },
  /** Returns 'next' or 'done'. Witnesses aboard are what unlocks Swear: check run.aboard.witnesses > 0 before showing its button. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage],
      p = s.p || {}
    if (s.kind === 'board') run.aboard[p.who === 'witnesses' ? 'witnesses' : 'people'] += p.n
    if (!['jump', 'buy', 'sleep'].includes(s.kind)) run.siteId = s.site
    run.stage += 1
    run.stageProgress = 0
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  complete(sites: Site[], run: Run) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      got = gain(run, j.score * (late ? 0.5 : 1) + j.people * SCORE.perPerson)
    run.purse[j.era] += Math.round(j.pay * (late ? 0.5 : 1))
    if (j.deed) {
      run.deeds.push({ ...j.deed, paper: booksAfter(ERAS[j.deed.era].year), paid: 0 })
      run.stats.bought += 1
      stir(run, STIR.buy)
    }
    if (j.cause) {
      run.causes.push({ ...j.cause, town: true })
      stir(run, STIR.cause / 2)
      act.findMotifs(sites, run)
    }
    if (j.type === 'paper' && j.p.own !== null && run.deeds[j.p.own]) run.deeds[j.p.own].paper += 1
    run.stats.jobs += 1
    run.stats.home += j.people
    if (!late) bump(run, SCORE.streakJob)
    leave(run)
    return got
  },
  fail(run: Run) {
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run)
  },
  near(run: Run, closeness: number) {
    const g = gain(run, SCORE.near[0] + (SCORE.near[1] - SCORE.near[0]) * Math.min(1, Math.max(0, closeness)))
    bump(run, SCORE.streakNear)
    run.stats.near += 1
    return g
  },
  /** Dusk with the thread cut or the player too far out. The cart is lost, the job fails, the night is spent at this stop. Never a life. */
  strand(sites: Site[], run: Run) {
    run.cart = []
    run.stats.stranded += 1
    if (run.job) act.fail(run)
    run.streak = 1
    return act.jump(sites, run, run.era)
  },
}
function leave(run: Run) {
  const j = run.job!
  if (j.area) run.recent.areas = push(run.recent.areas, j.area, MEMORY.areas)
  if (j.deed) run.recent.eras = push(run.recent.eras, j.where, 2)
  run.recent.types = push(run.recent.types, j.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, run.siteId, MEMORY.sites)
  Object.assign(run, {
    job: null as Job | null,
    stage: 0,
    stageProgress: 0,
    jobClockS: 0,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    aboard: { witnesses: 0, people: 0 },
  })
}
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.throws}:${run.score}`,
  seed: run.seed,
  score: run.score,
  when,
  bestStreak: run.bestStreak,
  throws: run.throws,
  dues: run.dues.paid,
  plots: new Set(run.deeds.map((d) => d.plot)).size,
  motifs: run.motifs.length,
  worth: run.stats.best,
  ...run.stats,
})
