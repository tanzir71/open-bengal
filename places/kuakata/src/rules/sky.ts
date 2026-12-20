// Clock, season, moon, tide, wind, storms and waves. Pure: everything follows from the seed and the minute, so the forecast is always true.
import { DAY, LIMITS, MOON, SEA, STORM, TIDE, YEAR } from './tuning.js'
import { makeRng, hash } from './rng.js'

const MONTHS = [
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
  'December',
]
/** @param {{seed:string, season:string, gentle?:boolean}} run  gentle: the setting "Gentler" on the New run screen, no storm over level 2. t is game minutes since midnight of the first day. */
export function makeSky({
  seed,
  season,
  gentle = false,
}: {
  seed: string
  season: import('./tuning').Season
  gentle?: boolean
}) {
  const first = YEAR.start[season] ?? YEAR.start.monsoon,
    moon0 = hash(seed + ':moon') % MOON.days,
    dayOf = (t: number) => Math.floor(t / DAY)
  const half = (day: number) => (((first + day) % YEAR.days) + YEAR.days) % YEAR.days // 0 = early January ... 23 = late December
  const seasonOf = (day: number) => {
    const h = half(day)
    return h >= 22 || h <= 3 ? 'winter' : h <= 10 ? 'spring' : h <= 17 ? 'monsoon' : 'autumn'
  }
  /** What the law closes. sea: 15 April to 11 June, all fishing. hilsa: 22 days in October. jatka: hilsa under 25 cm go back, November to June. */
  const bans = (day: number) => {
    const h = half(day)
    return { sea: h >= 7 && h <= 10, hilsa: h === 18 || (h >= 7 && h <= 10), jatka: h >= 20 || h <= 11 }
  }
  const date = (day: number) => `${half(day) % 2 ? 'Late' : 'Early'} ${MONTHS[half(day) >> 1]}`
  /** 0 is new moon, 1 is full. */
  const moon = (t: number) =>
    0.5 - 0.5 * Math.cos((2 * Math.PI * ((t / DAY + moon0) % MOON.days)) / MOON.days)
  const spring = (t: number) => Math.abs(moon(t) * 2 - 1) // 1 at new and full moon, 0 between
  /** Height of the tide in metres, mean is 0. Two highs and two lows a day. */
  const tide = (t: number) =>
    (TIDE.neapM + (TIDE.springM - TIDE.neapM) * spring(t)) *
    Math.cos((2 * Math.PI * (t + moon0 * 93)) / TIDE.periodMin)
  const tideNext = (t: number) => {
    const up = tide(t + 4) > tide(t)
    let u = t
    while (tide(u + 8) > tide(u + 4) === up && u < t + 800) u += 4
    return { rising: up, at: u + 4, height: tide(u + 4) }
  }
  /** Stream speed in m/s. Strongest halfway between high and low. */
  const stream = (t: number) => (Math.abs(tide(t + 12) - tide(t - 12)) / 24) * 190

  const memo = new Map()
  /** The storm that starts on this day, or null. Short rows of bad days never happen: a day after a storm is always clear of a new one. */
  function storm(day: number): Storm | null {
    if (day < 0) return null
    if (memo.has(day)) return memo.get(day)
    memo.set(day, null)
    const s = seasonOf(day),
      K = STORM[s],
      r = makeRng(`${seed}:storm:${day}`)
    let w = null
    const before = storm(day - 1),
      prev2 = storm(day - 2),
      busy =
        (before && before.end > day * DAY - 60) ||
        before ||
        (prev2 && prev2.end > day * DAY - DAY * STORM.restDays)
    if (!busy && day > 0 && r.chance(K.p)) {
      const level = Math.min(gentle ? 2 : 4, STORM.maxLevelByDay(day), r.int(K.level[0], K.level[1])),
        start = day * DAY + (s === 'spring' ? r.int(840, 1140) : r.int(120, 1260)),
        hours = r.range(K.hours[0], K.hours[1]),
        lead = Math.max(LIMITS.stormLeadMinH, r.range(K.lead[0], K.lead[1]))
      w = {
        day,
        level,
        signal: STORM.signal[level],
        start,
        end: start + hours * 60,
        warn: start - lead * 60,
        from: (s === 'spring' ? 2.36 : s === 'winter' ? 1.2 : -1.9) + r.range(-0.5, 0.5),
        name: level === 1 ? 'Squall' : level === 2 ? 'Rough spell' : level === 3 ? 'Depression' : 'Cyclone',
      }
    }
    memo.set(day, w)
    return w
  }
  let forecastDay = NaN,
    storms: Storm[] = [],
    fogDay = NaN,
    misty = false
  const around = (t: number) => {
    const d = dayOf(t)
    if (d === forecastDay) return storms
    forecastDay = d
    return (storms = [storm(d - 1), storm(d), storm(d + 1), storm(d + 2)].filter((v): v is Storm => !!v))
  }
  /** 0 to 1: how much of the storm is here. Builds for an hour before the start, so nothing hits out of nowhere. */
  const force = (t: number) =>
    Math.max(
      0,
      ...around(t).map((w) =>
        t < w.start - 60 || t > w.end + 120
          ? 0
          : t < w.start
            ? ((t - w.start + 60) / 60) * 0.45
            : t < w.start + 45
              ? 0.45 + ((t - w.start) / 45) * 0.55
              : t < w.end
                ? 1
                : 1 - (t - w.end) / 120,
      ),
    )
  const now = (t: number) => around(t).find((w) => t >= w.start - 60 && t <= w.end + 120) || null
  /** What you know now. With a radio: level, signal and hour as soon as it is announced. Without: only signs, in the last three hours. */
  function forecast(t: number, radio = true) {
    const w = around(t).find((q) => t >= (radio ? q.warn : Math.max(q.warn, q.start - 180)) && t < q.end)
    if (!w) return null
    return { ...w, inMin: Math.max(0, w.start - t), here: t >= w.start, sure: radio }
  }
  const wind = (t: number) => {
    const s = seasonOf(dayOf(t)),
      w = now(t),
      f = force(t),
      base = { winter: 1.9, spring: -1.2, monsoon: -1.15, autumn: 2.6 }[s] + Math.sin(t / 310 + moon0) * 0.5,
      calm =
        STORM.windKmh[0] *
        { winter: 0.8, spring: 1, monsoon: 1.5, autumn: 1 }[s] *
        (0.75 + 0.5 * (0.5 + 0.5 * Math.sin(t / 187)))
    return {
      to: w && f > 0.2 ? w.from : base,
      kmh: Math.round(calm + (w ? Math.max(0, STORM.windKmh[w.level] - calm) * f : 0)),
    }
  }
  /** Wave height in open water near shore, in metres. Multiply by the world's exposure and offshore gain at a place. */
  const sea = (t: number) => {
    const w = now(t),
      c = SEA.calm[seasonOf(dayOf(t))]
    return c + (w ? Math.max(0, STORM.waveM[w.level] - c) * force(t) : 0)
  }
  const waveAt = (world: import('./world').World, x: number, z: number, t: number) => {
    const d = Math.max(0, world.coast(x, z))
    return sea(t) * world.exposure(x, z, wind(t).to) * (1 + SEA.offshoreGain * Math.min(1, d / 4000))
  }
  /** Breakers on an open beach: how hard the crossing is, 0 to 1. Lower when the tide is high. */
  const surf = (t: number) => Math.min(1, (sea(t) / 2.2) * (1 - 0.28 * tide(t)))
  const minute = (t: number) => ((t % DAY) + DAY) % DAY,
    rise = 345,
    set = 1080
  const light = (t: number) => {
    const m = minute(t)
    return m > rise + 40 && m < set - 40
      ? 'day'
      : m > rise - 40 && m <= rise + 40
        ? 'dawn'
        : m >= set - 40 && m < set + 40
          ? 'dusk'
          : 'night'
  }
  const fog = (t: number) => {
    const d = dayOf(t),
      m = minute(t)
    if (fogDay !== d) {
      fogDay = d
      misty = seasonOf(d) === 'winter' && makeRng(`${seed}:fog:${d}`).chance(0.35)
    }
    return misty && m > 240 && m < 540 ? Math.min(1, (m - 240) / 60, (540 - m) / 60) : 0
  }
  const clock = (t: number) => {
    const m = Math.floor(minute(t))
    return String((m / 60) | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
  }
  return {
    dayOf,
    half,
    seasonOf,
    bans,
    date,
    moon,
    spring,
    tide,
    tideNext,
    stream,
    storm,
    now,
    force,
    forecast,
    wind,
    sea,
    waveAt,
    surf,
    light,
    fog,
    clock,
    minute,
  }
}
export type Storm = {
  day: number
  level: number
  signal: number
  start: number
  end: number
  warn: number
  from: number
  name: string
}
export type Sky = ReturnType<typeof makeSky>
