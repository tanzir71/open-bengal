// From reference/missions/market.js
import { arotCalls, deskCall, push, sellOn, type Call } from '../jobs/market'
import { variety, type Lot } from '../jobs/orchard'
import { act } from '../jobs/run'
import { HAAT } from '../tuning'
import { type Run, weight, tell } from './picking'
function permitted(r: Run, l: Lot) {
  return !!l.permit || (!l.early && r.day >= variety(l.variety).from)
}
export function openRow(r: Run, key: string) {
  const lot = r.cargo[0]
  if (!lot) return false
  const v = lot.variety,
    day = r.day
  if (!loadOf(r).every((l) => permitted(r, l))) {
    tell(r, 'This variety opens later')
    return false
  }
  const d = Math.max(day, variety(v).from)
  const id = [key, v, day, Math.floor(r.hour)].join('-')
  if (r.marketKey !== id) {
    r.marketKey = id
    r.marketIndex = 0
    r.calls = arotCalls(r, key, d, r.hour, v)
    const desk = deskCall(r, key, d, r.hour, v)
    if (desk) r.calls.push({ ...desk, name: 'Kg desk', perKg: +(desk.price / 40 - desk.fee).toFixed(2) })
    r.cool = []
    r.pushed = []
  }
  return r.calls.length > 0
}
export function bargain(r: Run, key: string, kind: string) {
  const i = r.marketIndex,
    c = r.calls[i]
  if (c.fee || r.pushed[i] || r.cool[i] > r.elapsed) return
  const better = push(r, c, kind, r.name[key] || 0, r.year.key === 'bumper' ? 1 : 0, r.marketKey + i + kind)
  r.pushed[i] = true
  if (better) r.calls[i] = better
  else r.cool[i] = r.elapsed + HAAT.push.coolS
}
export const loadOf = (r: Run) => r.cargo.filter((l) => l.variety === r.cargo[0]?.variety)
export function sell(r: Run, key: string) {
  const lots = loadOf(r),
    kg = weight(lots),
    call = r.calls[r.marketIndex]
  if (!kg || r.cool[r.marketIndex] > r.elapsed || !lots.every((l) => permitted(r, l))) return
  if (call.fee && r.queueS === 0) {
    r.queueS = HAAT.desk.queueS
    return
  }
  const amount = lots.reduce((a, l) => a + sellOn(l, call), 0),
    dhalta = (kg * (call.mon - 40)) / call.mon
  act.sold(r, amount, kg, dhalta, key)
  r.cargo = r.cargo.filter((l) => !lots.includes(l))
  r.queueS = 0
  return { amount, kg, call, dhalta, v: variety(lots[0].variety) }
}

import { courierPay, retailPerKg, basePrice } from '../jobs/market'
import { COURIER, RETAIL } from '../tuning'
import { makeRng } from '../jobs/rng'
import { can } from '../jobs/run'
// Offload only the current variety. Keep mixed baskets and partial boxes intact.
export function counterRate(r: Run, key: string, box: boolean) {
  const lot = r.cargo[0]
  if (!lot || !loadOf(r).every((l) => permitted(r, l))) return 0
  if (box) {
    if (
      r.orders >= COURIER.ordersMax * (can(r).phoneOrders ? COURIER.phoneMul : 1) ||
      weight(loadOf(r)) < COURIER.boxKg
    )
      return 0
    const quote = courierPay(makeRng([r.seed, r.season, r.day, r.orders, key].join(':')))
    return Math.round(
      quote * (r.hour >= COURIER.cutoffH ? COURIER.lateRefund : 1) * (lot.soft ? COURIER.softRefund : 1) -
        COURIER.feeKg,
    )
  }
  const base = basePrice(r, lot.variety, Math.max(r.day, variety(lot.variety).from), r.hour, key)
  if (!base || key !== 'rajshahi') return 0
  return retailPerKg(base, lot)
}
export function counterSale(r: Run, key: string, box: boolean) {
  const rate = counterRate(r, key, box)
  if (!rate) return
  const group = loadOf(r)
  const kg = box ? COURIER.boxKg : Math.min(RETAIL.kgPerHour, weight(group))
  let left = kg
  for (const lot of group) {
    const n = Math.min(lot.kg, left)
    lot.kg -= n
    left -= n
  }
  r.cargo = r.cargo.filter((l) => l.kg > 1e-6)
  if (box) r.orders++
  else r.hour += kg / RETAIL.kgPerHour
  const amount = Math.round(rate * kg)
  act.sold(r, amount, kg)
  return {
    amount,
    kg,
    call: { mon: kg, price: amount, perKg: rate },
    dhalta: 0,
    v: variety(group[0].variety),
  }
}
