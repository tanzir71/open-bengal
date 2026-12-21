// From reference/missions/generator.js and ../sylhet/src/jobs/run.ts
import { bigWork, prepare } from './contracts'
import { DAYS, VARIETY } from '../tuning'
import { sitesFrom } from '../jobs/world'
import { act, offersFor, can, type Stage, type Job } from '../jobs/run'
import { type Run, tell } from './picking'
import { point, dist, type MapData, type Point } from '../world/map'
import { baganSpots, baganTrees } from '../world/world.js'
import { DRIVE, PACE, LIMITS, WORK } from '../tuning'
export const stage = (r: Run) => r.job?.stages[r.stage]
export const twist = (r: Run, name: string) => !!r.job?.twists.includes(name)
export function offers(r: Run, map: MapData, id: number) {
  r.siteId = id
  const sites = sitesFrom(map.places),
    out: Job[] = [],
    big: Job[] = []
  for (let i = 0; i < 40; i++) {
    for (const j of offersFor(sites, { ...r, reroll: r.reroll + i })) {
      if (!r.check) j.twists = j.twists.filter((t) => t !== 'check')
      if (
        j.stages.some((s) => s.kind === 'pick' && VARIETY[s.p.variety as keyof typeof VARIETY].from > r.day)
      )
        continue
      if (j.big) {
        if (!r.recent.areas.includes(j.area!)) big.push(j)
      } else if (out.length < 3 && (!out.some((v) => v.type === j.type) || i > 10)) out.push(j)
    }
    if (
      (out.length >= 2 && big.length) ||
      (out.length === 3 &&
        i >= 10 &&
        (r.jobIndex < 1 || DAYS[r.day].phase === 'bloom' || DAYS[r.day].phase === 'set'))
    )
      break
  }
  const result = big.length ? [...out.slice(0, 2), big[0]] : out
  return result.map((j, slot) => {
    if (j.type === 'truck') {
      const dest = j.stages.at(-1)!,
        picks = j.stages.filter((s) => s.kind === 'pick')
      const source = sites[dest.site].links.find(
        ([id, m]) => m < LIMITS.maxDriveM * 0.4 && sites[id].old > 0 && !picks.some((s) => s.site === id),
      )
      if (source) {
        const site = sites[source[0]],
          kg = Math.floor(j.kg / 3)
        const loads = j.stages.filter((s) => s.kind === 'load')
        for (const load of loads) load.p.kg = kg
        for (const pick of picks) pick.p.trees = Math.ceil(kg / 100)
        const at = { site: site.id, x: site.x, z: site.z, radiusM: 12 }
        j.stages.splice(
          -1,
          0,
          { ...at, kind: 'pick', p: { ...picks[0].p, at: site.name } },
          { ...at, kind: 'load', p: { kg: j.kg - 2 * kg, at: site.name } },
        )
      }
    }
    return { ...j, slot }
  })
}
const cache = new Map<string, Point[]>()
export function treesAt(map: MapData, s: Stage) {
  const key = s.site + ':' + s.p.bagan
  if (!cache.has(key)) cache.set(key, baganTrees(map.places[s.site], s.p.bagan))
  return cache.get(key)!
}
export function target(r: Run, map: MapData, s = stage(r)): Point {
  if (!s) return r.destination >= 0 ? point(map.places[r.destination].board) : r.van
  const p = map.places[s.site]
  if (s.kind === 'guard') return point(baganSpots(p, s.p.bagan).machan)
  if (s.p.bagan !== undefined) {
    const trees = treesAt(map, s)
    return trees[Math.floor(r.stageProgress) % trees.length]
  }
  if (s.kind === 'deliver') {
    if (s.p.arot !== undefined && p.arots) return p.arots[s.p.arot]
    if (s.p.to === 'sight' && p.sight) return p.sight
    if (s.p.to === 'courier' && p.courier) return point(p.courier)
  }
  if (s.kind === 'train' && p.station) return p.station
  return s
}
export function accept(r: Run, j: Job) {
  prepare(r, j)
  act.take(r, j)
  r.ropes.fill(0)
  r.contractKg = 0
  r.destination = -1
  r.flat = false
  r.jamS = 0
  r.workS = 0
  if (twist(r, 'short')) for (const s of j.stages) if (s.kind === 'crew') s.p.n = Math.max(1, s.p.n - 1)
}
export function next(r: Run) {
  const s = stage(r)!
  if (r.job?.deadlineH && r.hour > r.job.deadlineH && s.kind === 'deliver' && r.job.type === 'truck')
    r.job.pay = Math.round(r.job.pay / 2)
  if (s.kind === 'load' || s.kind === 'gather') r.contractKg += s.p.kg || 0
  if (s.kind === 'load' && s.p.boxes) r.aboard.boxes = s.p.boxes
  if (act.stageDone(r) === 'done') {
    const before = r.money
    act.complete(r, s.site)
    tell(r, 'Job done · Tk ' + (r.money - before))
    r.contractKg = 0
  } else tell(r, 'Stage complete')
}
export const amount = (s: Stage) => s.p.trees || s.p.boxes || s.p.kg || 1
export function nearWork(r: Run, map: MapData, s: Stage) {
  return (
    s.kind === 'transfer' ||
    dist(r.pose, target(r, map, s)) <= (s.p.bagan === undefined ? s.radiusM : WORK.treeM)
  )
}
export function work(r: Run, map: MapData, hold: boolean, use: boolean, dt: number) {
  const s = stage(r)
  if (!s) return
  r.jobClockS += dt
  if (twist(r, 'puncture') && !r.flat && r.jobClockS > WORK.flatS && r.pose.on !== 'foot') {
    r.repairS = DRIVE.repairS
    r.flat = true
    tell(r, 'Puncture · fixing tyre')
  }
  if (!nearWork(r, map, s)) return
  if (s.kind === 'transfer') {
    r.speed = 0
    r.stageProgress += dt / PACE.transferS
    if (r.stageProgress >= 1) {
      const q = point(map.places[s.site].board)
      Object.assign(r.pose, q)
      Object.assign(r.van, q)
      r.revision++
      next(r)
      return 'travel'
    }
    return
  }
  if (Math.abs(r.speed) > 1) return
  if (s.kind === 'reach') {
    next(r)
    return
  }
  const meeting = bigWork(r, map, hold, use, dt)
  if (meeting) return meeting
  if (s.kind === 'crew' || s.kind === 'deliver') {
    if (use) next(r)
    return
  }
  if (!hold) return
  const duration = (
    {
      pick: can(r).crewPick ? PACE.crewTreeS : PACE.treeS,
      load: s.p.kg ? 1 / WORK.kgS : WORK.boxS,
      spray: PACE.sprayTreeS,
      bag: PACE.bagTreeS,
      water: can(r).pump ? 3 : 9,
      gather: 1 / WORK.gatherKgS,
    } as Record<string, number>
  )[s.kind]
  if (!duration) return
  r.stageProgress += (dt / duration) * (r.needs.strength ? 1 : 0.75)
  r.needs.strength = Math.max(0, r.needs.strength - dt / WORK.strengthS)
  if (r.stageProgress >= amount(s)) next(r)
}
export type Routes = Record<string, number[][]>
export function route(routes: Routes, a: number, b: number) {
  if (a === b || b < 0) return []
  const line = routes[Math.min(a, b) + '-' + Math.max(a, b)] || []
  return a < b ? line : line.slice().reverse()
}
