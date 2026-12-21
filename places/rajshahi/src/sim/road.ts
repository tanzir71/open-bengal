// From ../ambulance/src/sim/van.ts and traffic.ts
import { DRIVE as D, GEAR, CARE, HOMES, CLOCK, FRUIT } from '../tuning'
import { dist, point, type Region, type MapData, type Point, type Place } from '../world/map'
import { weight, tell, type Run } from './picking'
import { act } from '../jobs/run'
export const vehicle = (r: Run) => GEAR[r.gear.vehicle as 'cycle' | 'pickup' | 'van']
export const homeMarket = (r: Run, map: MapData) => map.place(HOMES[r.home as keyof typeof HOMES].haat)
export const byVan = (r: Run) => dist(r.pose, r.van) < D.reachM
export const market = (r: Run, p: Place) => p.arots && dist(r.pose, point(p.board)) < D.haatM && byVan(r)
export const atBoard = (r: Run, p: Place) => dist(r.pose, point(p.board)) < D.serviceM
export function board(r: Run) {
  if (r.pose.on !== 'foot') {
    r.pose.on = 'foot'
    r.speed = 0
    r.cruise = false
    return
  }
  if (!byVan(r)) {
    tell(r, 'Walk to your van')
    return
  }
  if (weight(r.lots)) {
    if (weight(r.lots) + weight(r.cargo) > vehicle(r).kg) {
      tell(r, 'Van full · sell the load first')
    } else {
      r.cargo.push(...r.lots.splice(0))
      tell(r, 'Loaded ' + weight(r.cargo).toFixed(1) + ' kg')
      return
    }
  }
  Object.assign(r.pose, r.van, { ry: r.vanAngle, on: r.gear.vehicle })
  r.speed = 0
}
export function service(r: Run, k: string) {
  const n = r.needs
  const price = (
    { tea: CARE.tea, meal: CARE.meal, fix: D.repairTk, fuel: CARE.dieselTk } as Record<string, number>
  )[k]
  if (!price || price > r.money) return false
  act.spend(r, price)
  if (k === 'tea') n.strength = Math.min(1, n.strength + CARE.teaStrength)
  if (k === 'meal') n.strength = 1
  if (k === 'fix') n.wear = 1
  if (k === 'fuel') n.diesel = Math.min(CARE.dieselL, n.diesel + 1)
  return true
}
export function knock(r: Run) {
  if (r.knockS > 0 || Math.abs(r.speed) <= D.knockMs) return
  r.knockS = 2
  r.needs.wear = Math.max(0, r.needs.wear - 1 / D.knocks)
  r.streak = 1
  r.speed *= 0.25
  r.cruise = false
  const loss = r.gear.crates ? 0.005 : 0.02
  for (const lot of [...r.cargo])
    if (lot.grade !== 'C') {
      const kg = lot.kg * loss
      lot.kg -= kg
      r.cargo.push({ ...lot, grade: 'C', kg })
    }
  tell(r, 'Hard knock · check the van')
}
export function drive(r: Run, w: Region, gas: number, steer: number, dt: number, rain = false) {
  const p = r.pose,
    n = r.needs,
    v = vehicle(r),
    i = ['cycle', 'van', 'pickup'].indexOf(r.gear.vehicle),
    load = weight(r.cargo) / v.kg
  if (!n.wear || r.repairS > 0) {
    r.speed = 0
    if (r.repairS <= 0) r.repairS = D.repairS
    if ((r.repairS -= dt) <= 0) n.wear = Math.min(1, n.wear + 0.25)
    return
  }
  const motor = i > 0
  const [edge, cls] = w.road(p.x, p.z),
    asphalt = edge <= 0 && cls !== 'rail'
  const max = v.topMs * (asphalt ? 1 : D.offFactor) * (1 - 0.1 * load) * (motor && !n.diesel ? 0.1 : 1)
  if (gas < 0) r.cruise = false
  if (r.cruise && !gas) gas = 1
  const brake = gas * r.speed < 0,
    target = brake ? 0 : gas * (gas < 0 ? D.reverseMps : max)
  const rate = brake
    ? D.brakeMps2 * (rain ? 0.5 : 1)
    : !gas
      ? D.coastMps2
      : ((v.topMs * 0.9) / D.accelS[i]) * (1 - 0.2 * load)
  r.speed += Math.max(-rate * dt, Math.min(rate * dt, target - r.speed))
  p.ry -=
    ((steer * dt * Math.PI) / 180) *
    Math.sign(r.speed || 1) *
    D.turnDegS[i] *
    (1 - (0.5 * Math.max(0, Math.abs(r.speed) - 3)) / (v.topMs - 3))
  const dx = Math.sin(p.ry) * dt * r.speed,
    dz = Math.cos(p.ry) * dt * r.speed
  const clear = (x: number, z: number) => {
    const [d, c] = w.road(x, z)
    return (
      !w.out(x, z) &&
      (d <= 0 ? c !== 'rail' : w.edge(x, z) < -1) &&
      !r.trees.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < 1.4)
    )
  }
  if (w.out(p.x + Math.sin(p.ry) * 20, p.z + Math.cos(p.ry) * 20) && r.speed > 0) {
    tell(r, 'Border ahead · turning back')
    p.ry += Math.PI
    r.speed = 0
    r.cruise = false
    return
  }
  if (clear(p.x + dx, p.z + dz)) {
    p.x += dx
    p.z += dz
  } else if (clear(p.x + dx, p.z)) p.x += dx
  else if (clear(p.x, p.z + dz)) p.z += dz
  else {
    knock(r)
    r.speed = 0
    r.cruise = false
  }
  if (motor) n.diesel = Math.max(0, n.diesel - (Math.abs(r.speed) * dt) / CARE.mPerL)
  r.van.x = p.x
  r.van.z = p.z
  r.vanAngle = p.ry
}
type Car = Point & { ry: number; model: string; close: boolean; visibleS: number; passed: boolean }
export const traffic: Car[] = Array.from({ length: 10 }, () => ({
  x: 0,
  z: 0,
  ry: 0,
  model: '',
  close: false,
  visibleS: 0,
  passed: false,
}))
let roads: Region | undefined
type Lane = { points: number[][]; length: number; offset: number; model: string }
let lanes: Lane[] = []
export function flow(r: Run, w: Region, dt: number) {
  if (roads !== w) {
    roads = w
    lanes = w.lines
      .map((l, i) => {
        let length = 0
        for (let j = 1; j < l.p.length; j++) length += dist(point(l.p[j]), point(l.p[j - 1]))
        return {
          points: l.p,
          length,
          offset: i * 77,
          model: l.c === 'main' ? 'bus' : l.c === 'lane' ? 'rickshaw' : 'truck_mango',
        }
      })
      .filter((l) => l.length > 35)
      .slice(0, 7)
  }
  const q = point(w.near.board),
    gate = w.near.arots && dist(r.pose, q) < D.jamM
  if (gate && r.jamS === 0) {
    r.jamS = D.jamS
    tell(r, 'Trucks at the gate · take the lane')
  }
  if (r.jamS > 0) r.jamS = Math.max(-1, r.jamS - dt)
  for (let i = 0; i < traffic.length; i++) {
    const car = traffic[i],
      lane = lanes[i],
      x = car.x,
      z = car.z
    if (i >= 7 && gate && r.jamS > 0) {
      car.model = 'truck_mango'
      car.x = q.x + (i - 6) * 10
      car.z = q.z + 1.8
      car.ry = Math.PI / 2
    } else if (lane) {
      let s = (r.elapsed * D.trafficMs + lane.offset) % lane.length
      for (let j = 1; j < lane.points.length; j++) {
        const a = lane.points[j - 1],
          b = lane.points[j],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          len = Math.hypot(dx, dz)
        if (s > len || !len) {
          s -= len
          continue
        }
        car.ry = Math.atan2(dx, dz)
        car.x = a[0] + (dx * s) / len + Math.cos(car.ry) * 1.3
        car.z = a[1] + (dz * s) / len - Math.sin(car.ry) * 1.3
        car.model = lane.model
        break
      }
    } else {
      car.model = ''
      continue
    }
    const d = dist(r.pose, car)
    if (Math.hypot(car.x - x, car.z - z) > 4 || d > 100) {
      car.visibleS = 0
      car.passed = false
      car.close = false
    }
    car.visibleS += dt
    if (r.pose.on === 'foot' || car.passed || car.visibleS < D.warningS) continue
    if (d < D.hitM) {
      knock(r)
      car.passed = true
    } else if (d < D.hitM + D.passM && r.speed > D.knockMs) car.close = true
    else if (d > 5 && car.close) {
      r.score += Math.round(D.passPoints * r.streak)
      tell(r, '+' + Math.round(D.passPoints * r.streak) + ' Clean pass')
      car.passed = true
    }
  }
}
