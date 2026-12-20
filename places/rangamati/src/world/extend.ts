import { places, gates, MAP, shore } from './index'
import { outside } from './far'
import type { Game } from '../game'
import { placeSite } from '../render/sites'
import { season } from '../jobs/calendar'
export function restorePlaces(g: Game) {
  places.splice(46)
  for (const id of g.run.found ?? []) places.push(g.atlas.site(id))
}
export function extend(g: Game) {
  const { b, run: r } = g
  const depth = outside(b.x, b.z)
  if (!depth) return
  const found = (r.found ??= [])
  for (const gate of gates) {
    const travel = gate.side === 'n' ? -b.z : gate.side === 's' ? b.z - MAP.h : b.x - MAP.w
    if (travel < 200) continue
    const i = Math.max(0, Math.round((travel - 760) / 820))
    const id = gate.key + ':' + i
    if (found.includes(id)) continue
    const p = g.atlas.site(id)
    if (Math.hypot(b.x - p.moor![0], b.z - p.moor![1]) > 440) continue
    places.push(p)
    found.push(id)
    placeSite(p, g.level, season(r.day).falls)
    g.notice(p.en + ' · Added to the chart')
    g.save()
  }
}
export function floatFree(g: Game) {
  const { b, level } = g
  if (g.by === 'road' || shore(b.x, b.z, level) > 1) return
  for (let d = 1; d <= 100; d += 2)
    for (let i = 0; i < 24; i++) {
      const x = b.x + d * Math.sin((i * Math.PI) / 12),
        z = b.z + d * Math.cos((i * Math.PI) / 12)
      if (shore(x, z, level) > 2) {
        b.x = x
        b.z = z
        Object.assign(g.prev, b)
        return
      }
    }
}
