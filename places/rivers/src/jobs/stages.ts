import { Run, Stage, Job, offersFor, act } from './run'
import { Atlas, Site } from './world'
import { Boat, Input } from '../sim/boat'
import { distance } from '../world/world'
import { FIRE, SEA, COMBAT, LIFE, STEP_S as dt } from '../tuning'
const enabled = [
  'passengers',
  'cargo',
  'tow',
  'patient',
  'fish_run',
  'relief',
  'hostage_rescue',
  'sea_rescue',
  'race',
]
export function jobs(atlas: Atlas, r: Run) {
  const jobs: Job[] = []
  for (let i = 0; i < 20 && jobs.length < 3; i++) {
    for (const j of offersFor(atlas, { ...r, reroll: r.reroll + i })) {
      if (enabled.includes(j.type) && jobs.length < 3) jobs.push(j)
    }
  }
  return jobs
}
export function nearestDock(a: Atlas, b: Boat) {
  let best = a.sites[0],
    d = Infinity
  for (const s of a.sites)
    if (a.isDock(s) && distance(s, b) < d) {
      d = distance(s, b)
      best = s
    }
  return best
}
export function visit(r: Run, d: Site) {
  r.siteId = d.id
  if (!r.visited.includes(d.id)) r.visited.push(d.id)
}
export function stage(r: Run) {
  return r.job?.stages[r.stage]
}
export function duration(s: Stage) {
  if (s.kind === 'transfer') return COMBAT.transferS
  if (s.kind === 'gates') return s.p.n || 1
  if (s.kind === 'hold') return (s.p.n || 1) * (s.p.secondsEach || 5)
  if (s.kind === 'board') return (s.p.n || 1) * LIFE.boardS
  if (s.kind === 'alongside') return SEA.lineS * (s.p.n || 1)
  if (s.kind === 'load') return LIFE.loadS
  if (s.kind === 'attach') return LIFE.attachS
  return LIFE.deliverS
}
export function reach(s: Stage) {
  return s.kind === 'hold' ? COMBAT.holdM : s.radiusM
}
export function stepJob(run: Run, b: Boat, input: Input, raftVisible?: boolean) {
  const j = run.job,
    s = stage(run)
  if (!j || !s) return false
  run.jobClockS += dt
  if (s.kind === 'gates') return false
  if ((j.type === 'patient' || j.mods.includes('wounded')) && Math.abs(b.slip) > 2) run.jobClockS += dt
  if (s.kind === 'transfer') {
    run.stageProgress += dt
    return run.stageProgress >= duration(s)
  }
  if (s.kind === 'search') return raftVisible ?? distance(b, j.stages[run.stage + 1]) < SEA.visibleM
  if (s.kind === 'alongside') {
    if (
      distance(b, s) > s.radiusM ||
      Math.abs(b.speed) >= SEA.alongsideMps ||
      (!input.use && !run.stageProgress)
    )
      return false
    run.stageProgress += dt
    return run.stageProgress >= duration(s)
  }
  if (s.kind === 'escape') return distance(s, b) >= COMBAT.escapeM
  if (distance(s, b) > reach(s)) return false
  if (s.kind === 'reach') return true
  if (Math.abs(b.speed) > LIFE.boardMps || (!input.brake && !input.use)) return false
  run.stageProgress += dt
  if (s.kind === 'board' && s.p.who === 'soldiers') {
    const boarded = Math.floor(run.stageProgress / LIFE.boardS)
    const arrived = boarded - (run.boardedHere || 0)
    if (arrived > 0) {
      run.aboard.rounds += arrived * FIRE.roundsPerSoldier
      run.aboard.soldiers += arrived
      run.boardedHere = boarded
    }
  }
  return run.stageProgress >= duration(s)
}
export function finishStage(run: Run, s: Stage, atlas: Atlas) {
  const d = atlas.sites[s.site]
  if (atlas.isDock(d)) visit(run, d)
  if (act.stageDone(run) === 'done') return act.complete(run, s.site)
  return null
}
