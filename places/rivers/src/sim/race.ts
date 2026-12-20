import { Run, Stage } from '../jobs/run'
import { Boat } from './boat'
import { World, distance } from '../world/world'
import { FLEET } from '../tuning'
export function nextGate(b: Boat, w: World, s: Stage) {
  let best = -Infinity,
    x = b.x,
    z = b.z
  for (let i = -8; i <= 8; i++) {
    const a = b.yaw + i * 0.18,
      u = Math.sin(a),
      v = Math.cos(a)
    let depth = 64
    for (let d = 6; d <= FLEET.gateGapM; d += 6)
      depth = Math.min(depth, w.shore(b.x + u * d, b.z + v * d), w.depth(b.x + u * d, b.z + v * d) * 20)
    if (depth - Math.abs(i) > best) {
      x = b.x + u * FLEET.gateGapM
      z = b.z + v * FLEET.gateGapM
      best = depth - Math.abs(i)
    }
  }
  s.x = x
  s.z = z
  s.p.course = Math.atan2(x - b.x, z - b.z)
  s.p.ready = true
  s.radiusM = FLEET.gateRadiusM
}
export function race(r: Run, b: Boat, s: Stage, w: World) {
  if (!s.p.ready || s.p.course === undefined) nextGate(b, w, s)
  if (distance(s, b) > s.radiusM) return false
  if (++r.stageProgress >= (s.p.n || 1)) return true
  nextGate(b, w, s)
  return false
}
export const beat = (r: Run) => Math.cos((r.jobClockS * Math.PI * 2) / FLEET.beatS)
export function stroke(r: Run) {
  if (beat(r) > 0.55) r.stroke = r.jobClockS
}
