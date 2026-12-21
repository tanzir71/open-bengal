import type { Shift } from '../jobs/shift'
import { can } from '../jobs/run'
import { openAt, gangPick } from './lash'
import * as hook from './hook'
import { warp } from './motion'
import { nextHigh } from '../jobs/clock'
import { QUAY_Y } from '../world/world.js'
import { CLOCK, HOOK } from '../tuning'
export function dispatch(g: Shift) {
  const d = g.r.sim
  if (!can(g.r).sendGang) return
  if (g.pressed('crew')) d.sent = !d.sent
  if (!d.sent) return
  for (const person of d.gang)
    if (!person.on) {
      const next = gangPick(d, person)
      if (next) openAt(d, person, next[0], next[1])
    }
}
export function craneStart(g: Shift) {
  const { r, p, s } = g,
    j = r.job!
  if (s?.kind === 'hook') {
    r.sim = hook.newHook({
      seed: j.id,
      rig: s.p.rig,
      moves: s.p.n,
      heat: j.heat,
      signaller: can(r).guide,
      windKph: j.twists.includes('wind') ? 42 : 12,
    })
    warp(p, s.x, s.z, 'hook')
  } else if (s?.kind === 'sail') {
    warp(p, s.x, s.z, 'hook')
    const due = j.highWater!.min
    r.sim = {
      due: r.min > due + 1 ? nextHigh(r.min + 5, r.phase).min : due,
      underway: false,
      readyAtS: r.jobClockS,
    }
  }
}
// The crane works in quay coordinates. The hull, deck sockets and a derrick move with the water.
export function floatDeck(d: any, socketM: number, level: number) {
  const base = socketM + HOOK.deckPadM + (level - 0.5) * 2 * CLOCK.springAmpM - QUAY_Y
  const previous = d.deckM ?? hook.deckY(d.rig)
  if (d.rig === 'derrick') d.H += base - previous
  for (const cell of d.cells) cell.top = base + cell.n * HOOK.boxM
  d.deckM = base
}
export function lift(g: Shift, dt: number) {
  const socket = g.deckHeight.get(g.berth.id)
  if (socket !== undefined) floatDeck(g.r.sim, socket, g.level)
  const { r, i } = g,
    d = r.sim,
    t = hook.target(d)
  if (!t) {
    g.next()
    return
  }
  const before = d.stats.knocks,
    held = d.carry
  if (g.pressed('second')) d.precise = !d.precise
  const rate = d.precise || i.held('fast') ? 0.23 : 1
  const trolley = i.axis('trolley') * rate,
    hoist = -i.axis('hoist') * rate
  hook.step(d, dt * g.slow, { trolley, hoist, act: g.pressed('act') || i.held('act') })
  if (d.stats.knocks > before) g.say('Knock · Ease the hoist')
  if (held !== d.carry) g.checkpoint()
  if (d.over) {
    g.tally.moves += d.stats.moves
    g.tally.result = hook.result(d)
    g.next()
  }
}
export function sail(g: Shift, dt: number) {
  const { r } = g,
    d = r.sim
  if (!d.underway && r.min < d.due && g.pressed('act')) {
    const skip = d.due - r.min
    const paid = act.time(r, skip, false)
    g.h.events.emit('host:resume', { skip })
    if (paid && 'short' in paid) {
      g.punch()
      if (r.over) return
    }
  }
  if (r.min >= d.due) d.underway = true
  if (d.underway) {
    r.stageProgress += dt
    if (r.stageProgress > HOOK.departS) {
      // Waiting for the pilot and watching departure are not delays by the gang.
      r.jobClockS = d.readyAtS ?? r.jobClockS
      g.next()
    }
  }
}
import { act } from '../jobs/run'
