import { act, siteOf, spec, liftFree } from '../dispatch/front'
import { type World, distance } from '../world/world'
import { type Run, say } from './run'
import { FLY, STEP_S as dt, RESCUE as R, LOAD } from '../tuning'
export const equipment = () => ({
  lift: 0,
  lifting: false,
  chute: 0,
  x: 0,
  z: 0,
  angle: 0,
  speed: 0,
  last: 0,
})
export function cargo(w: World, r: Run, op: string) {
  const { D, T, f, gear } = r,
    h = D.heli,
    room = liftFree(w.front, T, D)
  if (r.wait) return
  if (op === 'discard') {
    if (h.drums) {
      h.drums--
      if (D.fuel[h.at] != null) D.fuel[h.at] += LOAD.drumL
    } else if (h.crates) h.crates--
    return
  }
  if (op === 'crate' || op === 'drums') {
    if (!f.landed || !D.camps[h.at]) return
    if (op === 'crate' && room >= LOAD.crateKg) act.crate(D)
    else if (op === 'drums' && room >= LOAD.drumKg && D.fuel[h.at] >= LOAD.drumL) act.hookDrums(T, D, 1)
    else say(r, 'Check lift and fuel before loading.')
    return
  }
  const job = D.tasks.find(
    (t) => t.kind !== 'cut_off' && !t.aboard && distance(f, siteOf(w.front, D, t.id)) <= R.reachM,
  )
  if (!job || !f.low) return
  if (job.kind === 'ammo') {
    if (!act.dropCrate(w.front, T, D, job.post)) {
      say(r, 'Bring a crate from camp.')
      return
    }
    gear.chute = FLY.dropS
    gear.x = f.x
    gear.z = f.z
    say(r, 'Crate away.')
    return
  }
  if (!job.at) return
  const stage = job.stages[job.stage]?.verb
  if (stage === 'land') {
    if (!h.teams || !f.landed) {
      say(r, 'Land with a team first.')
      return
    }
    h.at = job.id
    act.unload(w.front, T, D)
    say(r, 'Stay near the clearing for 30 seconds.')
    return
  }
  if (['lift', 'find', 'board'].includes(stage)) {
    gear.lifting = true
    say(r, 'Hold still while they board.')
  }
}
export function rescue(w: World, r: Run) {
  const { D, T, f, gear: g } = r,
    h = D.heli
  g.chute = Math.max(0, g.chute - dt)
  const accel = (f.speed - g.last) / dt
  g.last = f.speed
  g.speed += (-g.angle * 6 - g.speed * 1.4 + accel * 0.009) * dt
  g.angle += g.speed * dt
  const job = D.tasks.find((t) => t.at && !t.aboard && distance(f, t.at) < R.reachM)
  if (!job || !f.low || f.speed > 6) {
    g.lift = 0
    g.lifting = false
    return
  }
  if (job.stages[job.stage]?.verb === 'land' && f.landed && h.teams) cargo(w, r, 'act')
  if (!g.lifting) return
  g.lift += dt / (spec(T).winch ? R.winchS : R.hoverS)
  if (g.lift < 1) return
  h.at = job.id
  const n = act.collect(w.front, T, D)
  if (n) {
    r.target = job.stages[job.stage]?.to === 'base' ? 'base' : D.plan.hub
    say(r, n + ' aboard. Fly to ' + siteOf(w.front, D, r.target).en + '.')
  } else say(r, 'No room. Return with an empty cabin.')
  g.lift = 0
  g.lifting = false
}
