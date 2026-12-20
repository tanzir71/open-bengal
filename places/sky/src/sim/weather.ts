import { DAY, WEATHER as W, DANGER, STEP_S } from '../tuning'
import type { Run } from './run'
import { type World, hash } from '../world/world'
import { knock } from './hazards'
export function conditions(r: Run) {
  const { plan: p, t } = r.D,
    q = p.squall,
    tw = p.twists
  const storm = !!q && t > q.t && t < q.t + q.lengthS
  const rain = storm || tw.includes('rain') || r.D.tasks.some((j) => j.kind === 'flood_night')
  const fog = t < DAY.lengthS * W.fogUntil && tw.includes('fog_dawn')
  const dark = t >= p.darkAtS
  const wind = storm ? DANGER.gustMps * (0.6 + 0.4 * Math.sin((6.28 * t) / W.gustPeriodS)) : 0
  const cloud = tw.includes('low_cloud') && r.f.y - r.f.up > W.cloudAboveM
  const warn =
    q && t > q.t - W.squallWarnS && t < q.t
      ? 'Squall in ' + Math.ceil(q.t - t) + ' s'
      : cloud
        ? 'Low cloud'
        : storm
          ? 'Squall'
          : fog
            ? 'Fog'
            : rain
              ? 'Rain'
              : dark
                ? 'Night'
                : ''
  return { storm, fog, dark, cloud, rain, warn, wind }
}
export function wildlife(w: World, r: Run) {
  const { D, f } = r,
    tw = D.plan.twists
  r.weak = Math.max(0, r.weak - STEP_S)
  for (const p of r.birds) {
    const a = hash(p.x, p.z) * 6.28 + D.t * 0.24
    p.u = p.x + Math.sin(a) * 32
    p.v = p.z + Math.cos(a) * 32
    p.on = p.kite
      ? tw.includes('kites') && D.t > W.kiteFrom * DAY.lengthS
      : tw.includes('birds') && D.t < DAY.lengthS * 0.45
    if (!p.on || f.landed || Math.hypot(p.u - f.x, p.v - f.z) > 6 || p.kite !== f.low) continue
    if (p.kite) r.weak = DANGER.kiteS
    else knock(w, r, DANGER.birdHull, 'Geese')
  }
}
export function flock(w: World) {
  const out = []
  for (const s of w.front.sites)
    for (let i = 0; i < 10; i++) {
      const p = { x: s.x + Math.cos(i * 2.4) * 240, z: s.z + Math.sin(i * 2.4) * 240 }
      const b = w.cell(p.x, p.z, 2)
      out.push({ ...p, kite: b !== 5 && b !== 10 && w.shore(p.x, p.z) < 0, u: p.x, v: p.z, on: false })
    }
  return out
}
