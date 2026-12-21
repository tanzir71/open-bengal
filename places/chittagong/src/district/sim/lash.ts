interface Location {
  bay: number
  i: number
}
interface Worker extends Location {
  busy: number
  on: number[] | null
}
interface Stack {
  tiers: number
  rods: number
  locks: number
  open: boolean
  lifted: number
}
export type Deck = Omit<ReturnType<typeof newDeck>, 'me' | 'gang'> & { me: Worker; gang: Worker[] }
// The deck: undo the lashings ahead of the crane, bay by bay. Plain data, so a shift resumes half done. Port it as it is.
// The crane cannot lift a box until its rods are off and its locks are open. Every second it waits is lost.
// It works one bay at a time, top tier first. Stay out from under it: a box over your head stops everything.
import { makeRng } from '../jobs/rng'
import { LASH as K } from '../tuning'

/** stacks[bay][i]: { tiers, rods, locks, done } rods and locks still to open. Positions in metres on the deck: bay along, i across. */
export function newDeck({
  seed,
  heat = 1,
  gang = 0,
  rain = false,
  night = false,
  lamp = false,
  gloves = 0,
}: {
  seed: string
  heat?: number
  gang?: number
  rain?: boolean
  night?: boolean
  lamp?: boolean
  gloves?: number
}) {
  const rng = makeRng('deck:' + seed),
    bays = rng.int(2, Math.min(4, 2 + Math.floor(heat / 1.5))),
    across = rng.int(6, 8)
  const stacks = Array.from({ length: bays }, () =>
    Array.from({ length: across }, () => {
      const tiers = rng.int(1, 3)
      return { tiers, rods: tiers >= 2 ? 4 : 0, locks: tiers, open: false, lifted: 0 }
    }),
  )
  return {
    v: 1,
    bays,
    across,
    stacks,
    t: 0,
    me: { bay: 0, i: 0, busy: 0, on: null },
    gang: Array.from({ length: gang }, (_: any, k: any) => ({
      bay: 0,
      i: across - 1 - k,
      busy: 0,
      on: null,
    })),
    crane: { bay: 0, i: 0, wait: 0, cycle: 0, over: null },
    rate: (1 + gloves) * (rain ? 1 - K.rainSlow : 1) * (night && !lamp ? 0.6 : 1),
    danger: 0,
    stats: { idleS: 0, opened: 0, lifts: 0, warnings: 0, stops: 0 },
    over: false,
  }
}
const workS = (st: Stack) => st.rods * K.rodS + st.locks * K.lockS
const posM = (bay: number, i: number) => [bay * K.bayGapM, i * K.stackGapM]
export const walkS = (a: Location, b: Location) => {
  const [x0, z0] = posM(a.bay, a.i),
    [x1, z1] = posM(b.bay, b.i)
  return (Math.abs(x1 - x0) + Math.abs(z1 - z0)) / K.walkMps
}
/** The stack the crane wants next: the first one in bay order that still has boxes. */
export function craneNext(d: Deck) {
  for (let b = 0; b < d.bays; b++)
    for (let i = 0; i < d.across; i++) {
      const st = d.stacks[b][i]
      if (st.lifted < st.tiers) return { bay: b, i }
    }
  return null
}
/** Send yourself (or a gang member) to open a stack. Returns seconds of walking plus work. The game walks the body there; this keeps time. */
export function openAt(d: Deck, who: Worker, bay: number, i: number) {
  const st = d.stacks[bay][i]
  if (st.open) return 0
  const w = walkS(who, { bay, i }) + workS(st) / (who === d.me ? d.rate : d.rate * K.gangRate)
  who.bay = bay
  who.i = i
  who.busy = w
  who.on = [bay, i]
  return w
}
/** Time passes: work gets done, the crane lifts what is open or waits. Under the crane's load you get a warning, then it stops. */
export function advance(d: Deck, dt: number) {
  d.t += dt
  for (const w of [d.me, ...d.gang])
    if (w.on) {
      w.busy -= dt
      if (w.busy <= 0) {
        const st = d.stacks[w.on[0]][w.on[1]]
        if (!st.open) {
          st.open = true
          st.rods = 0
          st.locks = 0
          d.stats.opened += 1
        }
        w.on = null
        w.busy = 0
      }
    }
  const c = d.crane,
    nx = craneNext(d)
  if (!nx) {
    d.over = true
    return d
  }
  c.bay = nx.bay
  c.i = nx.i
  const st = d.stacks[nx.bay][nx.i]
  const under = !d.me.on && d.me.bay === nx.bay && d.me.i === nx.i // standing at the stack being lifted, not working at the next one
  if (under && st.open) {
    d.danger += dt
    if (d.danger > K.dangerWarnS) {
      d.stats.stops += 1
      d.danger = 0
      c.cycle = 0
      d.stats.idleS += 6
      d.t += 6
    } else if (d.danger <= dt) d.stats.warnings += 1
  } else d.danger = 0
  if (!st.open) {
    d.stats.idleS += dt
    c.cycle = 0
    return d
  }
  if (under) return d
  c.cycle += dt
  if (c.cycle >= K.craneCycleS) {
    c.cycle -= K.craneCycleS
    st.lifted += 1
    d.stats.lifts += 1
  }
  return d
}
/** 0 to 1: the share of the crane's time it could lift, less for stops you caused. */
export const result = (d: Deck) =>
  Math.max(0, Math.min(1, 1 - (d.stats.idleS / Math.max(1, d.t)) * 1.4 - d.stats.stops * 0.15))
/** A gang member picks the first closed stack at least two ahead of the crane that nobody is on. */
export function gangPick(d: Deck, w: Worker) {
  const taken = new Set([d.me, ...d.gang].filter((q: any) => q.on).map((q: any) => q.on!.join()))
  const seq = []
  for (let b = 0; b < d.bays; b++) for (let i = 0; i < d.across; i++) seq.push([b, i])
  const at = seq.findIndex(([b, i]: any) => b === d.crane.bay && i === d.crane.i)
  return (
    seq.slice(Math.max(0, at)).find(([b, i]: any) => !d.stacks[b][i].open && !taken.has(b + ',' + i)) || null
  )
}
