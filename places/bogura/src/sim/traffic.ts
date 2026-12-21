import { Run } from '../jobs/types'
import { CITY, FLEET } from '../tuning'
import { World, hash } from '../world'
import { Events } from './events'
import { People, Pose, Walk, angle, dist } from './street'
type Car = Pose & {
  model: string
  half: number
  mps: number
  lane: number
  speed: number
  eta: number
  stuck: number
}
export class Traffic {
  cars: Car[] = []
  index = 0
  constructor(public w: World) {}
  // Cars give way ahead. At their sides, allow the maker to step back or go around.
  keepClear(r: Run, m: Walk) {
    const p = r.pose,
      a = m.prev
    if (m.down || (p.x === a.x && p.z === a.z)) return
    for (const car of this.cars) {
      const dx = Math.sin(car.yaw),
        dz = Math.cos(car.yaw)
      const long = (p.x - car.x) * dx + (p.z - car.z) * dz
      const side = (p.x - car.x) * dz - (p.z - car.z) * dx
      const edge = car.half + CITY.walkGapM,
        radius = (car.half > 2 ? 1.2 : 0.76) + CITY.walkGapM
      if (Math.abs(long) >= edge || Math.abs(side) >= radius) continue
      const prevLong = (a.x - car.x) * dx + (a.z - car.z) * dz,
        prevSide = (a.x - car.x) * dz - (a.z - car.z) * dx
      if (
        Math.max(Math.abs(long) / edge, Math.abs(side) / radius) <
        Math.max(Math.abs(prevLong) / edge, Math.abs(prevSide) / radius)
      ) {
        r.stats.metres -= dist(a, p)
        p.x = a.x
        p.z = a.z
        m.speed = 0
        break
      }
    }
  }
  tick(r: Run, _m: Walk, people: People, fx: Events, dt: number) {
    const p = r.pose,
      w = this.w,
      cars = this.cars
    if (r.plan.type === 'mela' || r.plan.type === 'eid') {
      cars.length = 0
      return
    }
    const max = r.hour >= 19 ? CITY.carsLate : CITY.carsDay,
      start = cars.length === 0
    for (let i = 0; i < (start ? 2000 : CITY.spawnTry) && cars.length < max; i++) {
      const seq = this.index++,
        a = hash(seq, 21) * Math.PI * 2,
        radius = start ? 10 + hash(seq, 22) * 48 : CITY.spawnM + hash(seq, 22) * 22
      const x = p.x + Math.sin(a) * radius,
        z = p.z + Math.cos(a) * radius,
        lane = w.toKerb(x, z)
      const [model, mps, half] = FLEET[seq % FLEET.length]
      if (
        lane < (half > 2 ? 2.6 : 1.2) ||
        lane > 4 ||
        !w.open(x, z) ||
        cars.some((q) => Math.hypot(q.x - x, q.z - z) < q.half + half + 2)
      )
        continue
      const yaw = w.laneHeading(x, z)
      if (half > 3 && w.toKerb(x + Math.cos(yaw) * 3, z - Math.sin(yaw) * 3) < 4) continue
      cars.push({ x, z, model, mps, half, yaw, lane, speed: mps, eta: 0, stuck: 0 })
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const q = cars[i],
        len = dist(p, q)
      if (len > CITY.trafficRadiusM || ((q.stuck > 4 || cars.length > max) && len > CITY.spawnM)) {
        cars.splice(i, 1)
        continue
      }
      const d = w.toKerb(q.x, q.z),
        yaw = w.laneHeading(q.x, q.z),
        delta = angle(yaw - q.yaw)
      const correction = Math.max(-0.6, Math.min(0.6, (q.lane - d) * 0.42))
      if (Math.abs(delta) < 2)
        q.yaw += Math.max(-CITY.turnRadS * dt, Math.min(CITY.turnRadS * dt, (delta - correction) * dt * 3))
      const dx = Math.sin(q.yaw),
        dz = Math.cos(q.yaw),
        gap = (p.x - q.x) * dx + (p.z - q.z) * dz,
        side = (p.x - q.x) * dz - (p.z - q.z) * dx
      let clear = Infinity
      if (gap > 0 && Math.abs(side) < 2.4) clear = gap - q.half - 1.9
      q.eta = clear > 0 && clear < CITY.warningS * q.mps + CITY.slowM ? clear / q.mps : 0
      if (q.eta && q.half <= 1.4) q.yaw -= Math.sign(side || 1) * dt * 0.25
      for (const a of cars) {
        if (a === q) continue
        const x = a.x - q.x,
          z = a.z - q.z,
          along = x * dx + z * dz
        if (along > 0 && Math.abs(x * dz - z * dx) < 2) clear = Math.min(clear, along - a.half - q.half - 1)
      }
      for (const a of people.walkers) {
        const x = a.x - q.x,
          z = a.z - q.z,
          along = x * dx + z * dz
        if (along > 0 && Math.abs(x * dz - z * dx) < 1.8) clear = Math.min(clear, along - q.half - 1)
      }
      if (fx.gate)
        for (const [x, z] of w.town.gates)
          if ((x - q.x) * dx + (z - q.z) * dz > 0)
            clear = Math.min(clear, Math.hypot(q.x - x, q.z - z) - q.half - 5)
      q.speed = q.mps * Math.max(0, Math.min(1, clear / CITY.slowM))
      const nx = q.x + dx * q.speed * dt,
        nz = q.z + dz * q.speed * dt
      if (w.open(nx, nz) && w.toKerb(nx, nz) > 0.45 && q.speed > 0.05) {
        q.x = nx
        q.z = nz
        q.stuck = 0
      } else {
        q.stuck += dt
        if (q.stuck > 2 && clear > 0) {
          q.yaw += Math.PI
          q.stuck = 0
        }
      }
    }
  }
}
