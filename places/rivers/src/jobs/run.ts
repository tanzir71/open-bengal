import type { BoatKey, SEASONS } from '../tuning'
import type { Boat } from '../sim/boat'
export type Season = keyof typeof SEASONS
export type Start = {
  seed: string
  season: Season
  siteId: number
  majhi?: string
  gunfire?: 'on' | 'searchlight'
}
export type Stage = {
  kind: string
  site: number
  x: number
  z: number
  radiusM: number
  p: { at?: string; n?: number; who?: string; secondsEach?: number; shooters?: number; [k: string]: unknown }
}
export type Job = {
  id: string
  type: string
  slot: number
  stages: Stage[]
  legs: { from: number; to: number; m: number; depthM: number }[]
  totalM: number
  need: { seats: number; waveM: number }
  boat: { loan: BoatKey | null; plan: string; ok: boolean; hire: string[] }
  mods: string[]
  heat: number
  expectedS: number
  timeLimitS: number | null
  cans: number
  pay: number
  score: number
  danger: { shooters: number; aimWarnS: number; waveM: number }
  p: Record<string, unknown>
  stretch?: string
  people?: number
}
export type Run = ReturnType<typeof newRun>
export type Summary = ReturnType<typeof summary>
// One run: jobs in, score out, forever. Pure state changes, no clock, no DOM, so it can be saved at any moment.

import { BOATS, FIRE, MEMORY, SCORE, STARTER } from '../tuning'

/** @param {{seed:string, season:string, siteId:number, majhi?:string, gunfire?:'on'|'searchlight'}} o */
export function newRun(o: Start) {
  return {
    seed: o.seed,
    season: o.season,
    majhi: o.majhi || 'majhi',
    gunfire: o.gunfire || 'on',
    jobIndex: 0,
    siteId: o.siteId,
    reroll: 0,
    boat: STARTER as BoatKey,
    owned: [STARTER] as BoatKey[],
    lost: [] as BoatKey[],
    stroke: -10,
    boatsLeft: SCORE.boats,
    score: 0,
    streak: SCORE.streakStart,
    bestStreak: SCORE.streakStart,
    money: 600,
    needs: { fuel: 1, water: 1, food: 1, hull: 1 },
    aboard: { soldiers: 0, rounds: 0, people: 0 },
    recent: { stretches: [] as string[], types: [] as string[], sites: [] as number[] },
    job: null as Job | null,
    lent: undefined as { back: BoatKey } | undefined,
    stage: 0,
    stageProgress: 0,
    boardedHere: 0,
    clockS: 0,
    jobClockS: 0,
    pose: null as Boat | null, // {x, z, heading, speed} written by the game at each save
    safePose: null as Boat | null, // last quiet spot on deep water: resume here if the pose was under fire or in a storm
    stats: { jobs: 0, home: 0, metres: 0, nearMisses: 0, boatsLost: 0, stalled: 0, failed: 0 },
    track: [] as number[][],
    over: null as { siteId: number } | null,
    visited: [o.siteId],
    startSite: o.siteId,
    cans: 0,
    lamp: false,
    unsafe: false,
    waterAboard: 0,
    patrolPenalty: false,
    ammoDock: -1,
  }
}

const push = <T>(list: T[], v: T, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n)
const gain = (run: Run, pts: number) => {
  const g = Math.round(pts * run.streak)
  run.score += g
  return g
}
const bump = (run: Run, by: number) => {
  run.streak = Math.min(SCORE.streakCap, Math.max(SCORE.streakStart, +(run.streak + by).toFixed(2)))
  run.bestStreak = Math.max(run.bestStreak, run.streak)
}

export const act = {
  reroll(run: Run) {
    run.reroll += 1
  },
  take(run: Run, job: Job) {
    run.job = job
    run.stroke = -10
    run.stage = 0
    run.stageProgress = 0
    run.jobClockS = 0
    if (job.boat.loan) ((run.lent = { back: run.boat }), (run.boat = job.boat.loan))
  },
  /** Call when the current stage is finished. Returns 'next' or 'done'. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage]
    const p = s.p
    if (s.kind === 'transfer') run.siteId = s.site
    if (s.kind === 'board' && p.who === 'soldiers') {
      const last = Math.max(0, (p.n || 0) - (run.boardedHere || 0))
      run.aboard.soldiers += last
      run.aboard.rounds += last * FIRE.roundsPerSoldier
    } // the fire button appears now
    else if (s.kind === 'board' || s.kind === 'hold' || s.kind === 'alongside') run.aboard.people += p.n || 0
    run.stage += 1
    run.stageProgress = 0
    run.boardedHere = 0
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  /** Delivered. siteId is where the player now is. */
  complete(run: Run, siteId: number) {
    const j = run.job!
    const late = j.timeLimitS && run.jobClockS > j.timeLimitS
    const got = gain(run, j.score * (late ? 0.5 : 1) + (j.people || 0) * SCORE.personHome)
    run.money += Math.round(j.pay * (late ? 0.5 : 1))
    run.stats.jobs += 1
    run.stats.home += j.people || 0
    if (!late) bump(run, SCORE.streakJob)
    leave(run, j, siteId)
    return got
  },
  fail(run: Run, siteId: number) {
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run, run.job!, siteId)
  },
  nearMiss(run: Run, closeness: number) {
    const g = gain(
      run,
      SCORE.nearMiss[0] + (SCORE.nearMiss[1] - SCORE.nearMiss[0]) * Math.min(1, Math.max(0, closeness)),
    )
    bump(run, SCORE.streakNearMiss)
    run.stats.nearMisses += 1
    return g
  },
  stalledGangBoat(run: Run) {
    run.stats.stalled += 1
    return gain(run, FIRE.scoreStalled)
  },
  sail(run: Run, metres: number) {
    const km = Math.floor((run.stats.metres + metres) / 100) - Math.floor(run.stats.metres / 100)
    run.stats.metres += metres
    run.score += km * SCORE.perRealKm
  },
  shoot(run: Run, rounds = 1) {
    if (run.aboard.soldiers < 1 || run.aboard.rounds < rounds) return false
    run.aboard.rounds -= rounds
    return true
  },
  /** The boat is gone. Returns true if the run goes on from the nearest dock. */
  loseBoat(run: Run, siteId: number) {
    const lost = run.boat
    ;(run.lost ??= []).push(lost)
    run.stats.boatsLost += 1
    run.boatsLeft -= 1
    run.streak = SCORE.streakStart
    if (run.job) leave(run, run.job!, siteId)
    run.siteId = siteId
    run.owned = run.owned.filter((b) => b !== lost)
    run.boat = 'banana_raft'
    run.needs = { fuel: 0.5, water: 0.6, food: 0.6, hull: 1 }
    if (run.boatsLeft <= 0) {
      act.end(run, siteId)
      return false
    }
    return true
  },
  end(run: Run, siteId: number) {
    run.over = { siteId }
    return summary(run)
  },
}
function leave(run: Run, job: Job, siteId: number) {
  if (run.lent) {
    run.boat = run.lent.back
    run.lent = undefined
  }
  if (job.stretch) run.recent.stretches = push(run.recent.stretches, job.stretch, 8)
  run.recent.types = push(run.recent.types, job.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, siteId, MEMORY.sites)
  Object.assign(run, {
    job: null,
    stage: 0,
    stageProgress: 0,
    boardedHere: 0,
    jobClockS: 0,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    siteId,
  })
  run.aboard = { soldiers: 0, rounds: 0, people: 0 }
}
/** The row shown in Past runs and on the share card. */
export const summary = (run: Run, endedAt = '', when = 0) => ({
  id: `${run.seed}:${run.stats.jobs}:${run.score}:${Math.round(run.stats.metres)}`,
  seed: run.seed,
  season: run.season,
  startSite: run.startSite,
  majhi: run.majhi,
  gunfire: run.gunfire,
  score: run.score,
  jobs: run.stats.jobs,
  home: run.stats.home,
  km: Math.round(run.stats.metres / 100),
  boatsLost: run.stats.boatsLost,
  bestStreak: run.bestStreak,
  endedAt,
  when,
  track: thin(run.track, 160),
})
const thin = (t: number[][], n: number) =>
  t.length <= n ? t : Array.from({ length: n }, (_, i) => t[Math.round((i * (t.length - 1)) / (n - 1))])
export const canDrive = (run: Run, id: BoatKey) => BOATS[id].unlock <= run.jobIndex || run.owned.includes(id)
export { makeOffers as offersFor } from './generator'
