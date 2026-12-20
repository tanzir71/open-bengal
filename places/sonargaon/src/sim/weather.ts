import { seasonOf } from '../jobs/generator'
import { DAY } from '../tuning'
import type { Run } from '../jobs/run'
export function weather(run: Run) {
  const season = seasonOf(run, run.era),
    twists = run.job?.twists
  const night = run.dayS >= DAY.seconds || !!twists?.includes('night')
  const rain = !!twists?.includes('rain') || (season === 'wet' && run.dayS > 80 && run.dayS < 240)
  const fog = !!twists?.includes('fog') || (season === 'cool' && run.dayS < 100)
  const heat = !!twists?.includes('heat') || season === 'hot'
  const mood = night ? 'night' : rain ? 'storm' : run.dayS >= 300 ? 'dawn' : fog ? 'fogm' : 'day'
  return { season, night, rain, fog, heat, mood } as const
}
