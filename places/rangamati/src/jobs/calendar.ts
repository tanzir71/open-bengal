// The year on the lake. 24 days make a year, each one stands for half a month, starting on 1 December. Pure.
import { CLOCK } from '../tuning'
const ease = (t: number) => t * t * (3 - 2 * t),
  Y = CLOCK.yearDays,
  MONTH = [
    'December',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
  ]
export const yearDay = (day: number) => ((day % Y) + Y) % Y
/** Lake level from 0, the driest, to 1, full. Highest in early September, lowest in mid May, as the dam records show. */
export function level(day: number) {
  const d = yearDay(day)
  if (d >= 10.5 && d < 18.5) return 0.04 + 0.96 * ease((d - 10.5) / 8)
  const f = ((d - 18.5 + Y) % Y) / 16
  return 1 - 0.96 * ease(f)
}
export function season(day: number) {
  const d = yearDay(day),
    L = level(day),
    key = d < 6 ? 'winter' : d < 12 ? 'dry' : d < 18 ? 'monsoon' : 'autumn'
  return {
    key,
    en: { winter: 'Winter', dry: 'Dry months', monsoon: 'Monsoon', autumn: 'Autumn' }[key],
    month: (d % 2 ? 'Late ' : 'Early ') + MONTH[Math.floor(d / 2)],
    level: L,
    ban: d >= 10 && d <= 16, // no fishing: 25 April to about 10 August, when the fish breed
    bridgeUnder: L > 0.93, // the Hanging Bridge is under water
    falls: d >= 12 && d < 20 ? 1 : d >= 20 ? 0.5 : d < 4 ? 0.2 : 0, // how much water comes down Shuvolong
    visitors: key === 'winter' ? 1.5 : key === 'autumn' ? 1.2 : key === 'monsoon' ? 0.9 : 0.5,
    launches: L > 0.22,
  } // big launches stop when the lake is low, and small boats get their passengers
}
/** Dark nights bring more fish to the lamp. 0 new moon, 1 full. */
export const moon = (day: number) => 0.5 - 0.5 * Math.cos(((day % 8) / 8) * Math.PI * 2)
/** The sky for one day, from the seed. */
export function weather(rng: import('./types').Rng, day: number) {
  const s = season(day).key,
    d = yearDay(day)
  const w = rng.weighted(
    ['clear', 'fog', 'squall', 'rain'] as const,
    (k) =>
      ({
        clear: 6,
        fog: s === 'winter' ? 5 : d >= 22 ? 2 : 0,
        squall: d >= 7 && d <= 12 ? 4 : s === 'monsoon' ? 2 : 0,
        rain: s === 'monsoon' ? 7 : d >= 18 && d < 21 ? 3 : 0,
      })[k],
  )
  return {
    sky: w,
    from: w === 'fog' ? 5 : w === 'squall' ? rng.int(14, 17) : rng.int(7, 15),
    hours: w === 'fog' ? rng.int(3, 5) : w === 'squall' ? 1 : w === 'rain' ? rng.int(2, 6) : 0,
  }
}
// ---------- the clock. Nights go by twice as fast as days
export const isNight = (h: number) => {
  const q = ((h % 24) + 24) % 24
  return q >= CLOCK.dark || q < CLOCK.dawn
}
export const hourS = (h: number) => (isNight(h) ? CLOCK.nightS : CLOCK.hourS)
/** The hour after some seconds have passed. May go past 24. */
export function forward(h: number, seconds: number) {
  let left = seconds
  while (left > 0) {
    const q = ((h % 24) + 24) % 24,
      edge = [CLOCK.dawn, CLOCK.dark, 24 + CLOCK.dawn].find((e) => e > q + 1e-9)!,
      need = (edge - q) * hourS(h)
    if (left < need) return h + left / hourS(h)
    h += edge - q
    left -= need
  }
  return h
}
/** Seconds from one hour to the next time it is `target`. */
export function until(h: number, target: number) {
  const end = h + ((((target - h) % 24) + 24) % 24)
  let s = 0,
    q = h
  while (q < end - 1e-9) {
    const step = Math.min(0.25, end - q)
    s += step * hourS(q + step / 2)
    q += step
  }
  return s
}
