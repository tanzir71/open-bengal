import { act } from '../jobs/run'
import { Day, Run } from '../jobs/types'
import { blockOf, DAY, MOVE, STREET } from '../tuning'
import { Point, Town, World } from '../world'
import { Market } from './market'
import { dist, nearest, Pop, Walk } from './street'
export const events = () => ({
  covered: false,
  downS: 0,
  dog: 0,
  crows: 0,
  round: false,
  gate: false,
  warning: 0,
  train: -1,
  wet: false,
  rival: false,
  dug: false,
  checked: false,
  shoo: false,
  rideTo: -1,
  rideS: 0,
  rideTotal: 0,
  atGate: -1,
  gustS: 0,
})
export type Events = ReturnType<typeof events>
export function fare(t: Town, p: Point, id: number) {
  const here = nearest(p, t.pitches),
    metres = (here.links.find((a) => a[0] === id)?.[1] || 0) + Math.round(dist(here, p))
  return { metres, cost: MOVE.rickshaw.base + Math.round((metres / 100) * MOVE.rickshaw.per100m) }
}
export function ride(t: Town, r: Run, m: Walk, _s: Market, f: Events, id: number, pop: Pop) {
  const { metres, cost } = fare(t, r.pose, id)
  if (r.money < cost || m.down || m.wait || !metres) {
    pop(m.down ? 'Lift the bhar first' : 'No ride available')
    return false
  }
  f.rideTo = id
  f.rideTotal = f.rideS = act.move(r, id, metres, true)
  m.speed = 0
  return true
}
export function arrive(t: Town, r: Run, m: Walk, f: Events, s: Market, d: Day) {
  const p = t.pitches[f.rideTo]
  f.rideTo = -1
  r.pose.x = p.x
  r.pose.z = p.z
  Object.assign(m.prev, r.pose)
  s.sec += f.rideTotal
  while (s.sec >= DAY.hourS) {
    s.sec -= DAY.hourS
    act.hourPasses(r, d, r.own.includes('umbrella'))
  }
}
export function train(_w: World, f: Events, clock: number, d: Day) {
  const period = d.on.some((o) => o.id === 'trains') ? STREET.busyTrainS : STREET.trainS
  const t = clock % period,
    delay = STREET.firstTrainS,
    pass = STREET.passS
  f.train = t >= delay && t <= delay + pass ? (t - delay) / pass : -1
  f.gate = t >= delay - STREET.closedS && t <= delay + pass
  f.warning =
    t >= delay - STREET.closedS - STREET.bellS && t < delay - STREET.closedS ? delay - STREET.closedS - t : 0
}
export function environment(
  w: World,
  r: Run,
  d: Day,
  m: Walk,
  s: Market,
  f: Events,
  dt: number,
  pop: Pop,
  committee = true,
) {
  train(w, f, m.clock, d)
  const p = r.pose
  f.atGate = w.town.gates.findIndex(([x, z]) => Math.hypot(x - p.x, z - p.z) < 24)
  f.wet = d.wet.includes(blockOf(r.hour))
  if (f.wet && d.sky === 'storm' && !m.down) {
    f.gustS += dt
    if (f.gustS >= STREET.gustS) {
      m.bhar.v += m.steady ? 0 : STREET.gustRad * 4
      f.gustS = 0
      pop('A gust of wind')
    }
  }
  const has = (name: string) => d.on.some((o) => o.at === s.district && o.id === name)
  f.rival = has('rival')
  f.dug = has('dug')
  if (!m.down) {
    f.downS = f.dog = f.crows = 0
    f.shoo = false
    f.round = false
    return
  }
  f.downS += dt
  const lose = (side: 'front' | 'back') => {
    const pot = m.bhar[side].pop()
    if (pot) {
      act.lose(r, pot)
      pop('One pot lost')
    }
  }
  if (f.downS > STREET.petDelayS && !f.shoo) {
    if (has('dogs') && m.bhar.back.length) {
      f.dog += dt
      if (f.dog > STREET.dogS) {
        lose('back')
        f.shoo = true
        f.dog = 0
      }
    }
    if (has('crows') && !f.covered && m.bhar.front.length) {
      f.crows += dt
      if (f.crows > STREET.crowS) {
        lose('front')
        f.shoo = true
        f.crows = 0
      }
    }
  }
  if (f.covered) f.crows = 0
  const visitor = d.on.find((o) => o.id === 'round' && o.at === s.district)
  f.round = !!(r.mode !== 'shop' && committee && visitor && !f.checked && r.hour >= (visitor.hour ?? 0))
  if (f.round && f.downS > STREET.roundS) {
    f.checked = true
    if (!f.covered) {
      m.down = false
      s.sec += DAY.hourS / 6
      pop('Cover the pots and move on · 10 minutes')
    } else pop('The pots are covered')
  }
}
export function gateStops(w: World, m: Walk, r: Run, f: Events) {
  if (!f.gate || f.atGate < 0) return
  const [x, z] = w.town.gates[f.atGate],
    p = r.pose
  const d = Math.hypot(p.x - x, p.z - z),
    last = Math.hypot(m.prev.x - x, m.prev.z - z)
  if (d < STREET.gateRadiusM && d < last) {
    p.x = m.prev.x
    p.z = m.prev.z
    m.speed = 0
  }
}
