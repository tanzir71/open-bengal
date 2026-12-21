// From reference/missions/run.js, orchard.js and the seasonal loop in ../sylhet/src/jobs/run.ts
import { act, DOY } from '../jobs/run'
import { DAYS, ORCHARD, CARE, PACE, GEAR, CLOCK, SEASON } from '../tuning'
import { spray, trap, bag, water, ripen, plant } from '../jobs/orchard'
import { under, locate, tell, type Run } from './picking'
import type { MapData } from '../world/map'
export const phase = (r: Run) => DAYS[r.day].phase
export const tending = (r: Run) => r.day < 6
export function care(r: Run, hold: boolean, hanging: boolean, basin: boolean, dt: number) {
  const t = under(r)
  if (!t || r.pose.on !== 'foot' || !tending(r)) {
    r.watering = false
    r.workS = 0
    return
  }
  const bloom = r.day < 2,
    h = ORCHARD.hopper
  if (hanging && bloom && !t.trapped && r.money >= h.trapCost) {
    trap(t)
    act.spend(r, h.trapCost)
    tell(r, 'Trap hung')
    r.revision++
  }
  if (basin && !bloom && !t.water) r.watering = true
  if ((!hold && !r.watering) || r.workTree !== t.id) {
    r.workS = 0
    r.workTree = t.id
  }
  if (!hold && !r.watering) return
  const duration = r.watering
    ? r.gear.pump
      ? ORCHARD.heat.waterS
      : SEASON.basinS
    : bloom
      ? PACE.sprayTreeS * (r.gear.sprayer ? 1 : 2)
      : PACE.bagTreeS
  if (!r.watering && (bloom ? t.sprayed : t.bagged === 1)) return
  r.needs.strength = Math.max(0, r.needs.strength - dt / CARE.strengthS)
  r.workS += (dt * (r.needs.strength ? 1 : 0.75)) / duration
  if (r.workS < 1) return
  const cost = r.watering
    ? Math.round(CARE.dieselTk * ORCHARD.heat.dieselPerTree)
    : bloom
      ? h.sprayCost
      : Math.round(ORCHARD.bag.perTree[t.young ? 1 : 0] * ORCHARD.bag.cost)
  if (cost > r.money) {
    tell(r, 'Need Tk ' + cost)
    r.watering = false
    r.workS = 0
    return
  }
  act.spend(r, cost)
  if (r.watering) {
    water(t)
    tell(r, 'Basin full')
  } else if (bloom) {
    t.crop *= 1 - spray(t, r.day)
    t.lastSpray = DOY[r.day]
    tell(r, r.day ? 'Full bloom · lost a tenth' : 'Sprayed')
  } else {
    bag(t)
    tell(r, 'Fruit bagged')
  }
  r.watering = false
  r.workS = 0
  r.revision++
}
export function advance(r: Run, map: MapData) {
  r.lots.push(...r.net.splice(0), ...r.tarp.splice(0))
  r.sapS = r.netCount = r.emptyS = r.workS = 0
  r.watering = false
  const gap = DOY[r.day + 1] - DOY[r.day]
  ripen(r.cargo, r.day + 1, gap * (r.year.key === 'heat' || r.job?.twists.includes('heat') ? 1.5 : 1))
  r.slipTk = r.trainDue
  if (r.trainDue) {
    act.sold(r, r.trainDue, 0)
    r.trainDue = 0
  }
  const card = act.nextDay(r)
  if (r.day === r.leaseDay && r.leaseKg) {
    r.cargo.push({
      variety: 'khirsapat',
      grade: 'B',
      day: r.day,
      early: false,
      bagged: false,
      soft: false,
      kg: r.leaseKg,
    })
    r.leaseKg = 0
    r.leaseDay = -1
  }
  if (card.kind === 'settle' && !r.over) {
    r.cargo = []
    r.trees = locate(r.trees, map.place(r.home))
    if (r.planted && r.season >= r.planted + 2) {
      const place = map.place(r.home),
        bi = place.baguns!.findIndex((b, i) => b.young && i !== place.baguns!.findIndex((y) => y.young))
      if (bi >= 0) {
        const row = plant({ old: [], young: [['amrapali', SEASON.rowTrees]] }, r.seed + r.season, r.year)
        for (const [i, t] of row.entries()) t.id = r.home + ':' + bi + ':' + i
        r.trees.push(...locate(row, place))
      }
    }
  }
  r.needs.strength = Math.min(1, r.needs.strength + SEASON.restStrength)
  r.forecastDay = r.stormDay = -1
  r.warningS = r.hitS = 0
  r.permitFor = ''
  r.orders = 0
  r.selectedTree = ''
  r.jamS = 0
  r.marketKey = ''
  r.cruise = false
  r.speed = 0
  r.revision++
  return card
}
export const shop = {
  ...GEAR,
  dog: { name: 'Watch dog', price: CARE.dog },
  row: { name: 'Young Amrapali row', price: SEASON.rowTk },
}
export function buy(r: Run, key: string) {
  const g = shop[key as keyof typeof shop]
  if (!g || !('price' in g) || r.money < g.price) return
  if (key === 'van' || key === 'pickup') {
    if (r.gear.vehicle === key) return
    r.gear.vehicle = key
  } else if (key === 'row') {
    if (r.planted) return
    r.planted = r.season
  } else if (key === 'crates') {
    r.gear.crates += 20
  } else if (key === 'dog' || key === 'phone' || key === 'pump' || key === 'sprayer') {
    if (r.gear[key]) return
    r.gear[key] = true
  } else return
  act.spend(r, g.price)
}
