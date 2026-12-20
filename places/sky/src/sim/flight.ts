import { obstruction } from '../world/props'
import { route } from '../world/route'
import { NAV, MOTION as M, VIEW, FLY, HELIS, MAP, type Bird } from '../tuning'
import { clamp, type World, type Point } from '../world/world'

export function aircraft(p: Point, key: Bird = 'chil') {
  return {
    key,
    x: p.x,
    z: p.z,
    y: 0,
    vx: 0,
    vz: 0,
    yaw: 2.6,
    bank: 0,
    pitch: 0,
    up: 0,
    high: true,
    low: true,
    landed: true,
    safe: true,
    settle: 1,
    speed: 0,
    view: VIEW.siteM,
    turn: 0,
    back: 0,
  }
}
export type Flight = ReturnType<typeof aircraft>
export function landable(w: World, x: number, z: number, key: Bird) {
  const h = HELIS[key]
  if (w.clearings.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 18 ** 2)) return true
  if (w.near(x, z, MAP.clearM - h.padM * 0.5)) return true
  let min = Infinity,
    max = -Infinity
  const wet = w.shore(x, z) > 0
  if (wet && key !== 'machhranga') return false
  for (let i = 0; i <= 8; i++) {
    const u = x + (i === 8 ? 0 : Math.sin((i * Math.PI) / 4) * h.padM * 0.5),
      v = z + (i === 8 ? 0 : Math.cos((i * Math.PI) / 4) * h.padM * 0.5)
    const y = w.ground(u, v)
    if (y < 0 !== wet) return false
    min = Math.min(min, y)
    max = Math.max(max, y)
  }
  return max - min <= M.landUnderSlopeM && (wet || !obstruction(w, x, z, h.padM * 0.5))
}
export function fly(
  w: World,
  f: Flight,
  dt: number,
  dx: number,
  dy: number,
  load = 0,
  factor = 1,
  drift = 0,
  sling = false,
  cloud = false,
  delayS = 0,
  hover = false,
) {
  const h = HELIS[f.key],
    site = w.near(f.x, f.z, FLY.lowNearPostM),
    near = site && Math.hypot(site.x - f.x, site.z - f.z) < MAP.zoomM
  const low =
    cloud ||
    w.clearings.some((p) => (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < FLY.lowNearPostM ** 2) ||
    !f.high ||
    site?.kind === 'post'
  let x = (dx + dy) * Math.SQRT1_2,
    z = (dy - dx) * Math.SQRT1_2
  let turned = false
  if (f.turn <= 0 && (x || z)) {
    const ahead = MAP.turnM / Math.max(1, Math.hypot(x, z))
    for (let i = 1; i <= 5; i++) {
      if (!w.inside(f.x + (x * ahead * i) / 5, f.z + (z * ahead * i) / 5)) {
        f.back = Math.atan2(-x, -z)
        f.turn = 1.35
        turned = true
        break
      }
    }
  }
  if (f.turn > 0) {
    x = Math.sin(f.back)
    z = Math.cos(f.back)
    f.turn -= dt
  }
  const moving = !!(x || z)
  const max = (low ? h.lowMps : h.highMps) * factor * (sling ? 0.75 : 1)
  const scale = max / Math.max(1, Math.hypot(x, z))
  const ax = x * scale - f.vx + (moving ? drift : 0),
    az = z * scale - f.vz + (moving ? drift : 0)
  const rate = moving ? (max * (1 - load * 0.1)) / M.accelS : Math.max(max, f.speed) / M.brakeS
  const a = Math.min(1, (rate * dt) / (Math.hypot(ax, az) || 1))
  f.vx += ax * a
  f.vz += az * a
  const u = f.x + f.vx * dt,
    v = f.z + f.vz * dt
  if (w.inside(u, v)) {
    f.x = u
    f.z = v
  } else {
    f.vx = f.vz = 0
  }
  f.speed = Math.hypot(f.vx, f.vz)
  const delta = Math.atan2(f.vx, f.vz) - f.yaw,
    d = Math.atan2(Math.sin(delta), Math.cos(delta))
  if (f.speed > M.creepMps) f.yaw += clamp(d, -1, 1) * Math.min((M.turnDegPerS * dt * Math.PI) / 180, 1)
  f.bank += (((-clamp(d, -1, 1) * M.bankDeg * Math.PI) / 180) * clamp(f.speed / max) - f.bank) * dt * 6
  f.pitch += (((moving ? 1 : -1) * clamp(f.speed / max) * M.pitchDeg * Math.PI) / 180 - f.pitch) * dt * 6
  f.low = low || (!moving && f.speed < M.creepMps) || !!(near && f.speed < h.lowMps)
  f.safe = !hover && landable(w, f.x, f.z, f.key)
  if (!moving && f.speed < M.landUnderMps && f.safe) f.settle = clamp(f.settle + dt / (M.settleS + delayS))
  else f.settle = 0
  f.landed = f.settle >= 1
  const ground = Math.max(0, w.ground(f.x, f.z))
  const target = (f.low ? M.lowUpM : M.highUpM) * (1 - f.settle)
  f.up += clamp(target - f.up, (-dt * M.highUpM) / M.settleS, (dt * M.highUpM) / M.settleS)
  if (f.landed) f.up = 0
  f.y = Math.max(ground, f.y + (ground + f.up - f.y) * clamp(dt * 10))
  if (f.landed) f.y = ground
  f.view +=
    ((near && f.speed < h.lowMps ? VIEW.siteM : f.low ? VIEW.lowM : VIEW.highM) - f.view) *
    clamp((dt * 3) / VIEW.easeS)
  return turned
}
const routes = new WeakMap<Flight, { goal: Point; path: Point[]; from: Point }>()
export function guideVector(f: Flight, goal: Point, w: World) {
  let plan = routes.get(f)
  if (
    !plan ||
    plan.goal.x !== goal.x ||
    plan.goal.z !== goal.z ||
    (f.landed &&
      Math.hypot(f.x - plan.from.x, f.z - plan.from.z) > 4 &&
      Math.hypot(f.x - goal.x, f.z - goal.z) > 4)
  ) {
    plan = { goal, path: route(w, f, goal), from: { x: f.x, z: f.z } }
    routes.set(f, plan)
  }
  const path = plan.path
  if (path.length > 1 && Math.hypot(path[0].x - f.x, path[0].z - f.z) < NAV.turnM) path.shift()
  goal = path[0]
  const u = goal.x - f.x,
    v = goal.z - f.z,
    d = Math.hypot(u, v)
  const k = d <= 4 ? 0 : (path.length > 1 ? 1 : clamp((d - 2) / NAV.brakeM)) / d
  return { x: (u - v) * Math.SQRT1_2 * k, y: (u + v) * Math.SQRT1_2 * k }
}
