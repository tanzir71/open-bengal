// From reference/missions/market.js and reference/missions/generator.js
import { act, can, DOY, type Job } from '../jobs/run'
import { makeRng } from '../jobs/rng'
import { TRAIN, DEAL, COURIER, EXPORT, VARIETY } from '../tuning'
import { basePrice, trainNet, exportPerKg, courierPay } from '../jobs/market'
import { tell, type Run } from './picking'
import { next, stage } from './work'
import type { MapData } from '../world/map'
export const contractState = () => ({
  bloom: 0,
  porter: false,
  trainDue: 0,
  slipTk: 0,
  leaseDay: -1,
  leaseKg: 0,
  air: false,
  grams: 0,
  spots: 0,
  sprayDate: 0,
  checked: false,
  fee: 0,
})
export function prepare(r: Run, j: Job) {
  r.bloom = 0
  r.porter = false
  r.checked = false
  r.fee = 0
  const rng = makeRng(j.id + ':export')
  r.air = !!j.stages.find((s) => s.p.bagged)
  r.grams = rng.int(190, 330)
  r.spots = rng.int(0, 3)
  r.sprayDate = DOY[r.day] - rng.int(35, 80)
}
export const accepted = (r: Run) =>
  r.air && r.grams >= EXPORT.minG && !r.spots && DOY[r.day] - r.sprayDate >= DEAL.sprayGapD
export function sortLot(r: Run) {
  if (!r.air || !r.job) return
  const remove =
    r.spots + (r.grams < EXPORT.minG ? 5 : 0) + (DOY[r.day] - r.sprayDate < DEAL.sprayGapD ? 10 : 0)
  r.job.pay = Math.round(r.job.pay * (1 - remove / 100))
  r.grams = Math.max(EXPORT.minG, r.grams)
  r.spots = 0
  r.sprayDate = Math.min(r.sprayDate, DOY[r.day] - DEAL.sprayGapD)
}
export const valuation = (r: Run) => Math.round((r.bloom * DEAL.leaseTreeKg * VARIETY.khirsapat.price) / 40)
export const bidTk = (r: Run, i: number) => Math.round(valuation(r) * DEAL.bidSteps[i])
export function bid(r: Run, i: number) {
  const price = bidTk(r, i)
  if (i < 0 || price < valuation(r) * DEAL.leaseShare || price > r.money) {
    act.fail(r, stage(r)!.site)
    tell(r, 'No lease this time')
    return
  }
  act.spend(r, price)
  r.leaseDay = Math.max(r.day + 1, VARIETY.khirsapat.from)
  r.leaseKg = Math.round(r.bloom * DEAL.leaseTreeKg)
  next(r)
}
export function porter(r: Run) {
  const j = r.job
  if (!j || r.porter) return
  const price = Math.round(j.kg * TRAIN.porterKg)
  if (price <= r.money) {
    act.spend(r, price)
    r.porter = true
    tell(r, 'Porter hired · Tk ' + price)
  }
}
export function bigWork(r: Run, map: MapData, hold: boolean, use: boolean, dt: number) {
  const j = r.job!,
    s = stage(r)!
  if (s.kind === 'inspect' && use) return 'inspect'
  if (s.kind === 'bid' && use) return 'bid'
  if (s.kind === 'deliver' && j.type === 'courier' && use) {
    if (!can(r).handIn) return
    const kg = r.aboard.boxes * COURIER.boxKg,
      rate = courierPay(makeRng(j.id))
    j.pay += Math.round(kg * (rate - COURIER.feeKg) * (r.hour >= COURIER.cutoffH ? COURIER.lateRefund : 1))
  }
  if (s.kind === 'deliver' && j.type === 'export' && use && r.checked)
    j.pay += Math.round(j.kg * exportPerKg(makeRng(j.id)) * 0.1)
  if (!hold) return
  if (s.kind === 'train') {
    if (r.hour >= s.p.leaveH) {
      act.fail(r, s.site)
      tell(r, 'Train departed')
      return
    }
    r.stageProgress += dt * DEAL.weighKgS * (r.porter ? DEAL.porterMul : 1)
    if (r.stageProgress >= s.p.kg) {
      const station = map.places[s.site].key as keyof typeof TRAIN.leave
      const base = basePrice(r, 'guti', r.day, r.hour, 'rajshahi') || VARIETY.guti.price
      const value = trainNet(base, station, {
        variety: 'guti',
        grade: 'B',
        day: r.day,
        early: false,
        bagged: false,
        soft: false,
        kg: s.p.kg,
      })
      r.trainDue += Math.max(0, value + Math.round(s.p.kg * TRAIN.porterKg))
      j.pay = 0
      next(r)
      tell(r, 'Weighed in · Dhaka pays tomorrow')
    }
  } else if (s.kind === 'pack') {
    r.stageProgress += dt / DEAL.boxS
    if (r.stageProgress >= s.p.boxes) next(r)
  } else if (s.kind === 'count') {
    const i = Math.floor(r.stageProgress)
    r.stageProgress += dt / DEAL.treeCountS
    if (i !== Math.floor(r.stageProgress))
      r.bloom += makeRng(j.id + ':tree:' + i).int(DEAL.bloomMin, DEAL.bloomMax)
    if (r.stageProgress >= s.p.trees) next(r)
  }
}
