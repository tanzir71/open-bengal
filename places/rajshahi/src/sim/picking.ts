// From reference/missions/orchard.js and ../sylhet/src/sim/tea.ts
import { contractState } from './contracts'
import { weatherState, raining } from './weather'
import { newRun } from '../jobs/run'
import type { Call } from '../jobs/market'
import { baganTrees, baganSpots } from '../world/world.js'
import { point, dist, type Place, type Point } from '../world/map'
import { KOTA, FRUIT, HAND } from '../tuning'
import { plant, ready, pick, type Tree, type Lot } from '../jobs/orchard'
import { hash } from '../jobs/rng'
export type Branch = Tree & Point
export function locate(trees: Tree[], home: Place): Branch[] {
  const blocks = home.baguns!.map((_, i) => baganTrees(home, i))
  return trees.map((t) => {
    const bi = t.id.includes(home.key + ':')
      ? +t.id.split(':')[1]
      : home.baguns!.findIndex((b) => !!b.young === t.young)
    return Object.assign(t, blocks[bi][Number(t.id.split(':').at(-1))])
  })
}
export function begin(home: Place, seed = 'aam-1530', who = 'man', gentle = true, pickers = true) {
  const base = newRun({ seed, who, gentle, pickers, home: home.key })
  const trees = locate(base.trees, home),
    t = trees.find((t) => t.variety === 'khirsapat') || trees[0]
  if (base.year.key === 'normal') t.crop = Math.max(FRUIT.jhuriKg, t.crop)
  const pose = { x: t.x + 2.1, z: t.z + 0.45, ry: Math.PI * 1.25, on: 'foot' }
  const spots = baganSpots(home, 0)
  return {
    ...base,
    ...weatherState(),
    ...contractState(),
    orders: 0,
    selectedTree: '',
    destination: -1,
    contractKg: 0,
    flat: false,
    delay: 0,
    workS: 0,
    workTree: '',
    planted: 0,
    watering: false,
    day: 9,
    hour: 7,
    trees,
    pose,
    safePose: { ...pose },
    speed: 0,
    stride: 0,
    needs: { strength: 1, diesel: 8, wear: 1 },
    cargo: [] as Lot[],
    cruise: false,
    repairS: 0,
    check: true,
    vanAngle: -Math.PI / 2,
    knockS: 0,
    elapsed: 0,
    jamS: 0,
    marketKey: '',
    calls: [] as Call[],
    cool: [] as number[],
    pushed: [] as boolean[],
    marketIndex: 0,
    queueS: 0,
    net: [] as Lot[],
    tarp: [] as Lot[],
    lots: [] as Lot[],
    tarpAt: point(spots.tarp),
    van: point(spots.van),
    emptyS: 0,
    sapS: 0,
    pullS: 0,
    beatS: 0,
    swings: 0,
    netCount: 0,
    aim: 0,
    toast: '',
    toastS: 0,
    revision: 0,
  }
}
export type Run = ReturnType<typeof begin>
export const weight = (lots: Lot[]) => Math.round(lots.reduce((n, l) => n + l.kg, 0) * 1e6) / 1e6
export function tell(r: Run, text: string) {
  r.toast = text
  r.toastS = HAND.toastS
}
export function under(r: Run) {
  let found: Branch | undefined,
    best = KOTA.reachM
  for (const t of r.trees) {
    if (t.crop <= 0.05) continue
    const d = dist(t, r.pose)
    if (d <= KOTA.reachM && t.id === r.selectedTree) return t
    if (d <= best) {
      best = d
      found = t
    }
  }
  return found
}
export function chooseTree(r: Run) {
  const current = under(r)
  const targets = r.trees.filter(
    (t) =>
      t !== current &&
      (r.day < 2
        ? !t.trapped && !t.sprayed
        : r.day < 6
          ? !t.water || !t.bagged
          : ready(t, r.day, r.permitFor === t.variety)),
  )
  const t = targets.sort((a, b) => dist(a, r.pose) - dist(b, r.pose))[0]
  if (t) {
    r.selectedTree = t.id
    r.destination = -1
  } else tell(r, 'No more trees ready today')
}
export const selected = (r: Run) => r.trees.find((t) => t.id === r.selectedTree && t.crop > 0.05)

export function branch(r: Run, easy = false) {
  const period = KOTA.swayS[0] + ((KOTA.swayS[1] - KOTA.swayS[0]) * (hash(r.seed + r.swings) % 100)) / 100
  const rest = easy ? HAND.easyS : KOTA.restS
  const f = Math.min(1, r.beatS / (period - rest))
  return {
    period,
    rest: f === 1,
    tick: f === 1 ? 6 : Math.round(6 + (r.swings % 2 ? -1 : 1) * (2 + 4 * Math.sin(f * Math.PI))),
  }
}
export function stepPick(
  r: Run,
  t: Branch | undefined,
  pull: boolean,
  empty: boolean,
  dt: number,
  easy = false,
) {
  r.pullS -= dt
  const b = branch(r, easy)
  if ((r.beatS += dt) >= b.period) {
    r.beatS = 0
    r.swings++
  }
  if (r.emptyS > 0) {
    if ((r.emptyS -= dt) <= 0) {
      r.tarp.push(...r.net.splice(0))
      r.netCount = 0
      r.sapS = FRUIT.sapS * (raining(r) ? 2 : 1)
      tell(r, 'Sap draining on the tarp')
    }
    return
  }
  if (r.tarp.length && (r.sapS -= dt) <= 0) pack(r)
  if (empty && r.net.length) {
    r.emptyS = KOTA.emptyS
    return
  }
  if (empty && r.tarp.length) {
    pack(r)
    return
  }
  if (!pull || !t || r.speed > 0.2 || r.pullS > 0 || !ready(t, r.day, r.permitFor === t.variety)) return
  const room = FRUIT.jhuriKg - weight(r.lots) - weight(r.tarp) - weight(r.net)
  if (room < 0.1 || r.netCount >= KOTA.netCap) return
  const kg = Math.min(HAND.batchKg, t.crop, room)
  const lots: Lot[] = pick(t, r.day, b.rest ? 1 : 0, false, kg)
  const last = lots.at(-1)
  if (!last) return
  last.kg += kg - weight(lots)
  for (const lot of lots) lot.permit = r.permitFor === t.variety
  r.net.push(...lots)
  r.stats.kgPicked += kg
  r.netCount++
  r.pullS = HAND.delayS
  if (b.rest) r.score += HAND.points
  tell(r, b.rest ? 'Clean catch  +' + HAND.points : 'Dropped · bruised fruit')
  if (t.crop <= 0.05) r.revision++
  r.beatS = 0
  r.swings++
}
function pack(r: Run) {
  if (r.sapS > 0) for (const l of r.tarp) if (l.grade === 'A') l.grade = 'B'
  r.lots.push(...r.tarp.splice(0))
  tell(r, r.sapS > 0 ? 'Packed early · B at best' : 'Packed · ' + weight(r.lots).toFixed(1) + ' kg')
  r.sapS = 0
}
