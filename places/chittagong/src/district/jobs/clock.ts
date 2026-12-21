// Game time, the tide and the seasons. Pure: give it minutes, get answers. 1 game minute = 1 real second.
// Every ship in Chittagong comes and goes on the high water, so the tide is the clock the whole port works to.
import { CLOCK, SEASONS } from '../tuning'

const TAU = Math.PI * 2
/** Minutes since the run began, split into day, hour and minute. The run starts at START.hourOfDay on day 1. */
export function clockAt(min: number, startHour = 7) {
  const t = min + startHour * 60,
    day = Math.floor(t / CLOCK.dayMin) + 1,
    m = t - (day - 1) * CLOCK.dayMin
  return {
    day,
    hour: Math.floor(m / 60),
    minute: Math.floor(m % 60),
    ofDay: m,
    night: m < CLOCK.sunrise || m > CLOCK.sunset,
  }
}
/** How strong the tides are today: 0 at neaps, 1 at springs. */
const springness = (min: number, phase: number) =>
  0.5 + 0.5 * Math.cos(TAU * (min / CLOCK.dayMin / CLOCK.springDays + phase))
/** Height of the tide in metres above chart datum. `phase` comes from the seed, so every run has its own tide table. */
export function tideAt(min: number, phase = 0) {
  const amp = CLOCK.neapAmpM + (CLOCK.springAmpM - CLOCK.neapAmpM) * springness(min, phase)
  return CLOCK.meanM + amp * Math.cos(TAU * (min / CLOCK.tideMin + phase * 7.3))
}
/** 0 at low water, 1 at high water: how far the water has come up the bank. The map's edge is low + (high - low) x this. */
export function tideLevel(min: number, phase = 0) {
  return Math.min(
    1,
    Math.max(0, (tideAt(min, phase) - (CLOCK.meanM - CLOCK.springAmpM)) / (2 * CLOCK.springAmpM)),
  )
}
/** Rising or falling, and metres a game hour. */
export const tideRate = (min: number, phase = 0) => tideAt(min + 30, phase) - tideAt(min - 30, phase)
// Search around each predicted turn, not across the entire tide.
// A receding spring tide can still be higher than the next peak.
function turnAfter(min: number, phase: number, low: boolean) {
  const period = CLOCK.tideMin,
    off = phase * 7.3 - (low ? 0.5 : 0)
  let centre = (Math.floor(min / period + off) - off) * period
  const sign = low ? -1 : 1
  for (; ; centre += period) {
    let best = Math.round(centre)
    for (let t = best - 3; t <= Math.round(centre) + 3; t++) {
      if (sign * tideAt(t, phase) > sign * tideAt(best, phase)) best = t
    }
    if (best > min) return { min: best, heightM: +tideAt(best, phase).toFixed(2) }
  }
}
export function nextHigh(min: number, phase = 0) {
  return turnAfter(min, phase, false)
}
export function nextLow(min: number, phase = 0) {
  return turnAfter(min, phase, true)
}
/** Minutes, from now, when the depth over a bar first reaches `needM`, given its chart depth. null if not within the next tide. */
export function openAt(min: number, chartM: number, needM: number, phase = 0) {
  for (let t = min; t <= min + CLOCK.tideMin; t += 1) if (chartM + tideAt(t, phase) >= needM) return t - min
  return null
}
/** The season after `jobIndex` jobs: it turns by itself every CLOCK.jobsPerSeason jobs. */
export const seasonAt = (start: string, jobIndex: number) =>
  SEASONS[(SEASONS.indexOf(start) + Math.floor(jobIndex / CLOCK.jobsPerSeason)) % 4]
/** The strip at the top of the screen: 12 hours of tide from now, as heights, one a quarter hour. */
export const tideStrip = (min: number, phase = 0, hours = 12) =>
  Array.from({ length: hours * 4 + 1 }, (_, i) => +tideAt(min + i * 15, phase).toFixed(2))
