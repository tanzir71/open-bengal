import { Run } from '../jobs/run'
import { World, hash } from '../world/world'
import { Boat } from './boat'
import { Sea } from './sea'
import { hour, night } from './needs'
import { FLEET, SEASONS } from '../tuning'
export function weather(r: Run, b: Boat, w: World, sea: Sea) {
  const mods = r.job?.mods
  w.lowWater = !!mods?.includes('low_water')
  w.current = mods?.includes('strong_current') ? 1.5 : r.season === 'monsoon' ? 1.25 : 1
  const t = r.clockS,
    period = Math.floor(t / FLEET.cycleS),
    phase = t % FLEET.cycleS
  const risk =
    mods?.includes('squall') ||
    (hour(r) >= 12 && hour(r) < 19 && hash(period, r.seed.length) < SEASONS[r.season].rain)
  if (risk && phase < FLEET.squallS + FLEET.warningS) {
    if (phase < FLEET.warningS) sea.notice = 'Squall in ' + Math.ceil(FLEET.warningS - phase) + ' s'
    else {
      sea.rain = true
      sea.wind = FLEET.windMps * Math.sin(t * 0.8)
      sea.notice = 'Squall · Hold steady'
    }
  }
  const swirl = Math.hypot(b.x - 31120, b.z - 37456)
  if (swirl < 80) sea.wind += Math.cos(t) * 1.1
  return mods?.includes('rough_engine') && t % 9 < 1.5 ? 0.47 : 1
}
export function lighting(run: Run, sea: Sea) {
  if (sea.rain) return 'storm'
  if (run.job?.mods.includes('fog') || (run.season === 'dry' && night(run))) return 'fogm'
  if (night(run) || (run.job?.mods.includes('dark_soon') && run.jobClockS > run.job.expectedS * 0.5))
    return 'night'
  return hour(run) < 7 || hour(run) > 17 ? 'dawn' : 'day'
}
