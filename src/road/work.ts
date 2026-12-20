// From reference/journey/hauls.js and places/rivers/src/jobs/run.ts. One active delivery, bounded history.
import { offers, settle, type Job } from './hauls'
import type { Journey } from './journey'
import { LIMITS, WORK } from './tuning'
type Delivery = { job: Job; start: number; fares: number; whole: number }
type Result = Delivery & { took: number; paid: number }
export const workState = () => ({
  done: 0,
  km: 0,
  seen: ['mohakhali'],
  recent: [] as string[],
  best: [] as Result[],
  cargo: null as Delivery | null,
  receipt: null as Result | null,
  tea: false,
  passport: true,
})
export function jobs(j: Journey) {
  const s = j.s
  return offers(j.net, {
    at: s.stop,
    seed: j.life.seed,
    done: s.done,
    season: j.season,
    keys: s.passport ? ['passport'] : [],
    recent: s.recent,
  })
}
export function take(j: Journey, job: Job) {
  const s = j.s
  if (s.cargo || !job || job.from !== s.stop) return
  s.cargo = { job, start: s.t, fares: 0, whole: 1 }
  s.receipt = null
}
export function errand(j: Journey) {
  const s = j.s,
    to = j.dest,
    km = Math.ceil(j.net.km(s.stop, to))
  if (!j.ticket || s.cargo || s.event?.kind !== 'seatmate') return
  take(j, {
    ...jobs(j)[0],
    from: s.stop,
    slot: 'calm',
    to,
    good: 'errand',
    en: 'A lunch box for my brother',
    size: 'hand',
    kg: 1,
    km,
    within: Math.ceil(j.s.tickets.at(-1)!.arrive - s.t) + WORK.errandExtraMin,
    tk: WORK.errandTk + km,
    fresh: false,
  })
  s.event = null
  j.onChange()
}
export function deliver(j: Journey) {
  const s = j.s,
    c = s.cargo
  if (!s.seen.includes(s.stop)) s.seen.push(s.stop)
  if (!c) return
  if (s.truck) c.whole = Math.min(c.whole, s.truck.whole)
  if (c.job.to !== s.stop) return
  const took = Math.round(s.t - c.start),
    paid = settle(c.job, took, c.whole)
  s.receipt = { ...c, took, paid }
  s.done++
  s.best = [...s.best, s.receipt].sort((a, b) => b.paid - a.paid).slice(0, WORK.bestCount)
  s.recent = [c.job.good + s.stop, ...s.recent].slice(0, LIMITS.recent)
  j.life.purse.Tk += paid
  s.cargo = null
}
