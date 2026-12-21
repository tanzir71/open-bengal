import { clockOf, seasonOf } from '../jobs/run'
import { CLOCK } from '../tuning'
import { U, MOOD } from './look.js'
import type { Shift } from '../jobs/shift'
import type { View } from './view'
import * as T from 'three'

export function weather(v: View, g: Shift) {
  const r = g.r,
    season = seasonOf(r),
    hour = clockOf(r).hour,
    t = r.min,
    night = hour < 6 || hour >= 18
  const rain =
    v.storm || r.job?.twists.includes('rain') || (season === 'monsoon' && Math.floor(t / 73) % 3 !== 2)
  const fog = r.job?.twists.includes('fog') || (season === 'winter' && hour < 10)
  const mood = v.storm
    ? 'storm'
    : night
      ? 'night'
      : fog
        ? 'fogm'
        : hour === 6
          ? 'dawn'
          : hour === 17
            ? 'dusk'
            : 'day'
  if (v.mood !== MOOD[mood]) v.setMood(mood)
  v.rain.visible = rain
  if (rain && !v.storm) v.rain.position.set(g.p.x - (t % 1) * 4, 7 - (t % 1) * 18, g.p.z)
  v.haze = v.storm ? 0.38 : fog ? 0.36 : rain ? 0.7 : season === 'spring' && hour > 11 && hour < 16 ? 0.81 : 1
  const x = g.p.x,
    z = g.p.z
  if (night) {
    U.uSL.value.set(x + Math.sin(t * 0.23) * 20, z + Math.cos(t * 0.23) * 20, 0, 1)
    let tx = x,
      tz = z,
      best = Infinity
    for (const [a, b] of (g.w.port as any).lights) {
      const d = (x - a) ** 2 + (z - b) ** 2
      if (d < best) {
        best = d
        tx = a
        tz = b
      }
    }
    v.flood.position.set(tx, 28, tz)
    v.flood.intensity = best < 6400 ? 2400 : 0
  } else {
    v.flood.intensity = 0
    U.uSL.value.w = 0
  }
  const cycle = t / CLOCK.tideMin + r.phase * 7.3,
    progress = (cycle - Math.round(cycle)) * CLOCK.tideMin
  for (const hull of v.sea.children) {
    if (!hull.name.startsWith('ship-')) continue
    const berth = hull.userData.berth
    if (!berth) continue
    if (g.r.job?.p.berth === berth.id) {
      hull.visible = true
      if (g.s?.kind !== 'sail') hull.position.set(0, 0, 0)
      continue
    }
    const offset = berth.a[0] | 0,
      leave = (offset + Math.round(cycle)) % 2 === 0
    const q = Math.max(0, (leave ? progress : -progress) + (offset % 20) - 10)
    const away = q * 0.98,
      along = (leave ? 1 : -1) * q * q * 0.04
    hull.visible = q < 94
    hull.position.set(
      away * berth.out[0] + along * berth.dir[0],
      0,
      away * berth.out[1] + along * berth.dir[1],
    )
  }
}
