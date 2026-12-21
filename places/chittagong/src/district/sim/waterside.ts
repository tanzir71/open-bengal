import type { Shift } from '../jobs/shift'
import { act, can, clockOf } from '../jobs/run'
import { nextHigh } from '../jobs/clock'
import { warp } from './motion'
import * as lighter from './lighter'
import * as storm from './storm'
import { LIGHTER, STORM } from '../tuning'
import type { XY } from '../world/types'
function passTime(g: Shift, minutes: number) {
  if (minutes <= 0) return
  const note = act.time(g.r, minutes, false)
  g.h.events.emit('host:resume', { skip: minutes })
  if (note && 'short' in note) g.punch()
}
export function waterStart(g: Shift) {
  const { w, r, s, p } = g,
    j = r.job!
  if (s?.kind === 'load') {
    const angle = ((w.places[s.site] as any).ships[0].head * Math.PI) / 180
    warp(p, s.x - 28 * Math.cos(angle), s.z + 28 * Math.sin(angle), 'lighter')
    p.angle = angle
    r.sim = lighter.newLighter({ seed: j.id, heat: j.heat, cargo: j.p.cargo })
  }
  if (s?.kind === 'bar') {
    r.sim = {
      index: 0,
      clear: 0,
      draft: (g.tally as any).draft,
      chart: w.channel.bars.slice().reverse(),
      travel: 0,
    }
  }
  if (s?.kind === 'unload') {
    warp(p, s.x, s.z, 'lighter')
  }
  if (s?.kind === 'storm') {
    const point = ([x, z]: XY) => ({ x, z })
    const berths = w.port.berths.map((b) => point(b.a)),
      spots = {
        blocks: w.port.blocks.map((b) => point(b.a)),
        cranes: berths.slice(-8),
        lighters: g.sites.filter((v) => v.ghat),
        sheds: w.port.sheds.map((v) => point(v.p[0])),
        berths,
      }
    const water = nextHigh(r.min + 60, r.phase).min - r.min
    r.sim = {
      ...storm.newStorm({ seed: j.id, heat: j.heat, spots, highWaterS: water < 420 ? water : undefined }),
      selected: 0,
      crewId: '',
      mine: '',
      trip: 0,
    }
    if (s.p.alert >= 4) {
      r.sim.alert = 4
      r.sim.to4 = 0
    }
  }
}
function load(g: Shift, dt: number) {
  const d = g.r.sim
  if (g.action.startsWith('hold')) lighter.aim(d, Number(g.action.slice(4)))
  for (const [key, delta] of [
    ['left', -1],
    ['right', 1],
    ['up', -2],
    ['down', 2],
  ] as const)
    if (g.pressed(key)) lighter.aim(d, d.zone + delta)
  if (g.pressed('crew') && can(g.r).sendCrew) d.trim = !d.trim
  if (g.pressed('second')) d.nextGrab = Math.min(d.nextGrab, 1)
  if (d.trim) {
    const lo = d.holds.indexOf(Math.min(...d.holds)),
      hi = d.holds.indexOf(Math.max(...d.holds))
    const t = Math.min(dt * LIGHTER.crewTps, (d.holds[hi] - d.holds[lo]) / 2)
    d.holds[lo] += t
    d.holds[hi] -= t
  }
  lighter.advance(d, dt)
  if (d.over) {
    g.tally.tonnes = lighter.loaded(d)
    g.tally.result = lighter.result(d)
    Object.assign(g.tally, { draft: lighter.draft(d) })
    g.next()
  }
}
function bar(g: Shift, dt: number) {
  const { p, r } = g,
    d = r.sim,
    b = d.chart[d.index]
  if (d.travel > 0) {
    d.travel -= dt
    if (d.travel <= 0) {
      warp(p, b.at[0], b.at[1], 'lighter')
      d.index++
      if (d.index === d.chart.length) g.next()
      else g.checkpoint()
    }
    return
  }
  const crossing = lighter.crossing(r.min, d.draft, b.chartM, r.phase)
  const dark = clockOf(r).night && !can(r).nightBar
  if (g.pressed('second')) {
    passTime(g, dark ? (1800 - clockOf(r).ofDay) % 1440 : crossing.ok ? 10 : crossing.waitMin + 1)
    return
  }
  if (g.pressed('act')) {
    if (dark) {
      g.say('Wait for dawn or bring the sareng')
      return
    }
    if (!crossing.ok) {
      g.tally.result *= 2 / 3
      g.say('Aground · Wait for the flood', 6)
      passTime(g, crossing.waitMin + LIGHTER.aground.liftS)
      return
    }
    d.travel = LIGHTER.travelS
  }
}
function signal(g: Shift, dt: number) {
  const { r, p } = g,
    d = r.sim
  if (g.action.startsWith('task')) d.selected = Number(g.action.slice(4))
  if (g.pressed('up')) d.selected = (d.selected + d.tasks.length - 1) % d.tasks.length
  if (g.pressed('down')) d.selected = (d.selected + 1) % d.tasks.length
  const task = d.tasks[d.selected]
  if (g.pressed('crew') && can(r).sendCrew) d.crewId = task.id
  if (g.pressed('act')) {
    d.mine = task.id
    d.trip = Math.min(STORM.pickupS, Math.hypot(task.x - p.x, task.z - p.z) / STORM.moveMps)
  }
  if (d.crewId && storm.work(d, d.crewId, dt, STORM.crewRate)) d.crewId = ''
  if (d.mine) {
    const m = d.tasks.find((a: storm.Task) => a.id === d.mine)
    if (d.trip > 0) {
      d.trip -= dt
      if (d.trip <= 0) warp(p, m.x, m.z)
    } else if (storm.work(d, d.mine, dt, g.slow)) {
      d.mine = ''
      g.say('Secured · ' + m.kind)
    }
  }
  storm.advance(d, dt)
  if (d.over || storm.secured(d) === 1) {
    g.tally.result = storm.result(d)
    if (storm.secured(d) >= STORM.winShare) g.next()
    else g.finish(false)
  }
}
export function waterside(g: Shift, dt: number) {
  switch (g.s?.kind) {
    case 'load':
      load(g, dt)
      break
    case 'bar':
      bar(g, dt)
      break
    case 'unload':
      if (g.pressed('act')) {
        const n = g.w.place('banglabazar')
        warp(g.p, ...n.road)
        g.next()
      }
      break
    case 'storm':
      signal(g, dt)
      break
    default:
      return false
  }
  return true
}
