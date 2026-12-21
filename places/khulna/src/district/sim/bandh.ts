export type Breach = ReturnType<typeof newBreach>
type Options = {
  seed: string
  breach: number[]
  pit: number[]
  high: number[]
  gher?: number[] | null
  area: number
  holdS: number
  crew?: number
  twists?: string[]
}
// Big job: the bandh has broken and the tide is coming in. Plain data, no Three.js, no clock of its own.
// Fill sacks with mud at the pit, carry them to the breach, lay them in. Water through the gap tears it wider, so early sacks count most.
// With a crew aboard, sacks you fill go hand to hand along a chain and the crew fill their own. You still choose what else to save:
// the farmer's ducks to the high road, the fry in his gher. You cannot be everywhere. The question: the gap, or what the gap will drown?
import { makeRng } from '../jobs/rng'
import { BANDH } from '../tuning'

/** breach, pit, high, gher: [x, z] from places.json bandh. area: square metres open. crew: people who came with you. */
export function newBreach({ seed, breach, pit, high, gher, area, holdS, crew = 0, twists = [] }: Options) {
  const rng = makeRng(seed + ':bandh'),
    spring = twists.includes('springtide') ? BANDH.springTide : 0
  return {
    t: 0,
    holdS,
    area,
    area0: area,
    crew,
    twists,
    tide: { lo: BANDH.tide[0], hi: BANDH.tide[1] + spring, peakS: holdS * rng.range(0.5, 0.62) },
    breach: { x: breach[0], z: breach[1] },
    pit: { x: pit[0], z: pit[1] },
    high: { x: high[0], z: high[1] },
    gher: gher ? { x: gher[0], z: gher[1] } : null,
    second: twists.includes('second') ? { shown: false, area: area * 0.4, at: holdS * 0.4 } : null,
    inflow: 0,
    sacks: 0,
    carrying: false,
    filling: 0,
    chain: [] as number[],
    crewFill: Array(crew)
      .fill(0)
      .map((_, i) => -i * 1.3),
    ducks: { left: BANDH.ducks, saved: 0, drowned: 0 },
    fry: { lifted: false, lost: false, hold: 0 },
    over: false,
  }
}
export const tideAt = (S: Breach, t = S.t) => {
  const u = Math.min(1, t / S.tide.peakS),
    d = Math.max(0, (t - S.tide.peakS) / (S.holdS - S.tide.peakS))
  return t <= S.tide.peakS
    ? S.tide.lo + (S.tide.hi - S.tide.lo) * Math.sin((u * Math.PI) / 2)
    : S.tide.hi - (S.tide.hi - S.tide.lo) * 0.6 * Math.sin((d * Math.PI) / 2)
}
/** How much of the polder is still dry: 1 is all of it. */
export const dryShare = (S: Breach) => Math.max(0, 1 - S.inflow / BANDH.polderM3)
const floorOf = (S: Breach) => BANDH.crestM - BANDH.depthM

/**
 * input: { x, z, fill (holding at the pit), place (pressed at the breach), lift (holding at the gher), herd: ducks that reached the high road this step }
 * You carry one sack at a time, at BANDH.carryMs. The game moves you; this only keeps the sums.
 */
export function stepBreach(
  S: Breach,
  dt: number,
  input: { x: number; z: number; fill: boolean; place: boolean; lift: boolean; herd: number },
) {
  const ev = { filled: 0, placed: 0, chained: 0, ducks: 0, fry: false, second: false }
  if (S.over) return ev
  S.t += dt
  const near = (p: { x: number; z: number } | null, r: number) =>
      p && Math.hypot(p.x - input.x, p.z - input.z) < r,
    level = tideAt(S),
    head = Math.max(0, level - floorOf(S))
  // the river comes through and tears the gap
  const open = S.area + (S.second && S.t >= S.second.at ? S.second.area : 0)
  if (S.second && S.t >= S.second.at && !S.second.shown) {
    S.second.shown = true
    ev.second = true
  }
  const flow = BANDH.flowK * open * Math.pow(head, 1.5) * (S.twists.includes('current') ? 1.3 : 1)
  S.inflow += flow * dt
  if (flow > 0) S.area += BANDH.erodeK * Math.sqrt(flow) * dt
  // your own sacks
  if (input.fill && near(S.pit, 6) && !S.carrying) {
    S.filling += dt
    if (S.filling >= BANDH.fillS) {
      S.filling = 0
      ev.filled++
      if (S.crew > 0) {
        S.chain.push(0)
        ev.chained++
      } else S.carrying = true
    }
  } else if (!input.fill) S.filling = 0
  if (input.place && S.carrying && near(S.breach, 5)) {
    S.carrying = false
    layIn(S)
    ev.placed++
  }
  // the crew: each fills a sack every crewFillS and puts it on the chain; the chain moves sacks to the gap at chainMs
  const gap = Math.hypot(S.breach.x - S.pit.x, S.breach.z - S.pit.z)
  for (let i = 0; i < S.crewFill.length; i++) {
    S.crewFill[i] += dt
    if (S.crewFill[i] >= BANDH.crewFillS) {
      S.crewFill[i] = 0
      S.chain.push(0)
    }
  }
  S.chain = S.chain.map((d) => d + BANDH.chainMs * dt)
  const arrived = S.chain.filter((d) => d >= gap).length
  S.chain = S.chain.filter((d) => d < gap)
  for (let i = 0; i < arrived; i++) {
    layIn(S)
    ev.placed++
  }
  // the ducks and the fry
  if (input.herd) {
    const n = Math.min(S.ducks.left, input.herd)
    S.ducks.left -= n
    S.ducks.saved += n
    ev.ducks = n
  }
  if (input.lift && near(S.gher, 6) && !S.fry.lifted && !S.fry.lost) {
    S.fry.hold += dt
    if (S.fry.hold >= BANDH.fryS) {
      S.fry.lifted = true
      ev.fry = true
    }
  }
  const wet = 1 - dryShare(S)
  if (wet > 0.3 && !S.fry.lifted) S.fry.lost = true
  if (wet > 0.45 && S.ducks.left) {
    S.ducks.drowned += S.ducks.left
    S.ducks.left = 0
  }
  if (S.t >= S.holdS) S.over = true
  return ev
}
function layIn(S: Breach) {
  S.sacks++
  if (S.second?.shown && S.second.area > 0 && S.sacks % 3 === 0)
    S.second.area = Math.max(0, S.second.area - BANDH.sack)
  else S.area = Math.max(0, S.area - BANDH.sack)
}
/** The morning report. win at 70% dry, a good night at 90%. Ducks and fry add to the score, never to the win. */
export function breachResult(S: Breach) {
  const dry = dryShare(S)
  return {
    dry: +dry.toFixed(3),
    won: dry >= BANDH.win,
    good: dry >= BANDH.good,
    sacks: S.sacks,
    ducks: S.ducks.saved,
    drowned: S.ducks.drowned,
    fry: S.fry.lifted,
    result: Math.min(1, dry / BANDH.good),
    closed: S.area <= 0.01,
  }
}
