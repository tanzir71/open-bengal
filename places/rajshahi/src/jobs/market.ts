// From reference/missions/market.js
// Prices, the arot row, the kg desk, courier, train, retail and pulp. Pure functions of the seed, the day and the hour.
import { makeRng } from './rng.js'
import { VARIETY, HAAT, CURVE, GRADE, COURIER, TRAIN, RETAIL, EXPORT, ORCHARD, FRUIT } from '../tuning.js'
import type { Base } from './run'
import type { Lot } from './orchard'
export type Call = { mon: number; price: number; fee?: number; name?: string; i?: number; perKg: number }
type Rand = ReturnType<typeof makeRng>

const lerp = (t: number, pts: number[][]) => {
  for (let i = 1; i < pts.length; i++)
    if (t <= pts[i][0]) {
      const [a, x] = pts[i - 1],
        [b, y] = pts[i]
      return x + ((y - x) * (t - a)) / (b - a)
    }
  return pts.at(-1)![1]
}
/** Tk for a true 40 kg of this variety, grade B, at this haat, on this played day and hour. null before the calendar allows it. */
export function basePrice(run: Base, variety: string, dayIndex: number, hour: number, haatKey: string) {
  const V = VARIETY[variety as keyof typeof VARIETY],
    since = dayIndex - V.from
  if (since < 0) return null
  const rng = makeRng(`${run.seed}:${run.season}:price:${variety}:${dayIndex}`),
    wob = 0.92 + rng.next() * 0.16
  const holiday = run.holiday === dayIndex ? HAAT.holiday.price : 1,
    H = HAAT[haatKey as 'kansat'] || { mood: 1 }
  return (
    V.price *
    CURVE[Math.min(since, CURVE.length - 1)] *
    run.year.price *
    wob *
    lerp(hour, HAAT.hour) *
    H.mood *
    holiday
  )
}
/** One lot of fruit: { variety, grade A|B|C, kg, bagged, soft }. What a buyer pays per true kg before his own cut. */
export const gradeMul = (lot: Lot) =>
  (lot.grade === 'C'
    ? GRADE.C
    : lot.bagged
      ? ORCHARD.bag.bagged * (lot.grade === 'A' ? 1 : 0.85)
      : GRADE[lot.grade as 'A' | 'B']) * (lot.soft ? GRADE.soft : 1)
export const perKgOf = (lot: Lot, base: number) => (base / 40) * gradeMul(lot)
/** The ten aratdars at a haat this hour. Each calls a price for his maund and says how many kg his maund is. Seeded, so a resumed game hears the same calls. */
export function arotCalls(run: Base, haatKey: string, dayIndex: number, hour: number, variety: string) {
  const H = HAAT[haatKey as 'kansat'],
    b = basePrice(run, variety, dayIndex, Math.floor(hour), haatKey)
  if (!H || b == null) return []
  return Array.from({ length: H.arots }, (_, i) => {
    const r = makeRng(`${run.seed}:${run.season}:arot:${haatKey}:${i}:${dayIndex}:${Math.floor(hour)}`),
      mon = Math.round(H.mon[0] + (H.mon[1] - H.mon[0]) * r.next()),
      extra = (mon - 40) / 40
    const price = Math.round((b * (1 + extra * (0.55 + 0.5 * r.next()))) / 10) * 10 // a bigger maund comes with a bigger number, so it looks better than it is
    return {
      i,
      mon,
      price,
      perKg: +(price / mon).toFixed(2),
      name: NAMES[(i + haatKey.length) % NAMES.length],
    }
  })
}
/** The kg desk: 40 kg to the maund, Tk 1.5 a kg taken, a little under the market. */
export function deskCall(run: Base, haatKey: string, dayIndex: number, hour: number, variety: string) {
  const b = basePrice(run, variety, dayIndex, Math.floor(hour), haatKey)
  return b == null
    ? null
    : {
        mon: HAAT.desk.mon,
        price: Math.round((b * HAAT.desk.price) / 10) * 10,
        fee: HAAT.desk.fee,
        perKg: +((b * HAAT.desk.price) / 40 - HAAT.desk.fee).toFixed(2),
      }
}
/** A push: ask for 2 kg less or Tk 50 more. Returns the new call or null if he waves you off. */
export function push(run: Base, call: Call, kind: string, name: number, glut: number, key: string) {
  const r = makeRng(`${run.seed}:push:${key}`),
    ok = r.next() < HAAT.push.chance + HAAT.push.perName * name - HAAT.push.glut * glut
  if (!ok) return null
  const c = { ...call }
  if (kind === 'kg') c.mon = Math.max(40, c.mon - HAAT.push.kg)
  else c.price += HAAT.push.price
  c.perKg = +(c.price / c.mon).toFixed(2)
  return c
}
/** Taka for a lot sold on a call: the buyer counts lot.kg / call.mon maunds. */
export const sellOn = (lot: Lot, call: Call) =>
  Math.round((lot.kg / call.mon) * call.price * gradeMul(lot) - (call.fee || 0) * lot.kg)
export const courierPay = (rng: Rand) =>
  Math.round(COURIER.payKg[0] + (COURIER.payKg[1] - COURIER.payKg[0]) * rng.next())
export const trainNet = (base: number, station: keyof typeof TRAIN.fareKg, lot: Lot) =>
  Math.round(lot.kg * (perKgOf(lot, base) * TRAIN.dhaka - TRAIN.fareKg[station] - TRAIN.porterKg))
export const retailPerKg = (base: number, lot: Lot) =>
  +(perKgOf(lot, base) * RETAIL.mul * (lot.soft ? RETAIL.soft / GRADE.soft : 1)).toFixed(1)
export const exportPerKg = (rng: Rand) =>
  Math.round(EXPORT.perKg[0] + (EXPORT.perKg[1] - EXPORT.perKg[0]) * rng.next())
export const pulpPay = (kg: number) => Math.round(kg * ORCHARD.fallen.perKg)
/** Invented trading names for the arot signs. No real firm. */
export const NAMES = [
  'Bhai Bhai Arot',
  'Ma Fruits',
  'Nabin Banijya',
  'Shapla Arot',
  'Padma Fal Bhandar',
  'Barind Traders',
  'Notun Arot',
  'Shonali Fal',
  'Mitali Arot',
  'Ekota Banijya',
  'Shuvo Arot',
  'Taza Fal',
]
export { FRUIT }
