import { Pot } from '../jobs/bhar'
import { arrivals, buys, crowdAt, makePlans, pull, reasons } from '../jobs/generator'
import { REGULARS } from '../jobs/regulars'
import { act, newRun, pick } from '../jobs/run'
import type { Customer, Day, Run } from '../jobs/types'
import { BOARD, DAY, SERVE, SUBSTITUTE, TRADE } from '../tuning'
import { Town } from '../world'
import { nearest, Pop, Walk } from './street'
type Regular = keyof typeof REGULARS
export function round(t: Town, who: string, season: string, seed: string) {
  const r = newRun({ seed, home: t.home.pitch, who, season })
  r.pose = { x: t.home.x, z: t.home.z, yaw: -1.16 }
  return r
}
export function morning(r: Run, t: Town) {
  const { plans, day } = makePlans(t, r),
    plan = plans[0]
  act.choose(r, plan)
  r.stock = Array.from({ length: TRADE.firstPots }, (_, i) => {
    const a = ((i * 7) % 23) / 23,
      b = plan.batch.kinds,
      c = ((i * 9) % 23) / 23,
      mix = plan.batch.mix
    return {
      serial: i,
      age: 0,
      kind: a < b.shada ? 'shada' : a < b.shada + b.lal ? 'lal' : 'tok',
      size: c < (mix.cup || 0) ? 'cup' : c > 1 - (mix.hari || 0) ? 'hari' : 'sora',
      state: 'set',
    }
  })
  r.pose = { x: t.home.x, z: t.home.z, yaw: -1.16 }
  act.begin(r, plan)
  return day
}
export type Buyer = Customer & {
  regular?: Regular
  time: number
  wait: number
  status: 'coming' | 'waiting' | 'unsure' | 'leaving' | 'eating'
  x: number
  z: number
  tasted: boolean
}
export const market = () => ({
  met: [] as string[],
  line: '',
  lineS: 0,
  queue: [] as Buyer[],
  sec: 0,
  choice: '',
  busy: 0,
  scheduled: [] as Customer[],
  tie: null as null | { id: string; serial: number; order: boolean; elapsed: number; marks: number[] },
  key: '',
  district: 'chelopara',
  lastDown: false,
  paid: 0,
})
export type Market = ReturnType<typeof market>
export const code = (p: Pick<Pot, 'kind' | 'size'>) => p.kind + '.' + p.size
export function stock(r: Run) {
  const map = new Map<string, { p: Pot; n: number }>()
  for (const p of r.stock) {
    const k = code(p),
      g = map.get(k)
    if (g) g.n++
    else map.set(k, { p: pick(r, p.kind, p.size) || p, n: 1 })
  }
  return [...map.values()]
}
export function cyclePot(r: Run, s: Market, dir: number) {
  const pots = stock(r)
  if (!pots.length) return
  const current = pots.findIndex((q) => code(q.p) === s.choice)
  const i = current < 0 ? (dir > 0 ? 0 : pots.length - 1) : (current + dir + pots.length) % pots.length
  s.choice = code(pots[i].p)
}
export function repair(m: Walk, r: Run) {
  // Restore shared references lost when encoding trays and stock as JSON.
  const pots = new Map(r.stock.map((p) => [p.serial, p]))
  for (const end of ['front', 'back'] as const)
    m.bhar[end] = m.bhar[end].map((p) => pots.get(p.serial)!).filter(Boolean)
}
export function chalk(r: Run, d: Day, s: Market, pot?: Pot | null) {
  return reasons(d, r, s.district, r.hour, r.stock.length, r.plan, pot)
}
export const waiting = (c: Buyer) => c.status === 'waiting' || c.status === 'unsure'
export function approach(c: Buyer, r: Run, d: Day, s: Market) {
  const pot = pick(r, c.kind, c.size)
  const ok = buys(c, BOARD[r.board[c.kind]], chalk(r, d, s, pot).total, c.tasted)
  c.status = ok ? 'waiting' : c.tasted ? 'leaving' : 'unsure'
  c.time = 0
  if (c.status === 'leaving') act.walked(r, s.district, 'gouge')
}
export function serve(r: Run, d: Day, m: Walk, s: Market, pop: Pop, a: string) {
  if (!m.down || m.wait || s.busy > 0 || s.tie) return
  const order = r.plan.order
  const deliver =
    order &&
    !order.done &&
    (a === 'deliver' || a === 'h' || (a === 'enter' && !s.queue.some(waiting))) &&
    s.district === r.plan.district
  if (deliver) {
    const pot = pick(r, order.kind, order.size)
    if (!pot) {
      pop('Need ' + order.kind + ' ' + order.size)
      return
    }
    if (order.tied && !(a === 'h' && r.helper)) {
      s.tie = { id: '', serial: pot.serial!, order: true, elapsed: 0, marks: [] }
      return
    }
    hand(r, d, m, s, pop, pot, true, undefined, order.tied ? 'perfect' : null)
    return
  }
  if (/^[1-9]$/.test(a)) {
    const g = stock(r)[+a - 1]
    if (g) s.choice = s.choice === code(g.p) ? '' : code(g.p)
    return
  }
  const c = a.startsWith('buyer-') ? s.queue.find((q) => q.id === a.slice(6)) : s.queue.find(waiting)
  if (!c || !waiting(c)) {
    pop('Wait for someone to read the slate')
    return
  }
  if (a === 't') {
    if (c.tasted) {
      pop('Already tasted')
      return
    }
    c.tasted = true
    approach(c, r, d, s)
    pop(c.status === 'waiting' ? 'A spoonful won them over' : 'They passed')
    return
  }
  if (c.status === 'unsure') {
    pop('Offer a taste with T')
    return
  }
  const pot = s.choice ? stock(r).find((g) => code(g.p) === s.choice)?.p : pick(r, c.kind, c.size)
  if (!pot) {
    pop('Pick another ' + c.size + ' to offer')
    return
  }
  if (pot.state === 'sour' && c.kind !== 'tok') {
    pop('Sour pots sell only as tok')
    return
  }
  if (pot.size !== c.size) {
    pop('They want a ' + c.size)
    return
  }
  if (pot.kind !== c.kind && !(c.kind === 'tok' && pot.state === 'sour') && c.odd >= SUBSTITUTE) {
    pop('They want ' + c.kind + ' doi')
    return
  }
  if (c.tie && !(a === 'h' && r.helper)) {
    s.tie = { id: c.id, serial: pot.serial!, order: false, elapsed: 0, marks: [] }
    return
  }
  hand(r, d, m, s, pop, pot, false, c, c.tie ? 'perfect' : null)
}
function hand(
  r: Run,
  d: Day,
  m: Walk,
  s: Market,
  pop: Pop,
  pot: Pot,
  order: boolean,
  c?: Buyer,
  tie: string | null = null,
) {
  const taka = act.serve(r, d, s.district, pot, { order, tie, regular: !!c?.regular })
  if (c?.regular) {
    const id = c.regular,
      a = REGULARS[id],
      n = r.regulars[id] || 0
    s.line = a.name + ' · ' + a.lines[Math.min(n, a.lines.length - 1)]
    s.lineS = 6
    if (['firm', 'set'].includes(pot.state) && tie !== 'poor') r.regulars[id] = n + 1
  }
  repair(m, r)
  s.paid += taka
  s.busy = SERVE.handS
  s.choice = ''
  if (order || !c) {
    if (r.today.order >= r.plan.order!.n) pop('Order paid · ' + act.settleOrder(r) + ' Tk')
    else pop(r.today.order + ' counted')
    return
  }
  c.n--
  if (c.n === 0) {
    c.status = c.tie ? 'leaving' : 'eating'
    c.time = 0
  }
  pop('+' + taka + ' Tk')
}
export function tickMarket(r: Run, d: Day, m: Walk, s: Market, t: Town, dt: number) {
  s.lineS -= dt
  const p = nearest(r.pose, t.pitches)
  r.pitch = p.id
  s.district = p.district
  s.busy = Math.max(0, s.busy - dt)
  if (m.down !== s.lastDown) {
    s.lastDown = m.down
    if (!m.down) {
      for (const q of s.queue) if (waiting(q)) act.walked(r, s.district)
      s.queue = []
    }
  }
  const key = p.id + '-' + r.hour
  if (s.key !== key) {
    s.key = key
    s.scheduled = arrivals(r, d, p, r.hour, r.plan).filter((c) => c.at >= s.sec)
  }
  s.sec += dt
  while (s.scheduled.length && s.scheduled[0].at <= s.sec) {
    const c = s.scheduled.shift()!,
      rate =
        crowdAt(d, p.district, r.hour, p.district === r.plan.district ? r.plan.crowd || 1 : 1) *
        pull(d, r, p.district, r.hour, BOARD[r.board.lal])
    if (c.u >= rate / 30 || !m.down || m.wait || s.queue.length >= TRADE.queueCap) continue
    const reg = (Object.keys(REGULARS) as Regular[]).find(
      (id) => REGULARS[id].at === s.district && !s.met.includes(id),
    )
    if (reg) {
      const a = REGULARS[reg]
      Object.assign(c, a.wants, { who: a.who, n: 1, regular: reg, unsure: false, tie: false, ceiling: 1.1 })
      s.met.push(reg)
    }
    s.queue.push({ ...c, time: 0, wait: c.patienceS, status: 'coming', x: 0, z: 0, tasted: false })
  }
  let n = 0
  for (let i = 0; i < s.queue.length; i++) {
    const c = s.queue[i]
    c.time += dt
    if (c.status === 'coming' && c.time >= TRADE.approachS + TRADE.readS) approach(c, r, d, s)
    if (waiting(c)) {
      c.wait -= dt
      if (c.wait <= 0 || (c.status === 'unsure' && c.time > TRADE.doubtS)) {
        act.walked(r, s.district)
        c.status = 'leaving'
        c.time = 0
      }
    }
    const leaving = c.status === 'leaving',
      eat = c.status === 'eating'
    if ((leaving && c.time > TRADE.leaveS) || (eat && c.time > TRADE.eatS)) {
      s.queue.splice(i--, 1)
      continue
    }
    const side = eat ? 3.5 : leaving ? -3 : (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 1.55
    const back =
      1.25 + (c.status === 'coming' ? Math.max(0, TRADE.approachS - c.time) * 1.8 : leaving ? c.time * 2 : 0)
    c.x = r.pose.x + side - back
    c.z = r.pose.z - side - back
    if (!eat && !leaving) n++
  }
  if (s.sec >= DAY.hourS) {
    s.sec -= DAY.hourS
    act.hourPasses(r, d, r.own.includes('umbrella'))
  }
  if (r.plan.order && !r.plan.order.done && r.hour >= r.plan.order.by) act.settleOrder(r)
  return r.hour >= r.plan.hours[1]
}
export function closeDay(r: Run, d: Day) {
  return act.close(r, d)
}
export type Receipt = ReturnType<typeof closeDay>
export function markTie(s: Market) {
  const t = s.tie
  if (!t) return
  const i = Math.round(t.elapsed / (SERVE.tieS / 4))
  if (i >= 1 && i <= 3 && Math.abs(t.elapsed - (i * SERVE.tieS) / 4) < 0.32 && !t.marks.includes(i))
    t.marks.push(i)
}
export function tickTie(r: Run, d: Day, m: Walk, s: Market, dt: number, pop: Pop) {
  const t = s.tie
  if (!t) return
  t.elapsed += dt
  if (t.elapsed < SERVE.tieS) return
  const pot = r.stock.find((p) => p.serial === t.serial),
    c = s.queue.find((q) => q.id === t.id)
  s.tie = null
  if (!pot || (!t.order && (!c || !waiting(c))) || (t.order && r.plan.order?.done)) {
    pop('Too late')
    return
  }
  const grade = t.marks.length === 3 ? 'perfect' : t.marks.length === 2 ? 'good' : 'poor'
  hand(r, d, m, s, pop, pot, t.order, c, grade)
  if (grade === 'poor') pop('Loose tie · The pot leaked')
}
