import type { Scene } from './scene'
import type { Effects } from './hazards'
import type { Run } from '../sim/run'
import { clamp, distance, hash } from '../world/world'
import { FLY, FUEL } from '../tuning'
export function traffic(v: Scene, r: Run, fx: Effects) {
  const { f, D, gear: g } = r,
    w = v.world,
    b = v.batches,
    t = D.t
  if (r.wait && !r.transfer) {
    const u = 1 - r.wait / FUEL.fieldS
    const x = f.x - 14 - (1 - u) * 40,
      z = f.z + 8
    b.put('pickup_fuel', x, w.ground(x, z), z, 1.57)
    for (let i = 0; i < 5; i++) {
      const v = z + 2 + i * 1.5
      b.put(i % 2 ? 'majhi_woman' : 'majhi', x - 4, w.ground(x - 4, v), v, 1.57, 1.35)
    }
  }
  if (D.heli.drums) {
    const x = f.x + Math.sin(f.yaw) * g.angle * 6,
      z = f.z + Math.cos(f.yaw) * g.angle * 6,
      y = Math.max(w.ground(x, z), f.y - 10)
    b.put('sling_drums', x, y, z, f.yaw, 1.5, 1.5, g.angle)
    fx.line(fx.wire, x, y + 3, z, f.x, f.y + 1, f.z)
  }
  if (g.chute) b.put('crate_chute', g.x, w.ground(g.x, g.z) + (g.chute * 14) / FLY.dropS, g.z)
  for (const q of D.tasks) {
    if (!q.at || q.aboard || distance(f, q.at) > 285) continue
    const { x, z } = q.at,
      y = Math.max(0, w.ground(x, z)),
      roof = q.kind === 'rooftops' || q.kind === 'flood_night'
    if (roof) b.put('flooded_house', x, y, z)
    if (q.kind === 'crew_down') {
      b.put('downed_doel', x - 9, y, z + 3)
      for (let i = 0; i < 12; i++)
        fx.point(fx.balls, x + i * 0.4, y + ((i + t * 4) % 12) * 1.6, z, 1 + i * 0.06)
    }
    for (let i = 0; i < Math.min(8, (q.people || 0) - (q.home || 0)); i++) {
      const u = x + ((i % 4) - 1.5) * 1.35,
        v = z + Math.floor(i / 4) * 2
      b.put(
        q.kind === 'crew_down' ? 'pilot' : i % 2 ? 'majhi' : 'majhi_woman',
        u,
        roof ? y + 3 : w.ground(u, v),
        v,
        Math.atan2(f.x - u, f.z - v),
        1.35,
        1.35,
        0,
        0.15 * Math.sin(i + t * 4),
      )
    }
    if (g.lifting) fx.line(fx.wire, f.x, f.y + 2, f.z, x, y, z)
  }
  for (const p of D.posts)
    if (p.leaving > 0) {
      const s = w.front.sites.find((s) => s.id === p.id)!
      if (distance(f, s) < 190)
        for (let i = 0; i < p.teams.length * 5; i++) {
          const x = s.x - 25 + (i % 5) * 2,
            z = s.z + Math.floor(i / 5) * 2
          b.put('soldier', x, w.ground(x, z), z, 0.8, 1.35)
        }
    }
  for (let i = (f.x - 200) >> 6; i <= (f.x + 200) >> 6; i++)
    for (let j = (f.z - 200) >> 6; j <= (f.z + 200) >> 6; j++) {
      const x = i * 64 + 32,
        z = j * 64 + 32,
        s = w.shore(x, z)
      if (s > 13 && hash(i, j) < 0.45 && !w.near(x, z, 450)) {
        const u = x + Math.sin(t * 0.4 + i) * 7
        b.put('dingi', u, 0, z, Math.cos(t * 0.4 + i) > 0 ? 1.57 : -1.57)
      } else if (s < -5 && w.cell(x, z, 2) === 1 && hash(i, j) < 0.4 && !w.near(x, z, 450)) {
        const angle = Math.atan2(f.x - x, f.z - z)
        b.put(
          'majhi',
          x,
          w.ground(x, z),
          z,
          angle,
          1.35,
          1.35,
          0,
          clamp(1 - f.up / 32) * Math.sin(t * 5) * 0.18,
        )
      }
    }
  fx.balls.visible = fx.balls.count > 0
  fx.wire.visible = fx.wire.count > 0
}
