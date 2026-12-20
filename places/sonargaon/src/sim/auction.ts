import { SWEAR, LIMITS, HOME } from '../tuning'
import { townAt } from '../jobs/timeline'
import { type Run } from '../jobs/run'
import type { Life } from './street'
import { dist, places } from '../world/map'
import { here } from './work'

export const stage = (r: Run) => r.job?.stages[r.stage]
export const auction = (r: Run) => stage(r)?.p.gavel === true
export const freshBid = () => ({ away: 0, answer: 0, calls: 0, rest: [0, 0, 0, 0] })
export type Bid = ReturnType<typeof freshBid>
export function handleAuction(life: Life, dt: number, fail: () => void) {
  const { run: r, bid } = life
  for (let i = 0; i < bid.rest.length; i++) bid.rest[i] = Math.max(0, bid.rest[i] - dt)
  if (!auction(r)) return
  if (here(life)) bid.away = 0
  else if (r.stageProgress > 0 && (bid.away += dt) > 3) {
    fail()
    return
  }
  if (bid.answer > 0 && (bid.answer -= dt) <= 0) {
    fail()
    return
  }
  const total = 2 + (r.jobIndex % 3)
  if (
    r.job?.twists.includes('rival') &&
    bid.calls < total &&
    r.stageProgress > (LIMITS.gavelS * (bid.calls + 1)) / (total + 1)
  ) {
    bid.calls++
    bid.answer = 2.5
  }
}
export function oath(life: Life) {
  const { p, bid, run: r, tell } = life
  const i = bid.rest.findIndex((t, i) => !t && i < r.aboard.witnesses)
  if (i < 0) return tell('Witnesses are resting')
  const radius = p.speed < 1 ? SWEAR.reachStillM : SWEAR.reachMovingM
  for (const m of life.menders) if (dist(m, p) <= radius) m.freeze = SWEAR.holdS
  bid.rest[i] = SWEAR.restS
  tell('Oath · Menders within ' + radius + ' m stop for six seconds')
}
export const stories = [
  'You are late. Your family is always late.',
  'That one was yours before. I will write it in again.',
  'The house is yours for another month. The loom does not care either way.',
  'Further back, the cloth is finer and the paper is worse.',
  'The highway is coming. Buy beside it before it knows its own name.',
  'They are not wicked. They mend what is pulled too hard.',
  'The first page of your ledger is from that year. Look at the handwriting. It is yours.',
  'Then it is whole. They worked for your family too, you know.',
]
export function story(r: Run) {
  const conditions = [
    r.clocks[2],
    r.deeds.length,
    r.dues.paid,
    r.open.includes(1),
    r.open.includes(3),
    r.stats.cuts,
    r.open.includes(0),
    r.deeds.length >= 42 && townAt(places(), r, HOME).every((q) => q.state === 'mine'),
  ]
  return conditions.findIndex((c, i) => c && !r.told?.includes(i))
}
