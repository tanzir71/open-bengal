import { conditions, wildlife, flock } from './weather'
import { equipment, rescue } from './rescue'
import { perimeter, hazards } from './hazards'
import { newTour } from '../dispatch/tour'
import {
  startDay,
  tick,
  act,
  lowFuel,
  leg,
  spec,
  calls,
  liftFree,
  kgAboard,
  slowNow,
  seatsUsed,
  siteOf,
  postOf,
} from '../dispatch/front'
import { type Tour, type Day, type Event } from '../dispatch/types'
import { RESCUE, FLY, BURN, FUEL, MAP, STEP_S as dt } from '../tuning'
import { World, distance, type Front } from '../world/world'
import { aircraft, fly, landable } from './flight'
import { T } from '../ui/text.en'

export function begin(front: Front, tour: Tour) {
  const D = startDay(front, tour)
  return {
    birds: [] as ReturnType<typeof flock>,
    weak: 0,
    lamp: true,
    gear: equipment(),
    haz: perimeter(front),
    T: tour,
    D,
    f: aircraft(D.heli, tour.heli),
    guide: false,
    target: front.sites[0].id,
    metres: 0,
    busy: 0,
    wait: 0,
    transfer: '',
    notice: 'Board a team. Tap a call to fly there.',
    until: 10,
    low: false,
    log: [] as string[],
    phase: 'morning',
    walk: 0,
    expanded: false,
    origin: front.key,
  }
}
export type Run = ReturnType<typeof begin>
export const fresh = (front: Front, seed: string, season: import('../tuning').Season = 'autumn') =>
  begin(front, newTour({ front: front.key, seed, season }))
export const pumps = (w: World, t: Tour, d: Day) =>
  w.front.sites
    .filter((s) => d.fuel[s.id] >= 1 && leg(w.front, t, d, d.heli, s).litres <= d.heli.fuelL)
    .sort((a, b) => distance(d.heli, a) - distance(d.heli, b))
export function say(r: Run, msg: string) {
  r.until = r.D.t + 5
  r.notice = msg
  r.log.unshift(msg)
  r.log.length = Math.min(r.log.length, 12)
}
function radio(w: World, r: Run, e: Event) {
  const fn = T.radio[e.kind as keyof typeof T.radio]
  const s = e.post ? siteOf(w.front, r.D, e.post)?.en : ''
  if (fn) say(r, fn(e, s) + (e.pts ? ' +' + e.pts : ''))
  if (e.kind === 'contact' && !r.guide && e.post) r.target = e.post
}
export function service(w: World, r: Run, op: string) {
  const { D, T: t, f } = r,
    h = D.heli
  if (!f.landed || r.busy || r.wait) return
  const fast = t.kit.includes('fast_crew') ? 0.65 : 1
  if (op === 'dump') {
    act.dump(D, Math.min(100, Math.max(0, h.fuelL - 10)))
    return
  }
  if (op === 'off') {
    if (h.teams && D.camps[h.at]) {
      h.teams--
      D.camps[h.at].ready++
    }
    return
  }
  if (op === 'pickup') {
    const n = act.pickup(w.front, t, D) + act.pickup(w.front, t, D, 'tired')
    if (n) {
      r.busy = FLY.woundedS * fast
      say(r, 'Nothing flies empty. Take them to camp.')
    } else return
  } else if (op === 'board') {
    const n = act.board(w.front, t, D)
    if (!n) {
      say(r, 'No team ready or too heavy.')
      return
    }
    r.busy = FLY.boardS * fast
  } else if (op === 'fuel' || op === 'add') {
    const n = act.refuel(w.front, t, D, op === 'add' ? 100 : spec(t).tankL)
    if (!n) {
      say(r, 'Tank full, lift limit reached or pump dry.')
      return
    }
    r.busy = n / FLY.refuelLps
  } else if (op === 'unload') r.busy = fast * FLY.unboardS * Math.max(1, h.teams)
  else return
  r.transfer = op
  r.wait = r.busy
}
export function step(
  w: World,
  r: Run,
  input: { x: number; y: number; manual: boolean; fire?: boolean; aim?: import('../world/world').Point },
) {
  const { D, T: t, f } = r,
    h = D.heli,
    front = w.front,
    H = spec(t)
  if (r.phase === 'transfer') {
    if (input.manual) r.guide = false
    if (fly(w, f, dt, input.x, input.y)) r.guide = false
    h.x = f.x
    h.z = f.z
    if (f.landed && distance(f, front.sites[0]) < MAP.ringM) r.phase = 'morning'
    return false
  }
  for (const task of D.tasks)
    if (task.at && task.stages[task.stage]?.verb === 'hold' && distance(task.at, f) > 65)
      task.holdS = Math.max(-dt, task.holdS - dt)
  for (const e of tick(front, t, D, dt)) radio(w, r, e)
  if (D.over) return true
  rescue(w, r)
  hazards(w, r, !!input.fire, input.aim)
  if (r.haz.hit) {
    say(r, r.haz.hit)
    r.haz.hit = ''
  }
  if (D.over || f !== r.f) return true
  if (r.busy > 0) {
    r.busy = Math.max(0, r.busy - dt)
    r.walk = (r.transfer === 'unload' ? -1 : r.transfer === 'board' ? 1 : 0) * (1 - r.busy / r.wait)
    if (!r.busy) {
      r.wait = r.walk = 0
      if (r.transfer === 'unload') {
        const result = act.unload(front, t, D)
        say(r, (result.ev.length ? 'Promise kept' : 'Unloaded') + ' +' + result.pts)
      }
      const pickup = r.transfer === 'unload' && postOf(D, h.at)
      r.transfer = ''
      if (pickup) service(w, r, 'pickup')
    }
    return false
  }
  if (r.wait > 0) {
    r.wait = Math.max(0, r.wait - dt)
    if (!r.wait) {
      h.fuelL = FUEL.fieldL
      say(r, 'Fuel arrived. Ready to fly.')
    }
    return false
  }
  if (input.manual) r.guide = false
  if (f.landed && liftFree(front, t, D) < -0.001 && (input.x || input.y)) {
    say(r, T.radio.too_heavy())
    r.guide = false
    return false
  }
  const landed = f.landed
  const load = kgAboard(h) / H.liftKg
  wildlife(w, r)
  const wx = conditions(r)
  const gust = wx.wind * (f.low ? 0.25 : 1) * Math.SQRT1_2
  const hover = D.tasks.some(
    (q) =>
      q.at &&
      !q.aboard &&
      ['lift', 'find'].includes(q.stages[q.stage]?.verb) &&
      distance(q.at, f) < RESCUE.reachM,
  )
  if (
    fly(
      w,
      f,
      dt,
      input.x,
      input.y,
      load,
      slowNow(D) * (r.weak ? 0.7 : 1),
      gust,
      h.drums > 0,
      wx.cloud,
      wx.dark && !t.kit.includes('lamp') ? 3 : 0,
      hover,
    )
  ) {
    say(r, 'Border ahead. Turning back.')
    r.guide = false
  }
  h.x = f.x
  h.z = f.z
  if (!f.landed) {
    r.expanded = false
    h.at = ''
    r.metres += f.speed * dt
    const rate =
      H.burnLps *
      (BURN.empty + (BURN.full - BURN.empty) * load) *
      (f.speed < FLY.stationMps ? BURN.hover : f.low ? 1 : BURN.high)
    if (!act.burn(D, rate * dt)) {
      r.wait = FUEL.fieldS
      r.guide = false
      const spot = nearestField(w, f)
      Object.assign(f, aircraft(spot, f.key))
      f.y = Math.max(0, w.ground(f.x, f.z))
      h.x = f.x
      h.z = f.z
      say(r, 'Out of fuel. A van is on its way.')
    }
  } else if (!landed) {
    r.guide = false
    const job = D.tasks.find((t) => t.at && distance(t.at, f) < 18)
    const s = job ? siteOf(front, D, job.id) : w.near(f.x, f.z, MAP.ringM)
    if (s) {
      act.landed(front, t, D, s.id, r.metres)
      r.metres = 0
      if (D.camps[s.id]) act.repair(D)
      if ((D.camps[s.id] || postOf(D, s.id)) && (seatsUsed(h) || h.drums)) service(w, r, 'unload')
      else if (postOf(D, s.id)) service(w, r, 'pickup')
      if (D.camps[s.id]) t.parkAt = s.id
      if (!job)
        r.target = D.camps[s.id]
          ? calls(front, t, D)[0]?.site || D.plan.posts[0]
          : Object.keys(D.camps).sort(
              (a, b) => distance(f, siteOf(front, D, a)) - distance(f, siteOf(front, D, b)),
            )[0]
    }
  }
  if (!r.low && lowFuel(t, D)) {
    say(r, T.radio.low_fuel())
    if (!r.guide) r.target = pumps(w, t, D)[0]?.id || 'base'
  }
  r.low = lowFuel(t, D)
  return landed !== f.landed
}
function nearestField(w: World, f: Run['f']) {
  for (let radius = 0; radius < 1500; radius += 24)
    for (let i = 0; i < 24; i++) {
      const x = f.x + radius * Math.cos((i * Math.PI) / 12),
        z = f.z + radius * Math.sin((i * Math.PI) / 12)
      if (w.inside(x, z) && landable(w, x, z, f.key)) return { x, z }
    }
  return w.front.sites[0]
}
export function promise(w: World, r: Run, index: number) {
  const q = calls(w.front, r.T, r.D)[index]
  if (!q || q.kind !== 'reinforce') return
  if (act.promise(w.front, r.T, r.D, q.site)) {
    r.target = q.site
    say(r, q.en + ' · On my way')
  } else say(r, 'Finish your promise first.')
}
