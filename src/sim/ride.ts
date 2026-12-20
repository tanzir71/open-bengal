// A vehicle on its way from one stop to another, and the traffic around it. Pure: no page, no Three.js, no Math.random.
import { DRIVE, TRAVEL } from '../road/tuning'
import { laneOff, type Road, type Roads } from '../world/roads'
import { hash } from '../world/world'

export interface Ride {
  from: string
  to: string
  model: string
  cursor: { r: Road; s: number; g: number }
  sample: { x: number; z: number; yaw: number }
  way: [Road, boolean][]
  /** Metres driven, and how far it is */
  d: number
  km: number
  v: number
  /** Metres the road's own clock has run. Traffic is a function of it, so nothing about traffic is stored */
  flow: number
  pose: { x: number; y: number; z: number; yaw: number; pitch: number }
}
/** One game metre is ten real ones and one second is one clock minute: 90 m/s is a coach at 54 km/h. */
export const RIDE = { cruiseMps: 90, slowMps: 26, easeS: 2.5, pullInM: 260, idleFlowMps: 26 }

export function board(roads: Roads, from: string, to: string, model = 'bus_red'): Ride {
  const way = roads.way(from, to),
    ride: Ride = {
      cursor: { r: way[0][0], s: 0, g: 1 },
      sample: { x: 0, z: 0, yaw: 0 },
      from,
      to,
      model,
      way,
      d: 12,
      v: 0,
      flow: 0,
      km: way.reduce((a, [r]) => a + r.len, 0) / 100,
      pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
    }
  return (place(roads, ride), ride)
}
/** Which road it is on, how far along, and which way it is driven */
export function whereOn(ride: Ride) {
  let left = ride.d
  const c = ride.cursor
  for (let i = 0; i < ride.way.length; i++) {
    const [r, fwd] = ride.way[i]
    if (left <= r.len || i === ride.way.length - 1) {
      c.r = r
      c.s = fwd ? Math.min(r.len, left) : Math.max(0, r.len - left)
      c.g = fwd ? 1 : -1
      break
    }
    left -= r.len
  }
  return c
}
function place(roads: Roads, ride: Ride, offset = 0, turning = 0) {
  const { r, s, g } = whereOn(ride),
    p = roads.point(
      r,
      s,
      laneOff(r, g, 1) +
        g * offset -
        g * TRAVEL.pullOverM * Math.max(0, 1 - Math.min(ride.d, ride.km * 100 - ride.d) / RIDE.pullInM),
      ride.sample,
    ),
    rise = roads.deck(r, s + 4 * g) - roads.deck(r, s - 4 * g)
  const yaw = p.yaw - turning * 0.06 + (g < 0 ? Math.PI : 0),
    turn = Math.atan2(Math.sin(yaw - ride.pose.yaw), Math.cos(yaw - ride.pose.yaw)),
    ease = ride.v ? 0.12 : 1
  const pose = ride.pose
  pose.x = ride.v ? pose.x + (p.x - pose.x) * 0.5 : p.x
  pose.z = ride.v ? pose.z + (p.z - pose.z) * 0.5 : p.z
  pose.y = 1.53 + roads.deck(r, s)
  pose.yaw += turn * ease
  pose.pitch = -Math.atan2(rise, 8)
}
/** One fixed step. slow: someone is talking to you, or you are looking round */
export function step(
  roads: Roads,
  ride: Ride,
  dt: number,
  slow: boolean,
  cruise = RIDE.cruiseMps,
  offset = 0,
  turning = 0,
) {
  const left = ride.km * 100 - 12 - ride.d,
    want =
      left <= 0.5
        ? 0
        : Math.min(slow ? Math.min(cruise, RIDE.slowMps) : cruise, 6 + (left / RIDE.pullInM) * RIDE.cruiseMps)
  ride.v += (want - ride.v) * Math.min(1, dt / (RIDE.easeS * 0.4))
  if (left <= 0.5) ride.v = 0
  ride.d += Math.min(ride.v * dt, Math.max(left, 0))
  ride.flow += Math.max(ride.v, RIDE.idleFlowMps) * dt
  place(roads, ride, offset, turning)
  return left > 0.5
}
const OUTER = ['rickshaw', 'bus_blue', 'leguna', 'cng', 'bus_green', 'motorbike', 'double_decker']
const MIX = [
  'bus_blue',
  'truck',
  'bus',
  'cng',
  'truck',
  'suv_white',
  'bus_green',
  'motorbike',
  'car_silver',
  'leguna',
  'truck',
  'car_black',
]
/** Everything else on this road near s, as a function of the flow alone. Same flow, same traffic. */
export function traffic(
  ride: Ride,
  put: (name: string, r: Road, s: number, g: number, lane: number) => void,
  reachM = 170,
) {
  const { r, s, g } = whereOn(ride)
  for (let side = 1; side >= -1; side -= 2)
    for (let lane = 1; lane <= r.lanes; lane++) {
      const ours = side === g,
        gap = 62 + lane * 14,
        // In our own lane they keep our speed, or we would drive through them. The inner lane is a little quicker.
        run = side * ride.flow * (lane > 1 ? 1.12 : 1),
        first = Math.floor((s - reachM - run) / gap)
      for (let k = first; k <= first + Math.ceil((2 * reachM) / gap); k++) {
        const h = hash(k, r.i * 8 + lane + (side > 0 ? 0 : 4), 7)
        if (h > 0.72) continue
        const at = k * gap + run + h * 20
        if (
          at < 4 ||
          at > r.len - 4 ||
          (ours && (lane === 1 || ride.model === 'truck') && Math.abs(at - s) < DRIVE.clearanceM)
        )
          continue
        const mix = lane === 1 && r.lanes > 1 ? OUTER : MIX
        put(mix[Math.floor((h / 0.72) * mix.length)], r, at, side, lane)
      }
    }
}
