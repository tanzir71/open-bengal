// The crane: a box hangs from a trolley on wire ropes and swings like a pendulum. Port it as it is; the game draws what this computes.
// The same code drives the quay gantry at CCT and NCT and the ship's own crane at the General Cargo Berths, with different numbers.
//
// Move the trolley and the box lags, then swings past. Good hands chase the swing: they ease the trolley under the box as it comes back,
// and the box arrives still. Rushed hands arrive fast and wait for the swing to die, or set down hard.
import { makeRng } from '../jobs/rng'
import { HOOK as K } from '../tuning'

/**
 * x: metres across the quay, 0 at the quay edge, + over the ship, - over the lanes. y: metres up from the quay.
 * @typedef {{x:number, top:number, n:number}} Cell   n boxes left in that row of the ship, top: height of the top box
 */
export function newHook({
  seed,
  rig = 'gantry',
  moves = 12,
  heat = 1,
  signaller = false,
  load = false,
  windKph = 15,
}: any) {
  const rng = makeRng('hook:' + seed),
    X = rig === 'gantry' ? K.gantryX : K.derrickX,
    rows = rig === 'gantry' ? 8 : 5,
    H = rig === 'gantry' ? 38 : 24
  const cells = Array.from({ length: rows }, (_: any, i: any) => {
    const n = rng.int(2, 5)
    return { x: X.shipFrom + ((X.shipTo - X.shipFrom) * (i + 0.5)) / rows, n, top: deckY(rig) + n * 2.6 }
  })
  const trailers = []
  let t = rng.range(4, 10)
  const every = 44 / Math.min(1.6, 0.85 + heat * 0.12)
  for (let k = 0; k < moves + 4; k++) {
    trailers.push({ t: Math.round(t), lane: k % 2 ? 'B' : 'A' })
    t += every * rng.range(0.7, 1.3)
  }
  const gusts = []
  t = rng.range(K.gust.everyS[0], K.gust.everyS[1])
  while (t < 900) {
    gusts.push({
      t: Math.round(t),
      f: rng.range(K.gust.forceN[0], K.gust.forceN[1]) * (0.6 + windKph / 50) * (rng.chance(0.5) ? 1 : -1),
    })
    t += rng.range(K.gust.everyS[0], K.gust.everyS[1]) * (1.6 - Math.min(0.8, heat * 0.12))
  }
  return {
    v: 1,
    rig,
    H,
    X,
    cells,
    load,
    goal: moves,
    trailers,
    nextTrailer: 0,
    lanes: { A: null, B: null },
    gusts,
    signaller,
    x: X.laneA,
    vx: 0,
    L: 12,
    th: 0,
    om: 0,
    carry: false,
    t: 0,
    warn: null,
    stats: { moves: 0, knocks: 0, waitS: 0, grounded: 0, sway: 0 },
    over: false,
  }
}
export const deckY = (rig: any) => (rig === 'gantry' ? 1.5 : 2.5)
const BED = 1.45 // trailer bed height above the quay
/** Where the box is now. */
export const loadPos = (s: any) => ({ x: s.x + s.L * Math.sin(s.th), y: s.H - s.L * Math.cos(s.th) })
/** The thing the box should go down onto next, and its height. */
export function target(s: any) {
  if (!s.carry) {
    const c = pickCell(s)
    return c ? { x: c.x, y: c.top, kind: 'cell' } : null
  }
  const lane = s.lanes.A !== null ? 'A' : s.lanes.B !== null ? 'B' : null
  return lane
    ? { x: s.X['lane' + lane], y: BED + 2.6, kind: 'trailer', lane }
    : { x: s.X.apron, y: 2.6, kind: 'apron' }
}
/** The highest row first, as a plan tells you to. */
const pickCell = (s: any) => {
  let top = null
  for (const cell of s.cells)
    if (cell.n > 0 && (!top || cell.top > top.top || (cell.top === top.top && cell.x < top.x))) top = cell
  return top
}
const inCell = (s: any, p: any) => {
  const c = s.cells.find((q: any) => Math.abs(q.x - p.x) < 1.4)
  return c && p.y < c.top + K.cellClearM
}

/** One step. input: trolley -1..1, hoist -1..1 (+ is up), act: lock or let go. dt: seconds, 1/60 in the game. */
export function step(
  s: any,
  dt: number,
  input: { hoist?: number; trolley?: number; act?: boolean; auto?: boolean } = {},
) {
  if (s.over) return s
  s.t += dt
  const vt = (input.trolley || 0) * K.trolleyMax,
    dv = Math.max(-K.trolleyAcc * dt, Math.min(K.trolleyAcc * dt, vt - s.vx)),
    a = dv / dt
  s.vx += dv
  s.x += s.vx * dt
  s.x = Math.max(s.X.apron - 6, Math.min(s.X.shipTo + 4, s.x))
  s.L = Math.max(K.ropeMin, Math.min(K.ropeMax, s.L - (input.hoist || 0) * K.hoistMax * dt))
  let f = 0
  const g = s.gusts.find((q: any) => s.t >= q.t && s.t < q.t + K.gust.lastS)
  if (g) f = g.f
  s.warn = s.gusts.find((q: any) => q.t > s.t && q.t - s.t < K.gust.warnS) ? 'gust' : null
  const p = loadPos(s)
  if (inCell(s, p)) {
    s.th = 0
    s.om = 0
  } // the cell guides hold it straight
  else {
    const al = -(K.g / s.L) * Math.sin(s.th) - (a / s.L) * Math.cos(s.th) - K.damping * s.om + f / s.L
    s.om += al * dt
    s.th += s.om * dt
  }
  s.stats.sway = Math.max(s.stats.sway, Math.abs(s.L * Math.sin(s.th)))
  // trailers come and go
  while (s.nextTrailer < s.trailers.length && s.trailers[s.nextTrailer].t <= s.t) {
    const tr = s.trailers[s.nextTrailer++]
    if (s.lanes[tr.lane] === null) s.lanes[tr.lane] = { since: s.t }
    else s.trailers.push({ t: Math.round(s.t + 20), lane: tr.lane })
  }
  if (s.carry && s.lanes.A === null && s.lanes.B === null) s.stats.waitS += dt
  // touching down
  const tg = target(s),
    q = loadPos(s)
  if (tg && q.y <= tg.y + 0.02) {
    const vy = (input.hoist || 0) < 0 ? K.hoistMax * Math.abs(input.hoist!) : 0,
      off = Math.abs(q.x - tg.x),
      sw = Math.abs(s.L * Math.sin(s.th)),
      tol = s.signaller ? K.landTolSignallerM : K.landTolM
    s.L = Math.min(s.L, s.H - tg.y - 0.01)
    if (vy > K.knockSpeed || ((off > tol * 2.5 || sw > K.landSwingM * 2.5) && tg.kind !== 'cell')) {
      s.stats.knocks += 1
      s.L -= 1.6
      s.om += 0.15 * Math.sign(s.th || 1)
    } // set down hard or swinging: it bangs and bounces
    else if (off <= tol && sw <= K.landSwingM && vy <= K.landSpeed && (input.act || input.auto)) touch(s, tg)
  }
  if (s.stats.moves >= s.goal) s.over = true
  return s
}
function touch(s: any, tg: any) {
  if (!s.carry) {
    const c = s.cells.find((q: any) => q.x === tg.x)
    c.n -= 1
    c.top -= 2.6
    s.carry = true
    return
  }
  s.carry = false
  s.stats.moves += 1
  if (tg.kind === 'trailer') s.lanes[tg.lane] = null
  else s.stats.grounded += 1
}
/** Seconds a move, so far. The HUD shows it against K.moveTargetS: under it is on pace. */
export const secPerMove = (s: any) => (s.stats.moves ? s.t / s.stats.moves : 0)
/** 0 to 1: pace against the target, less for knocks and boxes put on the ground. */
export function result(s: any) {
  const pace = s.stats.moves ? Math.min(1.1, K.moveTargetS / secPerMove(s)) : 0
  return Math.max(
    0,
    Math.min(1, pace * (s.stats.moves / s.goal) - s.stats.knocks * 0.08 - s.stats.grounded * 0.05),
  )
}
