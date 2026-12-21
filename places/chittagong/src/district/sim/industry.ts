import { distance, type Shift } from '../jobs/shift'
import { act, seasonOf } from '../jobs/run'
import type { Stage, Run } from '../jobs/types'
import { metres } from '../world/types'
import type { Region, XY } from '../world/types'
import { drive, warp } from './motion'
import { CARE, ROADWORK as K, SAMPAN, YARD, TOOLS, TICKETS } from '../tuning'
import * as yard from './stack'
import { tideRate } from '../jobs/clock'

export function shop(g: Shift) {
  const { r, action: k } = g
  if (g.page !== 'stall') return false
  if (k === 'close' || k === 'stall' || g.i.pressed('stall')) {
    g.page = ''
    return true
  }
  if (!k) return true
  let ok = false
  if (k === 'tea' || k === 'meal') ok = act[k](r)
  if (k === 'diesel' && r.needs.fuel < 1 && r.money >= CARE.diesel) {
    r.money -= CARE.diesel
    r.needs.fuel = Math.min(1, r.needs.fuel + 1 / K.tankL)
    ok = true
  }
  if (k === 'sleep') {
    const m = g.w.place('mess')
    warp(g.p, m.x, m.z)
    const change = act.sleep(r)
    g.h.events.emit('host:resume', { skip: CARE.sleepH * 60 })
    if (change && 'short' in change) g.punch()
    g.page = ''
    ok = true
  }
  if (Object.hasOwn(TOOLS, k)) ok = act.buy(r, k as keyof Run['tools'])
  if (Object.hasOwn(TICKETS, k)) ok = act.ticket(r, k)
  g.say(ok ? 'Done' : 'Check your balance or ticket requirements')
  g.checkpoint()
  return true
}
export function prepare(g: Shift, s: Stage) {
  const { r, w, p } = g,
    j = r.job!
  if (s.kind === 'stack') {
    if (s.p.rail) {
      const [ix, iz] = w.port.terminals[0].inland
      warp(p, s.x + ix * 22, s.z + iz * 22)
    }
    const y = yard.newYard({
      seed: j.id,
      heat: j.heat,
      tiers: j.twists.includes('full') ? YARD.tiersFull : YARD.tiers,
      reefer: s.p.reefer || j.twists.includes('reefer'),
      rail: s.p.rail,
    })
    r.sim = { ...y, b: y.plan[0], row: -1, delay: 0 }
    p.mode = 'foot'
  }
  if (s.kind === 'gate') {
    const b = w.port.blocks.find((v) => v.id === j.p.block)!,
      gate = w.port.gates.find((v) => v.term === j.p.term)!
    warp(p, b.a[0] - b.across[0] * 5, b.a[1] - b.across[1] * 5, 'truck')
    p.angle = p.trailer = Math.atan2(gate.p[0] - p.x, gate.p[1] - p.z)
    p.cargo = true
  }
  if (s.kind === 'drive') {
    const a = w.place(j.p.term).id,
      b = s.site
    const route = g.routes.road[Math.min(a, b) + '-' + Math.max(a, b)] || []
    r.sim = { route: a < b ? route.slice() : route.slice().reverse(), at: 0 }
  }
  if (s.kind === 'reverse') {
    const y = w.places[s.site].yard
    const a = Math.atan2(...(y.dir as XY))
    const x = y.a[0] + y.dir[0] * (s.p.slot * 10 + 10) + y.across[0] * 6,
      z = y.a[1] + y.dir[1] * (s.p.slot * 10 + 10) + y.across[1] * 6
    r.sim = { x, z, a }
    warp(p, x + y.dir[0] * 12, z + y.dir[1] * 12, 'truck')
    p.angle = p.trailer = a
    p.cargo = true
  }
  if (s.kind === 'cross') {
    const c = g.sites[s.site].crossing as any,
      route = c.p.slice() as XY[]
    r.sim = { route, at: 1, trip: 0, elapsed: 0, water: 0, engine: false }
    warp(p, ...route[0], 'sampan')
  }
}
function stack(g: Shift, dt: number) {
  const y = g.r.sim
  if (y.delay > 0) {
    y.delay -= dt
    return
  }
  const k = g.action
  if (g.pressed('left')) y.row = Math.max(-1, y.row - 1)
  if (g.pressed('right')) y.row = Math.min(y.rows - 1, y.row + 1)
  if (g.pressed('up')) y.b = (y.b + y.bays - 1) % y.bays
  if (g.pressed('down')) y.b = (y.b + 1) % y.bays
  if (k.startsWith('bay')) y.b = +k.slice(3)
  if (k.startsWith('row')) y.row = +k.slice(3)
  if (g.pressed('act') || k.startsWith('row')) {
    const msg = yard.check(y, y.b, y.row)
    const wagon = y.lane.find((v: any) => v.kind === 'wagon')
    if (msg) g.say(msg)
    else if (wagon && y.row === -1 && y.crane.carry && wagon.box !== y.crane.carry)
      g.say('Load the first wagon first')
    else {
      y.delay = yard.move(y, y.b, y.row)
      g.dirty = true
      g.checkpoint()
    }
  }
  if (!y.delay) yard.advance(y, dt)
  if (y.over) {
    g.tally.moves = y.stats.moves
    g.tally.result = yard.result(y)
    g.tally.rehandles = y.stats.rehandles
    g.next()
  }
}
function navigate(g: Shift, r: Region, dt: number, engine: boolean) {
  const p = g.p,
    i = g.i,
    x = i.axis('moveX'),
    z = i.axis('moveZ')
  const rate = -tideRate(g.r.min, g.r.phase)
  const v = engine ? SAMPAN.engineMps : SAMPAN.mps,
    a = (Math.SQRT1_2 * v * g.slow) / Math.max(1, Math.hypot(x, z))
  const dx = (x + z) * a + rate * 0.35,
    dz = (z - x) * a + rate
  const nx = p.x + dx * dt,
    nz = p.z + dz * dt
  if (r.edge(nx, p.z, g.level) > 2 || r.edge(nx, p.z, g.level) > r.edge(p.x, p.z, g.level)) p.x = nx
  if (r.edge(p.x, nz, g.level) > 2 || r.edge(p.x, nz, g.level) > r.edge(p.x, p.z, g.level)) p.z = nz
  p.speed = Math.hypot(dx, dz)
  if (x || z) p.angle = Math.atan2(x + z, z - x)
}
export function freeRide(g: Shift, r: Region, dt: number) {
  const { p } = g
  if (g.pressed('boat')) {
    if (p.mode === 'sampan') {
      const n = g.w.places.filter((a) => a.ghat).sort((a, b) => distance(p, a) - distance(p, b))[0]
      warp(p, ...n.road)
      return true
    }
    const n = g.sites.filter((a) => a.crossing).sort((a, b) => distance(p, a) - distance(p, b))[0]
    warp(p, ...((n.crossing as any).p[0] as XY), 'sampan')
    return true
  }
  if (p.mode !== 'sampan') return false
  if (g.pressed('second')) p.cargo = !p.cargo
  navigate(g, r, dt, p.cargo)
  return true
}
export function work(g: Shift, r: Region, dt: number, s: Stage) {
  const { p, w } = g,
    d = g.r.sim
  if (s.kind === 'board') {
    if (g.pressed('act')) g.next()
    return
  }
  if (s.kind === 'stack') {
    stack(g, dt * g.slow)
    return
  }
  if (s.kind === 'cross') {
    if (g.pressed('second')) d.engine = !d.engine
    navigate(g, r, dt, d.engine)
    d.elapsed += dt
    const left = K.wakeEveryS - (d.elapsed % K.wakeEveryS)
    if (left < K.wakeWarnS) g.say('Lighter wake in ' + Math.ceil(left) + ' s · Face along the river', 1)
    if (left > K.wakeEveryS - dt && Math.abs(Math.sin(p.angle)) > 0.8) {
      d.water++
      if (d.water >= 3) {
        warp(p, ...w.places[s.site].road)
        g.finish(false)
        return
      }
    }
    const [x, z] = d.route[d.at]
    g.aim = { x, z }
    g.target = `Crossing ${d.trip + 1} / ${s.p.trips}`
    g.hint = `${d.engine ? 'Engine' : 'Oars'} · ${d.water}/3 wakes`
    if (distance(p, g.aim) < K.berthM) {
      d.at++
      if (d.at >= d.route.length) {
        d.trip++
        g.tally.people += s.p.pax
        if (d.trip >= s.p.trips) {
          warp(p, ...w.places[s.site].road)
          g.next()
          return
        }
        d.at = 1
        d.route.reverse()
        g.checkpoint()
      }
    }
    return
  }
  const wet = seasonOf(g.r) === 'monsoon' && g.level > 0.72 && !r.isPort(p.x, p.z) && r.height(p.x, p.z) < 3
  drive(g.h, w, r, p, g.level, dt, wet ? K.floodMps / 8 : g.slow)
  if (wet) g.hint = 'Water on the road · Slow'
  else g.hint = 'W forward · S reverse'
  if (s.kind === 'gate') {
    const gate = w.port.gates.find((a: any) => a.term === g.r.job!.p.term)!
    g.aim = { x: gate.p[0], z: gate.p[1] }
    g.target = 'Stop for gate check'
    if (distance(p, g.aim) < K.boardM && Math.abs(p.speed) < 1) {
      g.r.stageProgress += dt
      g.hint = 'Checking pass…'
      if (g.r.stageProgress > K.gateS) g.next()
    }
  }
  if (s.kind === 'drive') {
    const path = d.route as XY[]
    let best = Infinity
    for (let a = d.at; a < path.length; a++) {
      const m = Math.hypot(path[a][0] - p.x, path[a][1] - p.z)
      if (m < best) {
        best = m
        d.at = a
      }
    }
    const next = path[d.at + 1]
    g.aim = next ? { x: next[0], z: next[1] } : s
    g.target = 'Depot road'
    if (distance(p, s) < s.radiusM) g.next()
  }
  if (s.kind === 'reverse') {
    g.aim = d
    g.target = 'Reverse into slot ' + s.p.slot
    const gap = distance(p, d)
    g.hint = `${metres(w, p, d)} m · ${gap < K.reverseM ? 'Brake now' : 'Reverse slowly'}`
    if (gap < K.reverseM && Math.cos(p.trailer - d.a) > 0.99 && Math.abs(p.speed) < 1) {
      g.tally.moves++
      g.next()
    }
    if (g.pressed('reset')) prepare(g, s)
  }
}
