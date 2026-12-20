import type { Site, Atlas } from './world'
import type { Job, Run, Stage } from './run'
import type { BoatKey } from '../tuning'
type Ctx = Pick<Run, 'seed' | 'jobIndex' | 'season' | 'siteId' | 'boat' | 'recent'> & { reroll?: number }
type Rng = ReturnType<typeof makeRng>
type Builder = { world: Atlas; ctx: Ctx; rng: Rng; loose: boolean; heat: number }
type Draft = {
  stages: Stage[]
  seats: number
  p: Record<string, unknown>
  people?: number
  timed?: boolean
  plain?: boolean
  boat?: BoatKey
  boatGiven?: BoatKey
  camp?: Site
  home?: Site
  stretch?: string
  hostages?: number
  soldiers?: number
  budget?: number
  extraDraught?: number
  extraM?: number
  flatM?: number
  slow?: number
  gentle?: boolean
  sea?: boolean
  wave?: number
}
// Endless job generator. Pure: same inputs, same three offers. No Three.js, no DOM, no Math.random, no Date.
import { makeRng } from './rng.js'
import {
  BOATS,
  HEAT,
  LIMITS,
  MEMORY,
  PACE,
  PAY,
  SCORE,
  SEASONS,
  SEA_LOAN,
  TRANSFER_MAX_FROM,
} from '../tuning'

/**
 * What the generator needs to know about the run.
 * @typedef {{seed:string, jobIndex:number, reroll?:number, season:keyof SEASONS, siteId:number, boat:keyof BOATS,
 *   recent:{stretches:string[],types:string[],sites:number[]}}} Ctx
 * @typedef {{kind:string, site?:number, x:number, z:number, radiusM:number, p?:Record<string,any>}} Stage
 * @typedef {{id:string, slot:number, type:string, stages:Stage[], legs:{from:number,to:number,m:number,depthM:number}[], totalM:number,
 *   need:{seats:number,waveM:number}, boat:{ok:boolean,hire:string[],loan:string|null,plan:string}, mods:string[], heat:number,
 *   timeLimitS:number|null, expectedS:number, cans:number, pay:number, score:number, danger:{shooters:number,aimWarnS:number,waveM:number},
 *   stretch?:string, p:Record<string,any>}} Job
 */

/** id: allowed job types, seasons, weight, heat cost. */
const MODIFIERS: Record<
  string,
  { w: number; cost: number; not?: string[]; only?: string[]; seasons?: string[] }
> = {
  night: { w: 3, cost: 0.35, not: ['race', 'relief'] },
  fog: { w: 3, cost: 0.5, seasons: ['dry'], not: ['race'] },
  squall: { w: 3, cost: 0.5, seasons: ['pre_monsoon', 'monsoon', 'cyclone'], not: ['sea_rescue', 'race'] },
  strong_current: { w: 3, cost: 0.3, seasons: ['monsoon', 'cyclone'], not: ['sea_rescue'] },
  hyacinth: { w: 2, cost: 0.25, seasons: ['monsoon', 'cyclone', 'dry'], not: ['sea_rescue', 'race'] },
  heavy_traffic: { w: 3, cost: 0.4, not: ['sea_rescue', 'race'] },
  net_season: { w: 2, cost: 0.3, seasons: ['monsoon', 'cyclone', 'dry'], not: ['race'] },
  low_water: { w: 3, cost: 0.35, seasons: ['dry'], not: ['sea_rescue', 'race'] },
  short_fuel: { w: 2, cost: 0.3, not: ['race', 'sea_rescue'] },
  rough_engine: { w: 1, cost: 0.35, not: ['race', 'patient', 'sea_rescue', 'hostage_rescue'] },
  patrol_alert: { w: 4, cost: 0.6, only: ['hostage_rescue'] },
  split_hostages: { w: 3, cost: 0.6, only: ['hostage_rescue'] },
  decoy_camp: { w: 3, cost: 0.45, only: ['hostage_rescue'] },
  gang_boats: { w: 4, cost: 0.5, only: ['hostage_rescue'] },
  wounded: { w: 3, cost: 0.3, only: ['hostage_rescue', 'sea_rescue'] },
  storm_rising: { w: 4, cost: 0.6, only: ['sea_rescue'] },
  dark_soon: { w: 4, cost: 0.4, only: ['sea_rescue'] },
  second_raft: { w: 3, cost: 0.5, only: ['sea_rescue'] },
}
const CLASH = [
  ['night', 'dark_soon'],
  ['fog', 'squall'],
  ['split_hostages', 'decoy_camp'],
  ['fog', 'night'],
  ['low_water', 'strong_current'],
]

/** Job kinds: slot they may fill, weight, base heat, first job index. */
const TYPES: Record<
  string,
  { w: number; base: number; from: number; big?: boolean; build: (b: Builder) => Draft | null }
> = {
  passengers: { w: 5, base: 0.3, from: 0, build: passengers },
  cargo: { w: 4, base: 0.4, from: 0, build: cargo },
  tow: { w: 2, base: 0.6, from: 1, build: tow },
  patient: { w: 3, base: 0.7, from: 1, build: patient },
  fish_run: { w: 3, base: 0.6, from: 1, build: fishRun },
  relief: { w: 3, base: 0.7, from: 2, build: relief },
  race: { w: 1.5, base: 0.6, from: 3, build: race },
  sea_rescue: { w: 5, base: 1.1, from: 1, build: seaRescue, big: true },
  hostage_rescue: { w: 6, base: 1.2, from: 1, build: hostageRescue, big: true },
}

/** Heat for this job index, with a quieter job every few jobs. */
export function heatAt(n: number) {
  return HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)
}

/**
 * Three offers for the dock the player is at. Always returns three, always playable.
 * Slot 0 never costs a hire: it fits the boat the player is in, or the ghat lends a dingi where the water is too shallow. Slot 2 is a rescue whenever one can be built.
 * @param {ReturnType<import('./world.js').makeWorld>} world @param {Ctx} ctx @returns {Job[]}
 */
export function makeOffers(world: Atlas, ctx: Ctx): Job[] {
  const base = `${ctx.seed}:${ctx.jobIndex}:${ctx.siteId}:${ctx.reroll || 0}`
  const heat = heatAt(ctx.jobIndex)
  const out: Job[] = []
  const used = new Set()
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`)
      // after a few failed tries, widen: allow recently seen types, then any type
      const loose = t > 14
      const type = rng.weighted(Object.keys(TYPES), (k) => {
        const T = TYPES[k]
        if (ctx.jobIndex < T.from || used.has(k)) return 0
        if (slot === 0 && T.big) return 0
        if (slot === 2 && !T.big && t < 24) return 0
        if (slot === 1 && T.big && !loose) return T.w * 0.25
        return T.w * (ctx.recent.types.includes(k) ? (loose ? 0.6 : T.big ? 0.5 : 0.12) : 1)
      })
      if (!type) continue
      const draft = TYPES[type].build({ world, ctx, rng, loose, heat: heat * HEAT.offers[slot] })
      if (draft) job = finish(world, ctx, rng, type, draft, heat * HEAT.offers[slot], slot, base)
      if (job && slot === 0 && !job.boat.ok) job = null
    }
    if (!job) job = fallback(world, ctx, base, slot, heat * HEAT.offers[slot], out)
    used.add(job.type)
    out.push(job)
  }
  return out
}

/** Last resort so a remote ghat is never empty: carry people to the nearest dock the boat can reach. */
function fallback(world: Atlas, ctx: Ctx, base: string, slot: number, heat: number, taken: Job[]): Job {
  const here = world.sites[ctx.siteId]
  const tried = new Set(taken.flatMap((j) => j.stages.map((s) => s.site)))
  for (const pass of [0, 1, 2])
    for (const boat of [ctx.boat, 'dingi'] as const) {
      for (const l of world.linksFrom(here)) {
        if (
          !world.isDock(l.to) ||
          (pass < 1 && tried.has(l.to.id)) ||
          (pass < 2 && l.to.country !== here.country)
        )
          continue
        if (
          !world.deepEnough(l.depthM, BOATS[boat].draughtM, ctx.season) &&
          !(pass === 2 && boat === 'dingi')
        )
          continue
        const rng = makeRng(`${base}:${slot}:last`)
        const type = slot === 1 ? 'cargo' : 'passengers'
        const d =
          type === 'cargo'
            ? {
                stages: [at(here, 'load'), at(l.to, 'deliver')],
                seats: 1,
                p: { cargo: 'rice', load: '2 t', to: l.to.en },
              }
            : {
                stages: [at(here, 'board', { n: 2, who: 'people' }), at(l.to, 'deliver')],
                seats: 3,
                people: 2,
                p: { people: 2, to: l.to.en },
              }
        const j = finish(world, ctx, rng, type, { ...d, plain: true, boat }, heat, slot, base)
        if (j) return j
      }
    }
  throw new Error(`no job at all from ${here.key}`) // the batch test proves this never happens
}

// ---------------------------------------------------------------- building blocks
const at = (s: Site, kind: string, p: Partial<Stage['p']> = {}, radiusM = 14): Stage => ({
  kind,
  site: s.id,
  x: s.x,
  z: s.z,
  radiusM,
  p: { at: s.en, ...p },
})
const speed = (b: BoatKey) => BOATS[b].cruise * PACE.averageOfCruise

/** Docks between min and max metres by water that this boat can reach. Avoids recent ones. */
function docks(
  { world, ctx, loose }: Builder,
  from: Site,
  lo: number,
  hi: number,
  test: (s: Site) => boolean = () => true,
) {
  const draught = BOATS[ctx.boat].draughtM
  return world
    .linksFrom(from)
    .filter(
      (l) =>
        world.isDock(l.to) &&
        l.m >= lo &&
        l.m <= hi &&
        l.to.country === from.country &&
        world.deepEnough(l.depthM, draught, ctx.season) &&
        (loose || !ctx.recent.sites.includes(l.to.id)) &&
        test(l.to),
    )
}
/** How far one leg may be so the whole job stays short enough for the boat the player has. */
const reach = (ctx: Ctx, share = 1, cap = 9000) => Math.min(cap, speed(ctx.boat) * PACE.maxJobS * 0.8 * share)

function passengers(b: Builder): Draft | null {
  const here = b.world.sites[b.ctx.siteId]
  const l = b.rng.weighted(docks(b, here, PACE.minLegM, reach(b.ctx)), (q) => (q.to.type === 'place' ? 2 : 1))
  if (!l) return null
  const n = b.rng.int(2, Math.max(2, Math.min(BOATS[b.ctx.boat].seats - 1, 24)))
  return {
    stages: [at(here, 'board', { n, who: 'people' }), at(l.to, 'deliver')],
    seats: n + 1,
    people: n,
    timed: b.rng.chance(0.35),
    p: { people: n, to: l.to.en },
  }
}
function cargo(b: Builder): Draft | null {
  const here = b.world.sites[b.ctx.siteId]
  const l = b.rng.weighted(docks(b, here, 1200, reach(b.ctx)), (q) => (q.to.type === 'place' ? 2 : 1))
  if (!l) return null
  const kinds = ['rice', 'jute', 'cement', 'bricks', 'timber', 'salt', 'furniture', 'books'].concat(
    b.ctx.season === 'monsoon' ? ['guava'] : [],
    b.ctx.boat === 'bulkhead' ? ['sand', 'sand'] : [],
  )
  const c = b.rng.pick(kinds)
  const t = BOATS[b.ctx.boat].cargoT ? b.rng.int(8, 20) * 10 : b.rng.int(1, 4)
  return {
    stages: [at(here, 'load'), at(l.to, 'deliver')],
    seats: 1,
    extraDraught: 0.1,
    timed: c === 'guava',
    p: { cargo: c, load: `${t} t of ${c}`, to: l.to.en },
  }
}
function patient(b: Builder): Draft | null {
  const here = b.world.sites[b.ctx.siteId]
  const l = b.rng.weighted(
    docks(b, here, 1200, reach(b.ctx, 0.9), (s) => s.type === 'place'),
    () => 1,
  )
  if (!l) return null
  const n = b.rng.int(1, 2)
  return {
    stages: [at(here, 'board', { n, who: 'patient' }), at(l.to, 'deliver')],
    seats: n + 1,
    people: n,
    timed: true,
    gentle: true,
    p: { people: n, to: l.to.en },
  }
}
function fishRun(b: Builder): Draft | null {
  const here = b.world.sites[b.ctx.siteId]
  const l = b.rng.weighted(
    docks(b, here, 1800, reach(b.ctx, 0.95), (s) => s.type === 'place'),
    (q) => (q.to.kind === 'port' || q.to.kind === 'market' ? 3 : 1),
  )
  if (!l) return null
  return { stages: [at(here, 'load'), at(l.to, 'deliver')], seats: 1, timed: true, p: { to: l.to.en } }
}
function tow(b: Builder): Draft | null {
  const here = b.world.sites[b.ctx.siteId]
  const l = b.rng.weighted(docks(b, here, 900, reach(b.ctx, 0.5)), () => 1)
  if (!l) return null
  return {
    stages: [at(l.to, 'reach'), at(l.to, 'attach', {}, 10), at(here, 'deliver')],
    seats: 1,
    slow: 0.6,
    people: b.rng.int(1, 5),
    p: { to: here.en },
  }
}
function relief(b: Builder): Draft | null {
  if (b.ctx.season === 'dry') return null
  const here = b.world.sites[b.ctx.siteId]
  const n = b.rng.int(2, 4)
  const stages = [at(here, 'load')]
  let cur = here
  let left = reach(b.ctx, 1.1, 12000)
  const seen = new Set([here.id])
  for (let i = 0; i < n; i++) {
    const l = b.rng.weighted(docks({ ...b, loose: true }, cur, 700, Math.min(3800, left)), (q) =>
      seen.has(q.to.id) ? 0 : q.to.kind === 'island' || q.to.type === 'ghat' ? 2 : 1,
    )
    if (!l) break
    stages.push(at(l.to, 'deliver', { part: i + 1 }))
    seen.add(l.to.id)
    left -= l.m
    cur = l.to
  }
  if (stages.length < 3) return null
  return {
    stages,
    seats: 1,
    extraDraught: 0.05,
    people: 6 * (stages.length - 1),
    p: { stops: stages.length - 1 },
  }
}
function race(b: Builder): Draft | null {
  if (b.ctx.season !== 'monsoon' && b.ctx.season !== 'cyclone') return null
  const here = b.world.sites[b.ctx.siteId]
  if (here.country !== 'BD' || here.type !== 'place') return null
  const g = b.rng.int(6, 12)
  return {
    stages: [{ ...at(here, 'gates', { n: g }), radiusM: 700 }],
    seats: 1,
    boatGiven: 'baich_boat',
    flatM: 900 + g * 60,
    timed: false,
    p: { at: here.en, gates: g, rivals: b.rng.int(2, 4) },
  }
}

/** Crew stranded in the Bay. No gunfire here: the sea is the threat. */
function seaRescue(b: Builder): Draft | null {
  const { world, ctx, rng } = b
  const here = world.sites[ctx.siteId]
  if (here.country !== 'BD') return null
  const boat = BOATS[ctx.boat].sea ? ctx.boat : SEA_LOAN
  const maxOut = BOATS[boat].cruise * PACE.seaAverageOfCruise * 420
  // staging docks: on the coast, with a distress zone in range and a way home
  const outs = []
  for (const s of world.sites) {
    if (s.type !== 'place' || s.country !== 'BD') continue
    for (const l of world.linksFrom(s))
      if (
        l.to.type === 'sea' &&
        l.m >= 900 &&
        l.m <= maxOut &&
        world.deepEnough(l.depthM, BOATS[boat].draughtM, ctx.season)
      )
        outs.push({ from: s, l })
  }
  const near = world.leg.bind(world)
  const pick = rng.weighted(outs, (o) => {
    const d = o.from.id === here.id ? 0 : (near(here, o.from)?.m ?? 1e9)
    return (
      (d < 3000 ? 6 : d < TRANSFER_MAX_FROM ? 3 : 0.5) *
      (ctx.recent.sites.includes(o.l.to.id) ? 0.05 : 1) *
      (b.loose ? 1 : 0.4 + o.l.to.exposure!)
    )
  })
  if (!pick) return null
  const sea = pick.l.to
  const cause = rng.pick(['engine', 'capsized', 'leaking', 'rudder', 'cargo_ship'])
  const crew = Math.min(BOATS[boat].seats - 1, cause === 'cargo_ship' ? rng.int(7, 12) : rng.int(3, 8))
  const cap = BOATS[boat].waveM * LIMITS.waveShareOfBoat
  const waveM = Math.min(
    cap,
    (0.9 + 0.62 * b.heat) * (0.45 + 0.55 * sea.exposure!) * SEASONS[ctx.season].wave,
  )
  const searchM = Math.round(Math.min(900, 260 + 130 * b.heat))
  const turn = rng.range(0, Math.PI * 2)
  const off = rng.range(0.35, 0.85) * searchM
  const raft = { x: Math.round(sea.x + Math.cos(turn) * off), z: Math.round(sea.z + Math.sin(turn) * off) }
  const home = nearestDock(world, sea, ctx, boat, (s) => s.type === 'place') || {
    to: pick.from,
    m: pick.l.m,
    depthM: pick.l.depthM,
  }
  const st: Stage[] = []
  if (pick.from.id !== here.id) st.push(at(pick.from, 'transfer'))
  st.push(
    { kind: 'search', site: sea.id, x: sea.x, z: sea.z, radiusM: searchM, p: { flareEveryS: 14 } },
    { kind: 'alongside', site: sea.id, ...raft, radiusM: 9, p: { n: crew, maxMps: 2.8 } },
    at(home.to, 'deliver'),
  )
  return {
    stages: st,
    seats: crew + 1,
    people: crew,
    wave: waveM,
    sea: true,
    boat,
    timed: true,
    extraM: searchM,
    p: {
      crew,
      cause,
      waveM,
      where:
        pick.from.en === home.to.en ? `off ${pick.from.en}` : `between ${pick.from.en} and ${home.to.en}`,
      offshoreKm: Math.round(sea.offshoreM! / 100),
    },
  }
}

function nearestDock(world: Atlas, from: Site, ctx: Ctx, boat: BoatKey, test: (s: Site) => boolean) {
  return (
    world
      .linksFrom(from)
      .find(
        (l) =>
          world.isDock(l.to) &&
          l.to.country === 'BD' &&
          test(l.to) &&
          world.deepEnough(l.depthM, BOATS[boat].draughtM, ctx.season),
      ) || null
  )
}

/** Collect soldiers at ghats on the way, reach a gang camp near a border, hold the jetty, get everyone home. */
function hostageRescue(b: Builder): Draft | null {
  const { world, ctx, rng, heat } = b
  const here = world.sites[ctx.siteId]
  if (here.country !== 'BD') return null
  const recent = ctx.recent.stretches
  const camps = world.sites.filter((s) => s.type === 'hideout')
  const near = new Map(
    world
      .linksFrom(here)
      .filter((l) => l.to.type === 'hideout')
      .map((l) => [l.to.stretch, 1] as const)
      .reverse(),
  )
  // 1. which border: every stretch comes round, none of the last few repeat, close ones are a little likelier
  const stretch = rng.weighted(Object.keys(world.stretches), (k) =>
    recent.slice(0, b.loose ? 2 : MEMORY.stretches).includes(k)
      ? 0
      : (near.has(k) ? 1.7 : 1) *
        (recent.includes(k) ? 0.5 : 1) *
        Math.min(1, camps.filter((c) => c.stretch === k).length / 6 + 0.25),
  )
  if (!stretch) return null
  const boat =
    BOATS[ctx.boat].seats >= 6 && BOATS[ctx.boat].top >= 6 && BOATS[ctx.boat].draughtM <= 0.6
      ? ctx.boat
      : 'engine_nouka'
  const B = BOATS[boat]
  const camp = rng.pick(camps.filter((s) => s.stretch === stretch))
  if (!camp) return null
  // 2. where to start: here if it is close, otherwise a staging ghat the army ferry takes you to
  const maxRun = speed(boat) * 520
  const ok = (l: { depthM: number }) => world.deepEnough(l.depthM, B.draughtM, ctx.season)
  const ins = world
    .linksFrom(camp)
    .filter((l) => world.isDock(l.to) && l.to.country === 'BD' && ok(l) && l.m <= maxRun)
  const here2 = ins.find((l) => l.to.id === here.id)
  let start = null
  if (here2 && here2.m >= 1500) start = here2
  else
    start =
      rng.weighted(
        ins.filter((l) => l.m >= 1500 && l.to.id !== here.id),
        (l) => (l.to.type === 'place' ? 2 : 1) * (l.to.fuel === true ? 2 : 1),
      ) || ins.filter((l) => l.to.id !== here.id).at(-1)
  if (!start) return null
  // 3. muster ghats that lie on the way, not behind you
  const want = heat < 1.6 ? 1 : heat < 2.8 ? rng.int(1, 2) : rng.int(2, 3)
  const musters = []
  const onWay = world
    .linksFrom(start.to)
    .filter((l) => world.isDock(l.to) && l.to.country === 'BD' && ok(l))
    .map((l) => {
      const c = world.leg(l.to, camp)
      return c && ok(c) ? { s: l.to, a: l.m, b: c.m, depthM: Math.min(l.depthM, c.depthM) } : null
    })
    .filter(
      (q): q is NonNullable<typeof q> =>
        !!q && q.b < start.m * 0.97 && q.a + q.b <= start.m * 1.35 + 300 && q.b > 500,
    )
    .sort((p, q) => p.a - q.a)
  let last = start.to,
    budget = maxRun * 1.25
  for (const q of rng
    .shuffle(onWay)
    .slice(0, want - 1)
    .sort((p, r) => p.a - r.a)) {
    const leg = world.leg(last, q.s)
    if (leg && ok(leg)) {
      musters.push(q.s)
      last = q.s
    }
  }
  // 4. how many people: soldiers and hostages must fit in this boat
  const room = B.seats - 1
  const hostages = Math.max(2, Math.min(Math.floor(room * 0.5), rng.int(2, 2 + Math.round(heat))))
  const soldiers = Math.max(2, Math.min(room - hostages, rng.int(2, 3 + Math.round(heat))))
  const points = [start.to, ...musters]
  const share = points.map(
    (_, i) => Math.floor(soldiers / points.length) + (i < soldiers % points.length ? 1 : 0),
  )
  const st: Stage[] = []
  if (start.to.id !== here.id) st.push(at(start.to, 'transfer'))
  points.forEach((s, i) => {
    if (share[i] > 0) st.push(at(s, 'board', { n: share[i], who: 'soldiers' }))
  })
  const home = nearestDock(world, camp, ctx, boat, (s) => s.type === 'place' || s.type === 'ghat') || start
  return {
    stages: st,
    camp,
    hostages,
    soldiers,
    boat,
    seats: 1 + soldiers + hostages,
    people: hostages,
    home: home.to,
    stretch,
    timed: false,
    budget,
    p: {
      hostages,
      soldiers,
      musters: points.length,
      stretch: world.stretches[stretch],
      across: camp.across,
      borderM: camp.borderM,
    },
  }
}

// ---------------------------------------------------------------- modifiers, checks, numbers
function pickMods(ctx: Ctx, rng: Rng, type: string, room: number, heat: number, plain?: boolean) {
  if (plain) return []
  const out: string[] = []
  let left = room
  const max = Math.min(HEAT.maxModifiers, heat < 1.2 ? 1 : heat < 2.2 ? 2 : 3)
  while (out.length < max) {
    const m = rng.weighted(Object.keys(MODIFIERS), (k) => {
      const M = MODIFIERS[k]
      if (
        out.includes(k) ||
        M.cost > left ||
        (M.only && !M.only.includes(type)) ||
        (M.not && M.not.includes(type)) ||
        (M.seasons && !M.seasons.includes(ctx.season))
      )
        return 0
      if (CLASH.some(([a, b]) => (a === k && out.includes(b)) || (b === k && out.includes(a)))) return 0
      return M.w
    })
    if (!m || (out.length && rng.chance(0.3))) break
    out.push(m)
    left -= MODIFIERS[m].cost
  }
  return out
}

/** Turns a draft into a job, or null if it breaks any rule. */
function finish(
  world: Atlas,
  ctx: Ctx,
  rng: Rng,
  type: string,
  d: Draft,
  heat: number,
  slot: number,
  base: string,
): Job | null {
  let mods = pickMods(ctx, rng, type, Math.max(0, heat - TYPES[type].base * 0.6), heat, d.plain)
  const boatId = d.boatGiven ? null : d.boat || ctx.boat
  const B = boatId
    ? BOATS[boatId]
    : { seats: 1, top: 6, cruise: 6, draughtM: 0.3, rangeM: Infinity, waveM: 0.6 }
  const stages = d.stages.slice()
  if (type === 'hostage_rescue') {
    // the camp, and a second camp on the same stretch for the split and decoy twists
    const twist = mods.find((m) => m === 'split_hostages' || m === 'decoy_camp')
    let second = null
    if (twist)
      second = world
        .linksFrom(d.camp!)
        .find(
          (l) =>
            l.to.type === 'hideout' &&
            l.to.stretch === d.stretch &&
            l.m > 350 &&
            l.m < 2600 &&
            world.deepEnough(l.depthM, B.draughtM, ctx.season),
        )
    if (twist && !second) mods = mods.filter((m) => m !== twist)
    const camps = second ? [second.to, d.camp!] : [d.camp!]
    const first = world.leg(world.sites[stages.at(-1)!.site], camps[0])
    if (second && (!first || !world.deepEnough(first.depthM, B.draughtM, ctx.season))) {
      mods = mods.filter((m) => m !== twist)
      camps.splice(0, 1)
    }
    const shootersNow = Math.min(LIMITS.shooters, 1 + Math.floor(heat / 1.1))
    const n1 = camps.length === 2 && twist === 'split_hostages' ? Math.ceil(d.hostages! / 2) : 0
    camps.forEach((c, i) => {
      const lastCamp = i === camps.length - 1
      const n = lastCamp ? d.hostages! - n1 : n1
      stages.push({ ...at(c, 'reach', { stretch: d.stretch }), radiusM: 40 })
      stages.push({
        ...at(c, 'hold', {
          n,
          secondsEach: Math.max(5, 9 - heat * 0.5),
          shooters: n ? shootersNow : 1,
          empty: n === 0,
        }),
        radiusM: 12,
      })
    })
    stages.push({
      kind: 'escape',
      site: d.camp!.id,
      x: d.camp!.x,
      z: d.camp!.z,
      radiusM: 420,
      p: { chase: mods.includes('gang_boats') ? Math.min(3, 1 + Math.floor(heat / 1.8)) : 0 },
    })
    stages.push(at(d.home!, 'deliver'))
  }
  // legs between distinct sites, after any ferry transfer
  const pts = []
  const start = stages[0].kind === 'transfer' ? stages[0].site : ctx.siteId
  pts.push(start)
  for (const s of stages) if (s.site !== pts.at(-1)) pts.push(s.site)
  const legs: Job['legs'] = []
  let shallow = false
  for (let i = 1; i < pts.length; i++) {
    const a = world.sites[pts[i - 1]],
      c = world.sites[pts[i]]
    const l = world.leg(a, c)
    if (!l) return null
    if (boatId && !world.deepEnough(l.depthM, B.draughtM + (d.extraDraught || 0), ctx.season)) {
      if (!d.plain) return null
      shallow = true
    }
    legs.push({ from: a.id, to: c.id, m: l.m, depthM: l.depthM })
  }
  const totalM = legs.reduce((s, l) => s + l.m, 0) + (d.extraM || 0) + (d.flatM || 0)
  // time
  const v = d.sea ? B.cruise * PACE.seaAverageOfCruise : B.cruise * PACE.averageOfCruise
  let t = 0
  legs.forEach((l, i) => {
    t += l.m / (v * (d.slow && i === legs.length - 1 ? d.slow : 1))
  })
  t += ((d.extraM || 0) + (d.flatM || 0)) / v
  for (const s of stages)
    t +=
      (PACE.dwellS[s.kind as keyof typeof PACE.dwellS] || 0) +
      (s.kind === 'hold' ? (s.p.n || 0) * s.p.secondsEach! - 20 : 0)
  if (mods.includes('fog') || mods.includes('night')) t *= 1.12
  if (mods.includes('strong_current')) t *= 1.08
  if (mods.includes('low_water') || mods.includes('hyacinth')) t *= 1.06
  if (d.gentle || mods.includes('wounded')) t *= 1.12
  const maxS = type === 'hostage_rescue' || type === 'sea_rescue' ? PACE.maxRescueS : PACE.maxJobS
  if (t > maxS && !d.plain) return null
  const timed = d.timed || mods.includes('dark_soon')
  const k = Math.min(1, Math.max(0, (heat - 0.6) / 4))
  const slack = LIMITS.slackMax + (LIMITS.slackMin - LIMITS.slackMax) * k
  // fuel: leave with a full tank, refill only where the map says so
  let cans = 0
  if (boatId && Number.isFinite(B.rangeM)) {
    const reserve = B.rangeM * (d.sea ? LIMITS.seaFuelReserve : LIMITS.fuelReserve)
    const fits = (extra: number) => {
      let left = B.rangeM + extra * LIMITS.fuelCanM
      for (const [i, l] of legs.entries()) {
        left -= l.m * (d.slow && i === legs.length - 1 ? 1.3 : 1)
        if (i === 0) left -= d.extraM || 0
        if (left < reserve) return false
        if (world.sites[l.to].fuel === true && !mods.includes('short_fuel')) left = B.rangeM
      }
      return true
    }
    while (cans <= LIMITS.maxCans && !fits(cans)) cans++
    if (cans > LIMITS.maxCans) return null
  }
  // seats and waves
  if (boatId && d.seats > B.seats) return null
  let waveM = d.wave || 0
  if (mods.includes('storm_rising')) waveM *= 1.2
  if (boatId) waveM = Math.min(waveM, B.waveM * LIMITS.waveShareOfBoat)
  const need = { seats: d.seats, waveM: +waveM.toFixed(2) }
  // which boat: the one you are in, one you can hire here, or one lent for the job
  const fitsBoat = (id: BoatKey) => {
    const q = BOATS[id]
    return (
      q.seats >= need.seats &&
      q.waveM >= need.waveM &&
      (!d.sea || !!q.sea) &&
      legs.every((l) => world.deepEnough(l.depthM, q.draughtM + (d.extraDraught || 0), ctx.season) || shallow)
    )
  }
  const okNow = d.boatGiven
    ? true
    : fitsBoat(ctx.boat) &&
      (d.boat === undefined || d.boat === ctx.boat || BOATS[ctx.boat].cruise >= B.cruise) &&
      BOATS[ctx.boat].rangeM >= B.rangeM * 0.75
  const here = world.sites[ctx.siteId]
  const hire = here.boats
    ? (Object.keys(BOATS) as BoatKey[]).filter(
        (id) =>
          id !== ctx.boat &&
          BOATS[id].unlock <= ctx.jobIndex &&
          BOATS[id].cruise >= B.cruise * 0.8 &&
          BOATS[id].rangeM >= B.rangeM * 0.75 &&
          fitsBoat(id),
      )
    : []
  const loan = d.boatGiven || (okNow ? null : boatId)
  const shooters =
    type === 'hostage_rescue'
      ? Math.max(...stages.filter((s) => s.kind === 'hold').map((s) => s.p.shooters!)) +
        (mods.includes('patrol_alert') ? 1 : 0)
      : 0
  const people = d.people || 0
  const cost = mods.reduce((s, m) => s + MODIFIERS[m].cost, 0)
  const real = totalM / 100
  const h = TYPES[type].base + cost
  const p = { ...d.p }
  if (type === 'patient') p.night = mods.includes('night')
  if (type === 'sea_rescue') p.waveM = need.waveM
  const job: Job = {
    id: `${base}:${slot}`,
    slot,
    type,
    stages,
    legs,
    totalM: Math.round(totalM),
    need,
    boat: { ok: okNow, hire, loan, plan: d.boatGiven || boatId! },
    mods,
    heat: +h.toFixed(2),
    expectedS: Math.round(t),
    timeLimitS: timed ? Math.round((t * slack) / 5) * 5 : null,
    cans,
    pay:
      Math.round(
        ((real * PAY.perRealKm + people * (TYPES[type].big ? PAY.rescuePerson : PAY.perPerson)) *
          (1 + PAY.heatBonus * h)) /
          PAY.round,
      ) * PAY.round,
    score: Math.round(((t / 60) * SCORE.jobPerMinute * (1 + SCORE.heatBonus * h)) / 5) * 5,
    danger: {
      shooters: Math.min(LIMITS.shooters, shooters),
      aimWarnS: +Math.max(LIMITS.aimWarnS, 0.95 - 0.07 * heat).toFixed(2),
      waveM: need.waveM,
    },
    p,
  }
  if (d.stretch) job.stretch = d.stretch
  if (people) job.people = people
  return job
}
export const _types = TYPES,
  _mods = MODIFIERS
