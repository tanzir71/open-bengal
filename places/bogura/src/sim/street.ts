import { Bump, pace, pack, step } from '../jobs/bhar'
import { act } from '../jobs/run'
import type { Run } from '../jobs/types'
import { BHAR, CITY, DISTRICT, MOVE, SHOULDERS, WALK, blockOf } from '../tuning'
import { Point, World, hash } from '../world'
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function nearest<T extends Point>(a: Point, list: T[]) {
  let best = list[0],
    d = Infinity
  for (const q of list) {
    const n = dist(a, q)
    if (n < d) {
      d = n
      best = q
    }
  }
  return best
}
export type Pose = Point & { yaw: number }
export type Hazard = Pose & { type: Bump; hit: boolean }
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function bridge(w: World, x: number, z: number) {
  for (const b of w.town.bridges) {
    const a = (b.turn * Math.PI) / 180,
      dx = x - b.x,
      dz = z - b.z
    if (
      Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < b.long / 2 &&
      Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) < b.wide / 2 + 1
    )
      return true
  }
  return false
}
export function hazards(w: World) {
  const out: Hazard[] = []
  for (let i = w.x0; i < w.x0 + w.w; i += 10)
    for (let j = w.z0; j < w.z0 + w.h; j += 10) {
      const x = i + 10 * hash(i, j, 7),
        z = j + 10 * hash(i, j, 8),
        d = w.toKerb(x, z)
      if (d < 1 || d > 5 || dist(w.town.home, { x, z }) < WALK.warningM || bridge(w, x, z)) continue
      out.push({
        x,
        z,
        yaw: w.laneHeading(x, z) + Math.PI / 2,
        type: d > 3 && hash(i, j, 3) < 0.4 ? 'breaker' : 'pothole',
        hit: false,
      })
    }
  return out
}
export type { Run }
export const walkState = (r: Run) => ({
  bhar: pack(r.stock).bhar,
  prev: { ...r.pose },
  speed: 0,
  down: false,
  wait: 0,
  prevA: 0,
  steady: false,
  clock: 0,
})
export type Walk = ReturnType<typeof walkState>
export type Input = { x: number; y: number; lean: boolean; steady: boolean }
export type Pop = (s: string) => void
export function setDown(r: Run, m: Walk, w: World, pop: Pop) {
  if (m.wait) return
  if (!m.down && (bridge(w, r.pose.x, r.pose.z) || w.kindAt(r.pose.x, r.pose.z) === 5)) {
    pop('Find a clear spot beyond the crossing')
    return
  }
  m.wait = m.down ? BHAR.pickUpS : BHAR.setDownS
  m.speed = 0
}
function fits(w: World, x: number, z: number, yaw: number) {
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw),
    h = WALK.halfM,
    r = WALK.radiusM
  for (let i = -1; i <= 1; i++) {
    const a = x + i * dx * h,
      b = z + i * dz * h
    if (!w.open(a, b) || !w.open(a + dz * r, b - dx * r) || !w.open(a - dz * r, b + dx * r)) return false
  }
  return true
}
export function walk(r: Run, m: Walk, w: World, near: Hazard[], input: Input, dt: number, pop: Pop) {
  const p = r.pose,
    b = m.bhar
  Object.assign(m.prev, p)
  m.prevA = b.a
  m.clock += dt
  if (m.wait > 0) {
    m.wait = Math.max(0, m.wait - dt)
    if (!m.wait) m.down = !m.down
    return
  }
  if (m.down) return
  const tired = r.shoulders < SHOULDERS.tired,
    lean = !tired && input.lean && !input.steady,
    steady = (m.steady = input.steady)
  const mag = Math.min(1, Math.hypot(input.x, input.y)),
    old = m.speed,
    limit = WALK.turnRadS * dt
  const yaw = mag ? Math.atan2(input.x + input.y, input.y - input.x) : p.yaw
  const turn = Math.min(limit, Math.max(-limit, angle(yaw - p.yaw)))
  p.yaw += turn
  m.speed +=
    ((r.mode === 'van' ? MOVE.van.mps : pace({ lean, steady, tired })) * mag - m.speed) * WALK.responseHz * dt
  const travel = m.speed * dt,
    dx = Math.sin(p.yaw) * travel,
    dz = Math.cos(p.yaw) * travel
  if (r.mode === 'van') {
    if (w.toKerb(p.x + dx, p.z) > 0.3) p.x += dx
    if (w.toKerb(p.x, p.z + dz) > 0.3) p.z += dz
    r.stats.metres += dist(p, m.prev)
    return
  }
  if (fits(w, p.x + dx, p.z + dz, p.yaw)) {
    p.x += dx
    p.z += dz
  } else if (fits(w, p.x + dx, p.z, p.yaw)) p.x += dx
  else if (fits(w, p.x, p.z + dz, p.yaw)) p.z += dz
  else if (!fits(w, p.x, p.z, p.yaw) && w.open(p.x + dx, p.z + dz)) {
    p.x += dx
    p.z += dz
  }
  const moved = dist(m.prev, p)
  act.move(r, r.pitch, moved)
  let bump: Bump | null = null
  for (const h of near) {
    const d = dist(p, h)
    if (d > WALK.warningM) h.hit = false
    if (!h.hit && d < (h.type === 'breaker' ? 1.7 : WALK.bumpM)) {
      bump = h.type
      h.hit = true
    }
  }
  const result = step(b, dt, {
    speed: m.speed,
    accel: (m.speed - old) / dt,
    turn: turn / dt,
    lean,
    steady,
    bump,
  })
  if (result.lost) {
    act.lose(r, result.lost)
    pop('A pot jumped off')
  } else if (result.clean) {
    act.clean(r)
    pop('+0.05 Clean step')
  }
}
export class People {
  walkers: (Pose & { dir: number; model: string; offset: number })[] = []
  constructor(public w: World) {}
  serial = 0
  move(p: Point, dt: number, r: Run, district: string) {
    const D = DISTRICT[district] || DISTRICT.chelopara,
      busy = r.plan.big,
      cap = busy
        ? CITY.busyPeople
        : Math.min(CITY.peopleMax, CITY.peopleMin + 5 * (D.crowd[blockOf(r.hour)] || 0))
    const w = this.w,
      l = this.walkers
    for (let i = l.length - 1; i >= 0; i--) {
      const a = l[i]
      if (dist(p, a) > CITY.walkerRadiusM || (l.length > cap && dist(p, a) > 25)) {
        l.splice(i, 1)
        continue
      }
      const x = w.toKerb(a.x + 1.5, a.z) - w.toKerb(a.x - 1.5, a.z),
        z = w.toKerb(a.x, a.z + 1.5) - w.toKerb(a.x, a.z - 1.5),
        s = w.toKerb(a.x, a.z),
        k = Math.max(-1, Math.min(1, (-a.offset - s) * 2)),
        d = dist(a, p)
      a.yaw = Math.atan2(-z * a.dir, x * a.dir)
      const X = a.x + dt * (Math.sin(a.yaw) + x * k * 0.33 + (d < 1.8 ? (a.x - p.x) * 2 : 0)),
        Z = a.z + dt * (Math.cos(a.yaw) + z * k * 0.33 + (d < 1.8 ? (a.z - p.z) * 2 : 0))
      if (w.open(X, Z) && w.toKerb(X, Z) < -0.3) {
        a.x = X
        a.z = Z
      } else a.dir *= -1
    }
    if (l.length < cap) {
      const start = l.length === 0
      for (let i = 0; i < (start ? 4000 : 60) && l.length < cap; i++) {
        const seq = this.serial++,
          x = p.x + (hash(seq, 17) - 0.5) * 64,
          z = p.z + (hash(seq, 18) - 0.5) * 64,
          s = w.toKerb(x, z)
        if (
          s > -0.6 ||
          (s < -3.2 && !busy) ||
          !w.open(x, z) ||
          Math.hypot(x - p.x, z - p.z) < (start ? 2 : 24) ||
          l.some((q) => Math.hypot(q.x - x, q.z - z) < 1)
        )
          continue
        l.push({
          x,
          z,
          dir: i % 2 ? -1 : 1,
          offset: -s,
          model: D.who[seq % D.who.length],
          yaw: w.laneHeading(x, z),
        })
      }
    }
  }
}
