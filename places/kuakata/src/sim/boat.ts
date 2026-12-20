import { BOAT, MOTION as M } from '../rules/tuning'
import type { World, Point } from '../rules/world'
import type { Sky } from '../rules/sky'
export type Helm = Point & { ry: number; hull: number; water: number; diesel: number; engine: string }
export const motion = () => ({ v: 0, slip: 0, straight: 0, cruise: false, fast: true, grounded: false })
export type Motion = ReturnType<typeof motion>
export const clamp = (n: number, l = 0, h = 1) => Math.max(l, Math.min(h, n))
export function drive(
  b: Helm,
  m: Motion,
  w: World,
  s: Sky,
  t: number,
  dt: number,
  turn: number,
  axis: number,
  load = 0,
  power = 1,
  manual = 0,
  drift = 0,
) {
  if (m.fast) {
    b.ry -= ((turn * M.turn[0] * Math.PI) / 180) * dt
    return 0
  }
  const tide = s.tide(t),
    edge = w.edge(b.x, b.z, tide),
    ahead = w.edge(b.x + Math.sin(b.ry) * 100, b.z + Math.cos(b.ry) * 100, tide)
  m.straight = axis > 0 && !turn && edge > M.clear && ahead > 20 ? m.straight + dt : 0
  if (m.straight === 0) m.cruise = false
  const high = m.straight >= M.straight && m.cruise
  // edge() is the navigable boundary. The synthetic fishing depth can be below draught
  // throughout a river at low tide. Slow through that water, and ground only at the bank.
  const draught = M.draught + load * (M.fullDraught - M.draught)
  const shallowWater = w.depth(b.x, b.z, tide) < draught
  const speed =
    manual ||
    axis *
      (axis < 0 ? M.reverse : high ? BOAT.cruise : BOAT.dodge) *
      power *
      (shallowWater ? 0.7 : 1) *
      (1 - 0.1 * load) *
      (1 - b.water * 0.6)
  const rate =
    M.turn[0] +
    (M.turn[1] - M.turn[0]) * clamp(Math.abs(m.v) / 9) +
    (M.turn[2] - M.turn[1]) * clamp((m.v - 9) / 6)
  const rot = ((-turn * rate * Math.PI) / 180) * dt
  b.ry += rot
  m.slip = (m.slip - m.v * Math.sin(rot)) * Math.exp(-dt * (M.slip + (M.loadedSlip - M.slip) * load))
  m.v += (speed - m.v) * (1 - Math.pow(0.1, dt / (speed ? M.thrust : M.coast)))
  const fx = Math.sin(b.ry),
    fz = Math.cos(b.ry),
    wind = s.wind(t),
    stream = (s.tide(t + 4) > tide ? -1 : 1) * s.stream(t) * (w.coast(b.x, b.z) > 2000 ? 0.5 : 1)
  const x = b.x + dt * (fx * m.v + fz * m.slip + Math.cos(wind.to) * drift),
    z = b.z + dt * (fz * m.v - fx * m.slip + Math.sin(wind.to) * drift + stream)
  const next = w.edge(x, z, tide),
    shallow = next < (shallowWater ? 5 : 3)
  if (shallow && next <= edge) {
    if (!m.grounded && Math.abs(m.v) > 1) b.hull = Math.max(0.01, b.hull - M.ground)
    m.v = 0
    m.slip = 0
    m.grounded = true
    return 0
  }
  m.grounded = false
  b.x = x
  b.z = z
  return Math.abs(m.v) * dt
}
