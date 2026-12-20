import models from '../../../../public/places/rivers/models/manifest.json'
import {
  SEA,
  ARCADE as A,
  drawScale,
  BOATS,
  BoatKey,
  DRIVE,
  STEP_S as dt,
  handling,
  KEEL_CLEARANCE_M,
} from '../tuning'
import { World, clamp } from '../world/world'
export const sizes = Object.fromEntries(
  models.map((m) => [
    m.name,
    {
      w: (m.size.width_x * (drawScale[m.name] || 1) * A.hullScale) / 2,
      l: (m.size.length_z * (drawScale[m.name] || 1) * A.hullScale) / 2,
    },
  ]),
)
sizes.rescue_raft = { w: sizes.banana_raft.w * SEA.raftScale, l: sizes.banana_raft.l * SEA.raftScale }
export const controls = {
  turn: 0,
  throttle: 0,
  brake: false,
  cruise: false,
  fire: false,
  bail: false,
  use: false,
}
export type Input = typeof controls
export function boat(x: number, z: number, key: BoatKey = 'engine_nouka') {
  return {
    x,
    z,
    key,
    px: x,
    pz: z,
    yaw: 0.71,
    prevYaw: 0.71,
    speed: 0,
    slip: 0,
    straight: 0,
    cruising: false,
    grounded: false,
    depth: 0,
    moved: 0,
  }
}
export type Boat = ReturnType<typeof boat>
// Check the moving end of the waterline as well as the keel. Testing the
// leading end in reverse lets a grounded bow back out of shallow water.
export function navigable(w: World, b: Boat, x: number, z: number, forward: number) {
  const min = BOATS[b.key].draughtM + KEEL_CLEARANCE_M
  if (w.depth(x, z) < min || w.shore(x, z) < 1) return false
  const size = sizes[b.key]
  const d = forward < 0 ? -size.l : size.l
  const u = x + Math.sin(b.yaw) * d,
    v = z + Math.cos(b.yaw) * d
  return w.depth(u, v) >= min && w.shore(u, v) >= size.w
}
export function drive(
  b: Boat,
  input: Input,
  w: World,
  clear: boolean,
  power = 1,
  rowing = false,
  pushX = 0,
  pushZ = 0,
) {
  const { x, z, key } = b,
    h = handling[key],
    spec = BOATS[key]
  b.px = x
  b.pz = z
  b.prevYaw = b.yaw
  const throttle = input.brake ? 0 : input.throttle || Number(input.cruise)
  const d = DRIVE.clearM
  const fx = Math.sin(b.yaw),
    fz = Math.cos(b.yaw)
  const safe =
    clear &&
    throttle > 0 &&
    Math.abs(input.turn) < 0.1 &&
    w.shore(x, z) > 28 &&
    w.shore(x + d * fx, z + d * fz) > 16 &&
    w.shore(x + (d * fx) / 2, z + (d * fz) / 2) > 15
  b.straight = safe ? b.straight + dt : 0
  b.cruising = safe && (input.cruise || b.straight >= DRIVE.cruiseAfterS) && spec.cruise > spec.top && !rowing
  const maxSpeed = rowing ? DRIVE.rowMps : (b.cruising ? spec.cruise : spec.top) * power
  const target = maxSpeed * throttle * (throttle < 0 ? DRIVE.reverseRatio : 1)
  const k = input.brake ? DRIVE.brakePerS : (Math.LN10 / h.accel90S) * (throttle === 0 ? 0.5 : 1)
  b.speed += (target - b.speed) * (1 - Math.exp(-dt * k))
  const rate = 0.4 + 0.6 * clamp(Math.abs(b.speed) / (0.3 * spec.top))
  const turn = ((-input.turn * rate * h.turnDegS * Math.PI) / 180) * dt * (input.brake ? 1.6 : 1)
  b.yaw += turn
  b.slip =
    (b.slip - b.speed * turn) * Math.exp(-(key === 'speedboat' ? DRIVE.slidePerS : DRIVE.slipPerS) * dt)
  const flow =
    input.brake || throttle < 0
      ? 0
      : Math.min(DRIVE.maxCurrentMps, (w.reg('flowSpeed', x, z) * w.current) / 80)
  const dx = (b.speed * fx + b.slip * fz + (flow * (w.reg('flowX', x, z) - 128)) / 127 + pushX) * dt
  const dz = (b.speed * fz - b.slip * fx + (flow * (w.reg('flowZ', x, z) - 128)) / 127 + pushZ) * dt
  b.grounded = !navigable(w, b, x + dx, z + dz, b.speed)
  if (!b.grounded) {
    b.x += dx
    b.z += dz
  } else {
    b.speed *= 0.88
    b.slip *= 0.88
    if (dx && navigable(w, b, x + dx, z, b.speed)) b.x += dx
    else if (dz && navigable(w, b, x, z + dz, b.speed)) b.z += dz
  }
  b.moved = Math.hypot(x - b.x, z - b.z)
  b.depth = w.depth(b.x, b.z) - spec.draughtM
}
