// The yard: one 8-bay section of a block, its stacks, the trailers bringing boxes from the ship and the trucks calling for them.
// Plain data and pure steps, so a shift can be saved half done and resumed. Port it as it is.
//
// You drive the yard crane slot to slot and press to lift or set down. Where you put a box now decides how often you dig later.
// A box that goes out soon belongs on top. A box on customs hold belongs at the bottom. Heavy never goes on light.
import { makeRng } from '../jobs/rng'
import { YARD as Y } from '../tuning'

/**
 * @typedef {{id:string, out:number, w:1|2|3, hold?:boolean, reefer?:boolean, tint:number, from?:string}} Box   out: game hour it is collected, from the start of the shift
 * @typedef {{t:number, box:string}} Event
 */
export interface Box {
  id: string
  tint: number
  out: number
  w: number
  hold?: boolean
  reefer?: boolean
  from?: string
}
export type Yard = Omit<ReturnType<typeof newYard>, 'crane' | 'lane' | 'warm'> & {
  crane: { bay: number; row: number; carry: string | null; from: number[] | null; dig?: boolean }
  warm: Record<string, number>
  lane: { kind: string; t: number; box: string; bay: number }[]
}
const LANE = -1 // the truck lane beside the block. Row -1 in every bay

/** A section of a block, part full, with what will arrive and who will call. */
export function newYard({ seed, heat = 1, tiers = Y.tiers, reefer = false, jobS, rail = false }: any) {
  const rng = makeRng('yard:' + seed),
    rows = Y.rows,
    bays = Y.bays,
    S: string[][][] = Array.from({ length: bays }, () => Array.from({ length: rows }, () => []))
  const boxes: Record<string, Box> = {}
  let n = 0
  const mk = (o: any) => {
    const id = 'B' + ++n
    boxes[id] = { id, tint: rng.int(0, 7), w: rng.weighted([1, 2, 3], (w: any) => [3, 4, 2][w - 1]), ...o }
    return id
  }
  const T = jobS ?? Math.round(rng.range(Y.jobS[0], Y.jobS[1])),
    hoursIn = T / 60 // a shift of 5 to 7 minutes is 5 to 7 game hours
  // what is already there: mostly collected later, some soon, a few on hold. Stacked carelessly, as yards are
  const fill = rng.range(Y.fill[0], Y.fill[1]) * Math.min(1, 0.85 + heat * 0.05)
  for (let b = 0; b < bays; b++)
    for (let r = 0; r < rows; r++) {
      const h = Math.round(fill * tiers + rng.range(-1.2, 1.2))
      for (let k = 0; k < Math.max(0, Math.min(tiers - 1, h)); k++) {
        const hold = rng.chance(0.08),
          soon = rng.chance(0.06),
          id = mk({
            out: hold
              ? 999
              : Math.round(soon ? rng.range(0.5, hoursIn) : rng.range(hoursIn + 2, hoursIn * 4)),
            hold,
            reefer: reefer && r < Y.reeferRows && rng.chance(0.5),
          })
        S[b][r].push(id)
      }
    }
  for (const col of S)
    for (const st of col) if (rng.chance(0.5)) st.sort((p: any, q: any) => boxes[q].out - boxes[p].out) // the last driver was careful half the time: soonest on top
  // the planner gives this ship's boxes one bay. Everything from the quay goes there, so the order you stack them in is the order you dig them out
  const plan = [rng.int(1, bays - 2)]
  for (const b of plan)
    for (const st of S[b]) {
      for (const id of st.splice(rng.chance(0.4) ? 1 : 0)) delete boxes[id]
    }
  // trailers from the quay and trucks at the gate, over the shift
  const events: { kind: string; t: number; box: string }[] = []
  let t = rng.range(6, 18)
  while (t < T - 30) {
    events.push({
      t: Math.round(t),
      kind: 'in',
      box: mk({
        out: +(t / 60 + rng.range(1.2, rng.chance(0.85) ? hoursIn * 0.8 : hoursIn * 3)).toFixed(1),
        reefer: reefer && rng.chance(0.25),
        from: 'quay',
      }),
    })
    t += rng.range(Y.inboundEveryS[0], Y.inboundEveryS[1]) / Math.min(1.5, 0.8 + heat * 0.12)
  }
  const waiting = Object.values(boxes)
    .filter((x: any) => !x.hold)
    .sort((a: any, c: any) => a.out - c.out)
  t = rng.range(20, 40)
  let i = 0
  // calls follow the collect hours, with noise: the truck for a box due at 4:00 may come at 2:30 or 6:00
  const callTimes = []
  while (t < T - 20) {
    callTimes.push(Math.round(t))
    t += rng.range(Y.callEveryS[0], Y.callEveryS[1]) / Math.min(1.5, 0.8 + heat * 0.12)
  }
  const due: { used?: boolean; x: Box; key: number }[] = waiting
    .filter((x: any) => !events.some((e: any) => e.box === x.id) || true)
    .map((x: any) => ({ x, key: x.out + rng.range(-Y.callNoiseH, Y.callNoiseH) }))
    .sort((a: any, c: any) => a.key - c.key)
  for (const ct of callTimes) {
    const cand = due.filter(
      (d: any) => !d.used && (!d.x.from || events.find((e: any) => e.box === d.x.id)!.t + 70 < ct),
    )
    if (!cand.length) break
    cand[0].used = true
    events.push({ t: ct, kind: 'call', box: cand[0].x.id })
    i++
  }
  if (rail) for (const e of events) if (e.kind === 'call') e.kind = 'wagon'
  events.sort((a: any, c: any) => a.t - c.t)
  return {
    v: 1,
    rows,
    bays,
    tiers,
    S,
    boxes,
    events,
    next: 0,
    t: 0,
    T,
    plan,
    crane: { bay: 0, row: LANE, carry: null, from: null },
    lane: [],
    warm: {},
    stats: { moves: 0, rehandles: 0, served: 0, late: 0, waitS: 0, claims: 0, idleS: 0 },
    over: false,
  }
}

const top = (y: Yard, b: number, r: number) => {
  const s = y.S[b][r]
  return s.length ? s[s.length - 1] : null
}
/** Where a box is: [bay, row, tier], or [bay, -1, 0] on a trailer in the lane, or null. */
export function where(y: Yard, id: string) {
  for (let b = 0; b < y.bays; b++)
    for (let r = 0; r < y.rows; r++) {
      const k = y.S[b][r].indexOf(id)
      if (k >= 0) return [b, r, k]
    }
  const l = y.lane.find((q: any) => q.box === id)
  return l ? [l.bay, LANE, 0] : null
}
/** Seconds the crane needs to go from its slot to another and set down or lift there. Gantry and trolley run one after the other. */
export function travelS(y: Yard, b: number, r: number) {
  const c = y.crane,
    db = Math.abs(b - c.bay) * Y.bayM,
    dr = Math.abs(r - c.row) * Y.rowM,
    h = Math.max(y.tiers, 3) * Y.tierM
  return (
    (db > 0 ? Y.gantryStartS + db / Y.gantryMps : 0) +
    dr / Y.trolleyMps +
    ((2 * h) / Y.hoistMps) * 0.55 +
    Y.lockS
  )
}
/** Can the crane do this now? Returns '' or the reason, in a word or two, for the HUD. */
export function check(y: Yard, b: number, r: number) {
  const c = y.crane
  if (c.carry === null) {
    if (r === LANE) return y.lane.some((q: any) => q.bay === b && q.kind === 'in') ? '' : 'Nothing to lift'
    return top(y, b, r) ? '' : 'Empty'
  }
  if (r === LANE) {
    if (c.from && c.from[1] === LANE) return 'Count it in first'
    if (y.lane.some((q: any) => q.bay === b && q.kind !== 'in' && q.box === c.carry)) return ''
    return y.lane.some((q: any) => q.bay === b && q.kind !== 'in') ? 'Wrong box' : 'No truck'
  }
  const s = y.S[b][r]
  if (s.length >= y.tiers) return 'Full'
  if (y.boxes[c.carry].from && c.from && c.from[1] === LANE && !y.plan.includes(b)) return 'Not in the plan'
  return ''
}
/** What setting a box down here would cost, for the hint tag and the bots: dents, reefer off power, boxes it buries that go out sooner. */
export function placeCost(y: Yard, id: string, b: number, r: number) {
  const x = y.boxes[id],
    s = y.S[b][r],
    under = s.length ? y.boxes[s[s.length - 1]] : null
  let c = 0
  if (under && x.w - under.w >= Y.heavyOnLight) c += 50
  if (x.reefer && r >= Y.reeferRows) c += 30
  for (const u of s) {
    const q = y.boxes[u]
    if (!q.hold && q.out < x.out) c += 10 + (x.out - q.out) * 0.5
  }
  return c + s.length * 0.4
}
/** Lift or set down at (bay, row). Returns the seconds it takes, or 0 if it cannot. Time moves on by that much. */
export function move(y: Yard, b: number, r: number) {
  if (y.over || check(y, b, r)) return 0
  const s = travelS(y, b, r)
  advance(y, s)
  const c = y.crane
  c.bay = b
  c.row = r
  if (c.carry === null) {
    if (r === LANE) {
      const k = y.lane.findIndex((q: any) => q.bay === b && q.kind === 'in')
      c.carry = y.lane[k].box
      c.from = [b, LANE]
      y.lane.splice(k, 1)
    } else {
      c.carry = y.S[b][r].pop()!
      c.from = [b, r]
      c.dig = !calledNow(y, c.carry)
      if (c.dig) y.stats.rehandles += 1
    }
  } else {
    const id = c.carry,
      dig = c.dig
    c.carry = null
    c.dig = false
    if (!dig) y.stats.moves += 1 // a dig is not a move you are paid for
    if (r === LANE) {
      const k = y.lane.findIndex((q: any) => q.bay === b && q.box === id)
      const q = y.lane[k]
      y.lane.splice(k, 1)
      y.stats.served += 1
      if (y.t - q.t > Y.truckPatienceS) y.stats.late += 1
      y.stats.waitS += y.t - q.t
    } else {
      const s2 = y.S[b][r],
        under = s2.length ? y.boxes[s2[s2.length - 1]] : null,
        x = y.boxes[id]
      if (under && x.w - under.w >= Y.heavyOnLight) y.stats.claims += 1
      s2.push(id)
    }
  }
  return s
}
/** Time passes: trailers and trucks arrive, reefers off power warm up, waiting trucks wait. */
export function advance(y: Yard, dt: number) {
  const end = y.t + dt
  while (y.next < y.events.length && y.events[y.next].t <= end) {
    const e = y.events[y.next++]
    y.lane.push({
      kind: e.kind,
      box: e.box,
      t: e.t,
      bay: e.kind === 'in' ? (y.next * 3) % y.bays : laneBay(y, e.box),
    })
  }
  const off = [y.crane.carry, ...y.lane.map((q: any) => q.box)].concat(
    ...y.S.map((col: any) => col.flatMap((st: any, r: number) => (r >= Y.reeferRows ? st : []))),
  )
  for (const id of off)
    if (id && y.boxes[id].reefer) {
      y.warm[id] = (y.warm[id] || 0) + dt
      if (y.warm[id] > Y.reeferWarmS && y.warm[id] - dt <= Y.reeferWarmS) y.stats.claims += 1
    }
  if (!y.crane.carry && !y.lane.length) y.stats.idleS += dt
  y.t = end
  if (y.t >= y.T && !y.lane.some((q: any) => q.kind !== 'in')) y.over = true
  if (y.t >= y.T + 120) y.over = true
}
/** A truck parks beside the bay its box is in, so digging is the only walk. */
function laneBay(y: Yard, id: string) {
  const w = where(y, id)
  return w ? w[0] : 0
}
/** Is this box wanted by a truck that is waiting now? Lifting it is then a real move, not a rehandle. */
export function calledNow(y: Yard, id: string) {
  return y.lane.some((q: any) => q.kind !== 'in' && q.box === id)
}
/** The tag over a box. Bands unless the tally clerk is with you, then the hour. Hold boxes show HOLD either way. */
export function tag(y: Yard, id: string, clerk = false) {
  const x = y.boxes[id]
  if (x.hold) return 'Hold'
  const h = x.out - y.t / 60
  if (clerk) return h <= 0 ? 'Now' : `${Math.round(h)} h`
  const band = Y.bands.find(([a, c]: any) => h < c) || Y.bands.at(-1)
  return band![2]
}
/** 0 to 1. Mostly how long trucks waited, then dents, dead reefers and digging. */
export function result(y: Yard) {
  const s = y.stats,
    calls = Math.max(1, s.served + y.lane.filter((q: any) => q.kind !== 'in').length),
    avgWait = s.waitS / Math.max(1, s.served)
  return Math.max(
    0,
    Math.min(
      1,
      (s.served / calls) * (1 - Math.min(0.6, avgWait / (Y.truckPatienceS * 3))) -
        s.claims * 0.12 -
        s.rehandles * 0.02,
    ),
  )
}
export const LANE_ROW = LANE
