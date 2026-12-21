import { MOVE, PACE, SHIFT } from '../tuning'
import type { Region, World } from '../world/types'
import type { Host } from '../../district'
export const player = () => ({
  x: 5041.9,
  z: 2237,
  px: 5041.9,
  pz: 2237,
  angle: 0.8,
  vx: 0,
  vz: 0,
  speed: 0,
  mode: 'foot',
  cargo: false,
  trailer: 0,
  who: 'docker',
  stride: 0,
})
export type Player = ReturnType<typeof player>
export function warp(p: Player, x: number, z: number, mode = 'foot') {
  p.x = p.px = x
  p.z = p.pz = z
  p.vx = p.vz = p.speed = 0
  p.mode = mode
}
export function canEnter(w: World, r: Region, p: Player, x: number, z: number, tide: number) {
  if (x < 1 || z < 1 || x >= w.man.worldM[0] - 1 || z >= w.man.worldM[1] - 1) return false
  const edge = r.edge(x, z, tide)
  if (p.mode === 'sampan' || p.mode === 'lighter') return edge > 2
  const [rd, cls] = r.road(x, z) as [number, string]
  if (edge > 0 && !(rd < 0 && ['main', 'road'].includes(cls))) return false
  if (
    p.mode !== 'foot' &&
    !r.isPort(x, z) &&
    rd > 6 &&
    Number(r.road(p.x, p.z)[0]) < rd &&
    rd > Number(r.road(p.x, p.z)[0]) + 0.001
  )
    return false
  if (rd < 0) return true
  for (const b of w.port.blocks) {
    const dx = x - b.a[0],
      dz = z - b.a[1],
      u = dx * b.dir[0] + dz * b.dir[1],
      v = dx * b.across[0] + dz * b.across[1]
    if (u > 0 && u < Math.floor(b.bays / 2) * 12.9 && v > 0 && v < b.rows * 2.74) return false
  }
  for (const g of w.port.gates) {
    const dx = x - g.p[0],
      dz = z - g.p[1],
      u = dx * g.dir[0] + dz * g.dir[1],
      v = Math.abs(dx * g.dir[1] - dz * g.dir[0])
    if (p.mode !== 'foot' && Math.abs(u) < 0.6 && v > MOVE.gateWidthM / 2 && v < 110) return false
  }
  return true
}
export function move(h: Host, w: World, r: Region, p: Player, tide: number, dt: number, boost = 1) {
  const i = h.input,
    fast = i.held('fast'),
    x = i.axis('moveX'),
    z = i.axis('moveZ')
  const speed =
    (p.mode === 'bike' ? (fast ? MOVE.bikeSprintMps : PACE.bike) : fast ? PACE.run : PACE.foot) * boost
  const k = (Math.SQRT1_2 * speed) / Math.max(1, Math.hypot(x, z)),
    response = Math.min(1, MOVE.accelerationPerS * dt)
  p.vx += ((x + z) * k - p.vx) * response
  p.vz += ((z - x) * k - p.vz) * response
  const nx = p.x + p.vx * dt,
    nz = p.z + p.vz * dt
  if (canEnter(w, r, p, nx, p.z, tide)) p.x = nx
  else p.vx = 0
  if (canEnter(w, r, p, p.x, nz, tide)) p.z = nz
  else p.vz = 0
  p.speed = Math.hypot(p.vx, p.vz)
  if (p.speed > 0.05) {
    p.angle = Math.atan2(p.vx, p.vz)
    p.stride += p.speed * dt * 4
  }
}

export function drive(h: Host, w: World, r: Region, p: Player, tide: number, dt: number, slow = 1) {
  const x = h.input.axis('moveX'),
    z = -h.input.axis('moveZ')
  const v = (z > 0 ? (p.cargo ? PACE.truck : SHIFT.emptyMps) : SHIFT.reverseMps) * slow * z
  p.speed +=
    (v - p.speed) *
    Math.min(1, dt / (Math.abs(v) > Math.abs(p.speed) ? SHIFT.truckAccelS : SHIFT.truckBrakeS))
  p.angle -= ((x * dt * SHIFT.truckTurnDegS * Math.PI) / 180) * (p.speed < -0.1 ? -1 : 1)
  p.trailer += (Math.sin(p.angle - p.trailer) * Math.abs(p.speed) * dt) / SHIFT.trailerLengthM
  const nx = p.x + Math.sin(p.angle) * p.speed * dt,
    nz = p.z + Math.cos(p.angle) * p.speed * dt
  if (canEnter(w, r, p, nx, nz, tide)) {
    p.x = nx
    p.z = nz
  } else p.speed = 0
}
