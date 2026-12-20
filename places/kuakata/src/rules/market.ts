import type { Place } from './world'
import type { Sky } from './sky'
import type { Lot } from './fish'
export type Sold = Record<string, Record<string, { kg: number; day: number }>>
// What fish are worth today, here. Pure. Prices move by day and place, fall when you flood them, and jump after a storm, when few boats went out.
import { MARKET, PRICES } from './tuning.js'
import { makeRng } from './rng.js'
import { SPECIES, fresh } from './fish.js'

/** sold: run.sold, { placeId: { kg by species, day } } */
export function price(seed: string, sky: Sky, place: Place, k: string, t: number, sold: Sold = {}) {
  const day = sky.dayOf(t),
    r = makeRng(`${seed}:price:${place.id}:${k}:${day}`),
    S = SPECIES[k],
    big = place.big ? 1 : 0.86,
    storm = [0, 1].some((b) => {
      const w = sky.storm(day - b)
      return w && w.level > 1 && w.end < t + 60
    }),
    g = sold[place.id]?.[k],
    glut = g ? g.kg * Math.max(0, 1 - (day - g.day) / MARKET.glutDays) : 0
  return (
    Math.round(
      (S.tk * big * (1 + (r.next() * 2 - 1) * MARKET.swing) * (storm ? 1 + MARKET.stormGain : 1)) /
        (1 + (glut / 100) * MARKET.glutPer100kg) /
        5,
    ) * 5
  )
}
/** One lot at the arot. Three buyers call in turn and you may take any call; waiting usually pays, not always. */
export function bids(seed: string, t: number, place: Place, item: Lot, base: number) {
  const r = makeRng(`${seed}:bid:${place.id}:${item.k}:${Math.floor(t / 30)}:${Math.round(item.kg)}`),
    f = [r.range(0.78, 0.95), r.range(0.88, 1.08), r.range(0.84, 1.2)]
  return f.map((x) => Math.round((base * x) / 5) * 5)
}
/** Taka for a lot: weight, size, freshness, then the commission and the dadon share. */
export function settle(item: Lot, tkPerKg: number, t: number, iced: number, dadon: number) {
  const q = fresh(item.k, t - item.t, iced),
    gross = item.kg * tkPerKg * (item.f || 1) * q,
    cut = gross * (dadon > 0 ? MARKET.dadonCut : MARKET.commission),
    after = gross - cut,
    back = Math.min(dadon, after * MARKET.dadonShare)
  return {
    q: +q.toFixed(2),
    gross: Math.round(gross),
    cut: Math.round(cut),
    dadon: Math.round(back),
    tk: Math.round(after - back),
  }
}
/** Wet fish for the drying racks: half the price, no ice needed, only in the dry months. */
export const dryPrice = (k: string, base: number) => (SPECIES[k].dry ? Math.round(base * 0.62) : 0)
export const fuelPrice = (seed: string, sky: Sky, place: Place, t: number) => {
  const r = makeRng(`${seed}:fuel:${place.id}:${sky.dayOf(t)}`)
  return Math.round(PRICES.dieselTk * (place.big ? 1 : r.range(1.04, 1.16)))
}
/** Remote landings sometimes run dry. Big ports never do. */
export const fuelStock = (seed: string, sky: Sky, place: Place, t: number) => {
  if (place.big) return 999
  const r = makeRng(`${seed}:stock:${place.id}:${sky.dayOf(t)}`)
  return r.chance(0.16) ? 0 : r.int(15, 60)
}
