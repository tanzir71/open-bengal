import { DRIVE as D, RIDE, type Ride } from '../tuning'
import { places, shore, type Place } from '../world'
import { nearestRoad, project } from '../world/roads'
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x))
const lane = nearestRoad(),
  ahead = nearestRoad()
export function position(p: Place, ride: Ride, level: number) {
  const car = ride === 'cng',
    [x, z] = (car ? p.stand : p.moor)!
  let a = 0,
    best = -Infinity
  if (car) {
    a = project(x, z, lane).angle
    if (Math.cos(a) < 0) a += Math.PI
    if (p.key === 'asambosti') a = Math.atan2(-5.6, -2.3)
  } else
    for (let i = 0; i < 32; i++) {
      const h = (i * Math.PI) / 16,
        d = shore(x + Math.sin(h) * 14, z + Math.cos(h) * 14, level)
      if (d > best) {
        best = d
        a = h
      }
    }
  return {
    ride,
    x,
    z,
    a,
    v: 0,
    slip: 0,
    cruise: false,
    straight: 0,
    grounded: false,
    engine: true,
    light: false,
    dist: 0,
    turn: 0,
  }
}
export type Body = ReturnType<typeof position>
export function closest(b: Body, range = D.stopM) {
  let found: Place | undefined
  for (const p of places) {
    const pos = b.ride === 'cng' ? p.stand : p.moor
    if (pos) {
      const d = Math.hypot(pos[0] - b.x, pos[1] - b.z)
      if (d < range) {
        found = p
        range = d
      }
    }
  }
  return found
}
export interface Input {
  gas: number
  steer: number
  brake: boolean
  boost: boolean
}
export function clear(b: Body, lv: number) {
  const sx = Math.sin(b.a),
    sz = Math.cos(b.a)
  for (let i = 6; i <= D.clearM; i += 6) {
    const x = b.x + i * sx,
      z = b.z + i * sz
    if (b.ride === 'cng' ? project(x, z, ahead).d > D.halfRoadM : shore(x, z, lv) < 6) return false
  }
  for (const p of places) {
    const pos = b.ride === 'cng' ? p.stand : p.moor
    if (!pos) continue
    const x = pos[0] - b.x,
      z = pos[1] - b.z
    if (x * sx + z * sz > 0 && Math.hypot(x, z) < D.clearM && Math.abs(x * sz - z * sx) < 14) return false
  }
  return true
}
export const dt = 1 / D.hz
export function move(b: Body, input: Input, lv: number, power = 1, manual = 0, wet = false, blocked = false) {
  const car = b.ride === 'cng',
    r = RIDE[b.ride],
    { gas, steer, brake } = input
  if (b.grounded && gas < 0) b.grounded = false
  if (car) project(b.x, b.z, lane)
  const grade = car ? lane.grade * Math.cos(b.a - lane.angle) : 0
  const quick = power > 0 && b.engine && !blocked && !brake && !steer && gas >= 0 && !b.grounded
  if (!quick || (input.boost && b.cruise)) {
    b.cruise = false
    b.straight = 0
  } else {
    b.straight = gas ? b.straight + dt : 0
    if (input.boost || b.cruise || b.straight > D.cruiseS) b.cruise = clear(b, lv)
  }
  const depth = shore(b.x, b.z, lv) * 0.17
  let max = (b.cruise ? r.cruise : r.mps) * power
  if (car)
    max =
      lane.d > D.halfRoadM ? Math.min(max, D.offRoadMps) : max * (1 - Math.max(-0.15, Math.min(0.25, grade)))
  else if (depth < (b.ride === 'tour' ? 0.9 : 0.7)) max = Math.min(4, max)
  const target =
    blocked || b.grounded ? 0 : manual || (b.engine ? max : 0) * (b.cruise ? 1 : gas < 0 ? gas * 0.32 : gas)
  if (brake || blocked) b.v -= clamp(b.v, dt * (wet ? D.wetBrakeMps2 : D.brakeMps2))
  else b.v += (target - b.v) * (1 - Math.exp((-dt * (target ? 2.303 : 1.15)) / D.riseS[b.ride]))
  if (b.grounded || Math.abs(b.v) < 0.01) b.v = 0
  let turn =
    ((-steer * D.turnDegS[b.ride] * Math.PI) / 180) *
    Math.min(1, (car ? 0 : 0.4) + Math.abs(b.v) / (r.mps * (car ? 0.2 : 0.5))) *
    (b.v < 0 ? -1 : 1)
  if (car && Math.abs(b.v) > 0.05) {
    const tangent = lane.angle + (Math.cos(lane.angle - b.a) < 0 ? Math.PI : 0)
    const delta = angleDiff(tangent, b.a)
    if (!steer && Math.abs(delta) < 1.1) turn += delta * 6
    if (lane.d > 3 && !steer) turn += clamp(angleDiff(Math.atan2(lane.x - b.x, lane.z - b.z), b.a), 1) * 0.6
    turn = clamp(turn, Math.max(0.6, 4.41 / Math.abs(b.v)))
  }
  b.turn = turn
  b.a += turn * dt
  b.slip = car ? 0 : b.slip * Math.exp(-dt * (b.ride === 'speed' ? 1.6 : 2.5)) - turn * b.v * dt * 0.45
  const s = Math.sin(b.a),
    c = Math.cos(b.a)
  let x = b.x + (b.v * s + b.slip * c) * dt,
    z = b.z + (b.v * c - b.slip * s) * dt
  if (car) {
    project(x, z, ahead)
    const edge = closest(b) ? D.edgeM : D.halfRoadM
    if (ahead.d > edge) {
      const q = edge / ahead.d
      x = ahead.x + (x - ahead.x) * q
      z = ahead.z + (z - ahead.z) * q
      b.v *= 0.96
    }
  } else if (shore(x, z, lv) <= D.shoreM) {
    b.v = 0
    b.slip = 0
    b.cruise = false
    return
  } else if (depth < 0.4 && b.v > 4) b.grounded = true
  b.dist += Math.hypot(x - b.x, z - b.z)
  b.x = x
  b.z = z
}
