// What happens on the way. Pure: a stretch of road or water, the day and the part of the day decide. Drive it again in the same hour and the same thing is there.
// Every one of these must be visible for at least 3 seconds before it matters, and every one can be waited out or gone around.
import { makeRng } from './rng.js'
import { season, yearDay } from './calendar.js'
/** by, seasons, areas, hours [from, to): where it can be. w: how often. */
export const MEET: Record<
  string,
  {
    w: number
    by: string
    areas?: string[]
    hours?: number[]
    seasons?: string[]
    open?: boolean
    ends: string
  }
> = {
  elephants: {
    w: 5,
    by: 'road',
    areas: ['link road', 'kaptai'],
    hours: [17, 31],
    ends: 'They cross in one to three minutes, or turn back. Never horn, never lamps on high',
  },
  mudslip: {
    w: 4,
    by: 'road',
    seasons: ['monsoon'],
    ends: 'One lane stays open. Wait for the bus to clear it',
  },
  goats: { w: 3, by: 'road', hours: [7, 18], ends: 'Slow down and they walk off' },
  busStop: { w: 4, by: 'road', hours: [6, 20], ends: 'A bus stopped round a bend. Its lamps show first' },
  waver: {
    w: 5,
    by: 'road',
    hours: [6, 21],
    ends: 'Someone at the roadside with a hand up: a short extra fare if there is a seat',
  },
  broken: {
    w: 2,
    by: 'road',
    hours: [6, 22],
    ends: 'A CNG with no octane. Give a litre, get a favour another day',
  },
  hyacinth: { w: 4, by: 'water', ends: 'Go round, or push through slowly and lose half your speed' },
  nets: {
    w: 4,
    by: 'water',
    hours: [16, 31],
    open: true,
    ends: 'A line of floats with a lamp at each end. Steer round',
  },
  raft: { w: 3, by: 'water', hours: [6, 18], ends: 'A bamboo raft under tow, 40 m long, 1 m a second' },
  stumps: {
    w: 5,
    by: 'water',
    seasons: ['dry'],
    ends: 'Drowned trees near the shore. Keep to the old river',
  },
  launchWash: {
    w: 3,
    by: 'water',
    seasons: ['monsoon', 'autumn', 'winter'],
    hours: [6, 19],
    ends: 'Meet the wash bow on',
  },
  adrift: {
    w: 2,
    by: 'water',
    hours: [6, 22],
    ends: 'A boat out of diesel. Tow it to the next ghat for Tk 200 to 400',
  },
  drum: { w: 2, by: 'water', ends: 'A lost can floating. 2 to 4 litres' },
  kingfisher: {
    w: 3,
    by: 'water',
    hours: [6, 17],
    ends: 'Guests cheer up if you drift past with the engine off',
  },
}
/** One stretch is 600 m square. Returns null about two times in three. */
export function meet(
  seed: string,
  day: number,
  hour: number,
  x: number,
  z: number,
  by: string,
  area: string,
  quiet: string[] = [],
) {
  const r = makeRng(
    `${seed}:meet:${day}:${Math.floor(hour / 3)}:${Math.floor(x / 600)}:${Math.floor(z / 600)}:${by}`,
  )
  if (!r.chance(0.36)) return null
  const S = season(day),
    d = yearDay(day),
    h = hour < 8 ? hour + 24 : hour
  const k = r.weighted(Object.keys(MEET), (n) => {
    const M = MEET[n]
    if (
      quiet.includes(n) ||
      M.by !== by ||
      (M.seasons && !M.seasons.includes(S.key)) ||
      (M.areas && !M.areas.includes(area)) ||
      (M.open && S.ban)
    )
      return 0
    if (M.hours && !((hour >= M.hours[0] && hour < M.hours[1]) || (h >= M.hours[0] && h < M.hours[1])))
      return 0
    return M.w * (n === 'elephants' && (d >= 22 || (d >= 7 && d <= 11)) ? 1.8 : 1)
  })
  return k
    ? {
        kind: k,
        x: Math.floor(x / 600) * 600 + r.range(120, 480),
        z: Math.floor(z / 600) * 600 + r.range(120, 480),
        n: r.int(2, 6),
        side: r.chance(0.5) ? 1 : -1,
      }
    : null
}
