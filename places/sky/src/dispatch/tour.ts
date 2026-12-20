import type { Tour, TourOptions, Day, Card, Front, Kit } from './types'
import type { Bird } from '../tuning'
// A tour: day after day until the line breaks. Cards, fronts, scores.
import { makeRng } from './rng.js'
import { FRONT_DAYS, HELIS, KIT, MARKS, MEMORY, SCORE, STARTER } from '../tuning.js'
import { heatOf } from './plan.js'

/** @param {{seed:string, front:string, season:string, guns?:'on'|'smoke'}} o  guns 'smoke' turns shots into coloured smoke */
export const newTour = (o: TourOptions): Tour => ({
  start: o.front,
  seed: o.seed,
  season: o.season,
  front: o.front,
  guns: o.guns || 'on',
  pilot: o.pilot || 'woman',
  day: 1,
  daysHere: 1,
  recentFronts: [o.front],
  lastBig: null,
  heli: STARTER,
  kit: [],
  marks: MARKS,
  score: 0,
  streak: 1,
  bestStreak: 1,
  leftFuel: {},
  parkAt: null,
  stats: {
    days: 0,
    held: 0,
    lost: 0,
    landed: 0,
    home: 0,
    wounded: 0,
    tasks: 0,
    kept: 0,
    wrecks: 0,
    close: 0,
    metres: 0,
  },
  track: [],
  over: null,
})

/** After day_over. Pays for posts still standing and gives back one mark after a clean day. */
export function endDay(tour: Tour, D: Day) {
  const up = D.posts.filter((p) => !p.lost).length,
    clean = D.stats.lost === 0,
    pts = Math.round(SCORE.postAtDusk * up * tour.streak)
  tour.score += pts
  tour.stats.days++
  if (clean && tour.marks < MARKS) tour.marks++
  tour.leftFuel = { ...tour.leftFuel, [tour.front]: { ...D.fuel } }
  const big = D.plan.tasks.find((t) => t.big)
  if (big) tour.lastBig = big.kind
  return { up, clean, pts, marks: tour.marks }
}

/** Three different cards, the same three if the day is replayed. New helicopters turn up as cards when their day has come. */
export function cards(tour: Tour) {
  const rng = makeRng(`${tour.seed}|cards|${tour.day}`)
  const left = (Object.keys(KIT) as Kit[]).filter((k) => tour.kit.filter((x) => x === k).length < KIT[k].n)
  const heli = (Object.keys(HELIS) as Bird[]).filter(
    (h) => h !== tour.heli && tour.day + 1 >= HELIS[h].fromDay,
  )
  const out: Card[] = rng
    .shuffle(left)
    .slice(0, 3)
    .map((k): Card => ({ type: 'kit', id: k, ...KIT[k] }))
  if (heli.length && (tour.day % 2 === 1 || out.length < 3)) out[2] = { type: 'heli', id: rng.pick(heli) }
  return out.filter(Boolean)
}
export function takeCard(tour: Tour, card?: Card) {
  if (!card) return
  if (card.type === 'heli') tour.heli = card.id
  else tour.kit.push(card.id)
}

/** Next morning. After FRONT_DAYS days the fighting moves: a neighbour first, anywhere in the country later, never one you saw lately. */
export function nextDay(tour: Tour, fronts: Front[]) {
  tour.day++
  tour.daysHere++
  let moved = false
  if (tour.daysHere > FRONT_DAYS) {
    const rng = makeRng(`${tour.seed}|move|${tour.day}`),
      here = fronts.find((f) => f.key === tour.front)!,
      fresh = (k: string) =>
        !tour.recentFronts.includes(k) && fronts.some((f) => f.key === k && f.open !== false)
    const near = here.next.filter(fresh),
      all = fronts.map((f) => f.key).filter(fresh)
    tour.front = rng.pick(near.length && rng.chance(0.45) ? near : all)
    tour.recentFronts = [tour.front, ...tour.recentFronts].slice(0, MEMORY.fronts)
    tour.daysHere = 1
    tour.parkAt = null
    moved = true
  }
  return { moved, heat: heatOf(tour.day) }
}
export const summary = (tour: Tour, when = 0) => ({
  id: `${tour.seed}:${tour.day}:${tour.score}`,
  start: tour.start,
  seed: tour.seed,
  season: tour.season,
  score: tour.score,
  days: tour.stats.days,
  front: tour.front,
  held: tour.stats.held,
  home: tour.stats.home + tour.stats.wounded,
  landed: tour.stats.landed,
  km: Math.round(tour.stats.metres / 100),
  bestStreak: tour.bestStreak,
  heli: tour.heli,
  when,
  track: tour.track.slice(-160),
})
