import { type World, type Point } from '../rules/world'
import { type Sky } from '../rules/sky'
import { type Camp, night, survey } from '../rules/camp'
import { BOAT, CAMP, DAY, WALK } from '../rules/tuning'
import { act } from '../rules/run'
import { clamp } from './boat'
import type { State } from './voyage'
export function land(world: World, b: Point): Camp | null {
  for (let d = 2; d < 52; d += 2)
    for (let j = 0; j < 36; j++) {
      const ry = (j * Math.PI) / 18,
        x = b.x + Math.sin(ry) * d,
        z = b.z + Math.cos(ry) * d
      if (world.edge(x, z) < -5)
        return {
          x,
          z,
          ry,
          at: world.places(x, z, 450)[0]?.id || '',
          walk: 0,
          fire: false,
          tarp: false,
          cooked: false,
          moored: 'anchor',
          pitched: false,
          found: false,
          fixed: false,
          morning: [],
        }
    }
  return null
}
export function walk(w: World, c: Camp, dt: number, axis: number, turn: number) {
  if (c.pitched) return
  c.ry -= turn * WALK.turn * dt
  const l = axis * dt * WALK.speed,
    x = c.x + l * Math.sin(c.ry),
    z = c.z + l * Math.cos(c.ry)
  if (w.edge(x, z) < -2) {
    c.x = x
    c.z = z
    c.walk += l
  }
}
export function prepare(r: State, s: ReturnType<typeof survey>, what: string) {
  const c = r.camp!
  switch (what) {
    case 'pitch':
      c.pitched = true
      break
    case 'tarp':
      c.tarp = true
      break
    case 'wood':
      if (!c.found) r.wood += s.wood === 'driftwood only' ? 4 : 8
      c.found = true
      break
    case 'fire':
      if (r.wood < CAMP.woodKg) return
      r.wood -= CAMP.woodKg
      c.fire = true
      break
    case 'cook':
      if (r.meals > 0) r.meals--
      else {
        const f = r.hold.find((q) => q.kg >= 1)
        if (!f) return
        f.kg -= 1
        r.hold = r.hold.filter((q) => q.kg > 0.01)
      }
      c.cooked = true
      act.eat(r)
      break
    case 'mend':
      r.rig.bonus += WALK.mend
      r.rig.mesh = false
      break
    case 'planks':
      if (c.fixed || r.wood < 4) return
      r.wood -= 4
      c.fixed = true
      r.boat.hull = clamp(r.boat.hull + WALK.repair)
      break
    case 'tie':
      c.moored = c.moored === 'anchor' ? 'rope' : c.moored === 'rope' ? 'both' : 'anchor'
      break
  }
  act.pass(r, 1)
}
export function sleep(w: World, s: Sky, r: State) {
  const c = r.camp!,
    from = r.t,
    to = (Math.floor((from - CAMP.wakeH * 60) / DAY) + 1) * DAY + CAMP.wakeH * 60
  const result = night(w, s, r.seed, c, { ...c, from, to, kit: r.gear.camp })
  act.pass(r, to - from, { resting: true })
  r.stats.nights++
  r.strength = clamp(r.strength + result.rest)
  r.boat.hull = Math.max(0.05, r.boat.hull - result.hull)
  for (const item of r.hold) item.kg = +(item.kg * (1 - result.fishLost)).toFixed(1)
  c.morning = [
    'Rest +' + Math.round(result.rest * 100) + '% · ' + (result.boat ? 'Mooring held' : 'Boat drifted'),
  ]
  for (const event of result.log) {
    if (event.diesel) r.boat.diesel = Math.min(BOAT.tankL, r.boat.diesel + event.diesel)
    if (event.tk) r.money += event.tk
    if (event.shoal) r.rig.guide = to + 120
    c.morning.push(event.t + ' · ' + event.d)
  }
  if (!result.boat) {
    const b = r.boat
    for (let j = 0; j < 36; j++) {
      const a = (j * Math.PI) / 18,
        x = b.x + Math.sin(a) * result.drift,
        z = b.z + Math.cos(a) * result.drift
      if (w.edge(x, z, s.tide(to)) > 6) {
        b.x = x
        b.z = z
        break
      }
    }
  }
  c.fire = false
  c.cooked = false
}
