import type { Run, Site, Job, Build } from './types'
// Endless jobs at the port. Pure: the same inputs always give the same three offers. No Three.js, no DOM, no Math.random, no Date.
// Seed + job number + place + slot + reroll decides everything, so a resumed run, or a friend typing the same seed, meets the same jobs.
import { makeRng } from './rng'
import { HEAT, LIMITS, MEMORY, PACE, PAY, SCORE, TICKETS, CLOCK, SAMPAN } from '../tuning'
import { nextHigh, seasonAt, clockAt } from './clock'
import { metres } from './sites'

/** id: weight, heat cost, and optionally only / not (job types) and seasons. */
export const TWISTS: Record<
  string,
  { w: number; cost: number; only?: string[]; seasons?: string[]; not?: string[] }
> = {
  night: { w: 3, cost: 0.25 },
  rain: { w: 4, cost: 0.35, seasons: ['monsoon', 'spring'] },
  wind: {
    w: 3,
    cost: 0.45,
    seasons: ['spring', 'monsoon', 'autumn'],
    only: ['hook', 'turnround', 'lighter'],
  },
  fog: { w: 3, cost: 0.4, seasons: ['winter'], only: ['lighter', 'sampan'] },
  full: { w: 4, cost: 0.4, only: ['stack', 'rail'] }, // the yard is full: stack five high
  reefer: { w: 3, cost: 0.3, only: ['stack', 'haul'] }, // boxes that must go back on power
  hold: { w: 3, cost: 0.3, only: ['stack'] }, // more boxes on customs hold than usual
  waterlog: { w: 4, cost: 0.35, seasons: ['monsoon'], only: ['deliver'] }, // the road floods at high water
  checkpoint: { w: 3, cost: 0.2, only: ['deliver'] }, // a long look at the gate
  rush: { w: 3, cost: 0.5, not: ['signal', 'sampan'] }, // the cut-off is earlier
  short: { w: 3, cost: 0.4, only: ['turnround', 'lash'] }, // one of the gang did not come
  springtide: { w: 3, cost: 0.35, only: ['lighter', 'sampan'] }, // strong current, high and low
  wake: { w: 3, cost: 0.3, only: ['sampan'] }, // a lighter passing close
}
const CLASH = [
  ['fog', 'wind'],
  ['rain', 'fog'],
  ['rush', 'short'],
]

/** from: first job number it may appear at. needs: the ticket. big: kept for the bold slot. dwell: seconds of work beyond travel. */
export const TYPES: Record<
  string,
  {
    w: number
    from: number
    needs: string
    big?: boolean
    seasons?: string[]
    dwell: number
    build: (b: Build) => any
  }
> = {
  lash: { w: 6, from: 0, needs: 'trailer', dwell: 230, build: lash },
  haul: { w: 6, from: 0, needs: 'trailer', dwell: 250, build: haul },
  sampan: { w: 3, from: 0, needs: 'trailer', dwell: 0, build: sampan },
  deliver: { w: 5, from: 1, needs: 'trailer', dwell: 120, build: deliver },
  stack: { w: 7, from: 2, needs: 'yard', dwell: 0, build: stack },
  rail: { w: 3, from: 4, needs: 'yard', dwell: 0, build: rail },
  hook: { w: 7, from: 3, needs: 'crane', dwell: 0, build: hook },
  lighter: { w: 5, from: 4, needs: 'lighter', dwell: 0, build: lighter },
  turnround: { w: 7, from: 2, needs: 'crane', big: true, dwell: 0, build: turnround },
  signal: {
    w: 5,
    from: 4,
    needs: 'trailer',
    big: true,
    dwell: 0,
    seasons: ['spring', 'autumn', 'monsoon'],
    build: signal,
  },
}

export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)
const has = (ctx: Run, t: string) => ctx.tickets.includes(t)

/** Three offers for where the player is. Always three, always playable. ctx: { seed, jobIndex, siteId, reroll, recent, season (start), tickets, min, phase } */
export function makeOffers(sites: Site[], ctx: Run) {
  const base = `${ctx.seed}:${ctx.jobIndex}:${ctx.siteId}:${ctx.reroll || 0}`,
    heat = heatAt(ctx.jobIndex),
    out: Job[] = [],
    used = new Set(),
    season = seasonAt(ctx.season, ctx.jobIndex)
  if (ctx.jobIndex === 0 && !ctx.reroll && sites[ctx.siteId].key === 'gate') return first(sites, ctx, base)
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14
      const type = rng.weighted(Object.keys(TYPES), (k: any) => {
        const T = TYPES[k]
        if (
          ctx.jobIndex < T.from ||
          used.has(k) ||
          (T.seasons && !T.seasons.includes(season)) ||
          (k === 'signal' && ctx.storms === false)
        )
          return 0
        if (slot < 2 && T.big) return 0
        if (slot === 2 && !T.big && t < 24 && ctx.jobIndex > 1) return 0
        const own = has(ctx, T.needs),
          tryout = !own && slot === 2 && T.needs !== 'trailer'
        if (!own && !tryout) return 0
        return T.w * (ctx.recent.types.includes(k) && !loose ? 0.3 : 1) * (tryout && !T.big ? 0.6 : 1)
      })
      const draft =
        type && TYPES[type].build({ sites, ctx, rng, loose, here: sites[ctx.siteId], heat, season })
      if (draft) job = finish(ctx, rng, type, draft, heat * HEAT.offers[slot], slot, base, season)
    }
    job ||= fallback(sites, ctx, base, slot, heat * HEAT.offers[slot], season)
    used.add(job.type)
    out.push(job)
  }
  return out
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if it cannot be made from here
const st = (s: Site, kind: string, p = {}, at: number[] | null = null, radiusM = 12) => ({
  kind,
  site: s.id,
  port: ['berth', 'rail', 'gate'].includes(s.kind),
  x: at ? at[0] : s.board[0],
  z: at ? at[1] : s.board[1],
  radiusM,
  p: { at: s.name, ...p },
})
const near = (b: Build, list: Site[], w = 1) =>
  b.rng.weighted(
    list,
    (s: any) =>
      (w / (1 + metres(b.sites, b.here.id, s.id) / 1500)) *
      (b.ctx.recent.sites.includes(s.id) && !b.loose ? 0.25 : 1),
  )
const mid = (q: any) => [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]
const ride = (b: Pick<Build, 'sites' | 'here'>, s: Site) => metres(b.sites, b.here.id, s.id)
/** A berth with a ship of the right kind on it. */
function berthOf(b: Build, term: Site, kind?: string) {
  const list = term.berths.filter((q: any) => !kind || q.kind === kind)
  return list.length ? b.rng.pick(list) : null
}
const shipName = (rng: ReturnType<typeof makeRng>) =>
  'MV ' +
  rng.pick(['Sea', 'Coral', 'Blue', 'Teak', 'Bay', 'Ocean', 'Monsoon', 'Silver', 'Golden', 'Kingfisher']) +
  ' ' +
  rng.pick(['Lotus', 'Mynah', 'Pearl', 'Gull', 'Wind', 'Crest', 'Heron', 'Spirit', 'Dawn', 'Harvest'])
const FROM = ['Colombo', 'Singapore', 'Port Klang', 'Tanjung Pelepas', 'Kolkata', 'Yangon']

function lash(b: Build) {
  const term = near(
    b,
    b.sites.filter((s: any) => s.kind === 'berth'),
  )
  if (!term) return null
  const q = berthOf(b, term)
  if (!q) return null
  const ship = shipName(b.rng)
  return {
    stages: [
      st(term, 'go', { berth: q.id }, mid(q), 16),
      st(term, 'lash', { berth: q.id, ship }, mid(q), 60),
    ],
    metres: ride(b, term),
    ship: true,
    p: { berth: q.id, term: term.key, ship },
  }
}
function haul(b: Build) {
  const term = near(
    b,
    b.sites.filter((s: any) => s.kind === 'berth'),
  )
  if (!term) return null
  const q = berthOf(b, term),
    k = b.rng.pick(term.blocks)
  if (!q || !k) return null
  const n = b.rng.int(4, 6 + Math.floor(b.heat))
  return {
    stages: [
      st(term, 'go', { berth: q.id }, mid(q), 16),
      st(term, 'haul', { berth: q.id, block: k.id, n }, mid(q), 400),
    ],
    metres: ride(b, term),
    dwell: Math.round((n * 2 * 220) / (PACE.truck * PACE.average) + n * 24),
    moves: n,
    ship: true,
    p: { berth: q.id, block: k.id, n, term: term.key, ship: shipName(b.rng) },
  }
}
function sampan(b: Build) {
  const g = near(
    b,
    b.sites.filter((s: any) => s.crossing),
  )
  if (!g) return null
  const n = b.rng.int(2, 3 + Math.floor(b.heat / 2)),
    pax = b.rng.int(4, 8)
  return {
    stages: [
      st(g, 'go', {}, [g.ghat.x, g.ghat.z], 10),
      st(g, 'cross', { trips: n, pax }, [g.ghat.x, g.ghat.z], 900),
    ],
    metres: ride(b, g),
    dwell: n * (g.crossing.m / SAMPAN.engineMps + 25),
    people: n * pax,
    p: { trips: n, pax },
  }
}
function deliver(b: Build) {
  const term = near(
      b,
      b.sites.filter((s: any) => s.kind === 'berth'),
    ),
    dep =
      term &&
      b.rng.weighted(
        b.sites.filter((s: any) => s.kind === 'depot'),
        (d: any) => (metres(b.sites, term.id, d.id) < 3600 ? 1 : 0),
      )
  if (!term || !dep) return null
  const k = b.rng.pick(term.blocks),
    m = metres(b.sites, term.id, dep.id),
    gate = term.key === 'gcb' ? b.sites.find((s: any) => s.key === 'gate')! : term
  return {
    stages: [
      st(term, 'go', { block: k.id }, k.a, 14),
      st(gate, 'gate', {}, null, 10),
      st(dep, 'drive', {}, dep.yard.gate, 20),
      st(dep, 'reverse', { slot: b.rng.int(1, 12) }, dep.yard.a, 30),
    ],
    metres: ride(b, term),
    dwell: m / (PACE.truck * PACE.average) + 100,
    p: { term: term.key, block: k.id, to: dep.name, km: (m / 1000).toFixed(1) },
  }
}
function stack(b: Build) {
  const term = near(
    b,
    b.sites.filter(
      (s: any) => s.kind === 'berth' && s.blocks.some((k: any) => k.kind === 'rtg' || k.kind === 'stack'),
    ),
  )
  if (!term) return null
  const k = b.rng.pick(term.blocks)
  // from job 4 the tally clerk may come along: with her the tags show the hour each box leaves, not a band
  const clerk = b.ctx.jobIndex >= 4 && b.rng.chance(0.4)
  return {
    stages: [
      st(term, 'go', { block: k.id }, k.a, 14),
      ...(clerk ? [st(term, 'board', { who: 'clerk', n: 1 }, k.a, 14)] : []),
      st(term, 'stack', { block: k.id, kind: k.kind, reefer: !!k.reefer }, k.a, 120),
    ],
    metres: ride(b, term),
    dwell: 380 + (clerk ? 10 : 0),
    p: { block: k.id, term: term.key, clerk },
  }
}
function rail(b: Build) {
  const r = b.sites.find((s: any) => s.kind === 'rail')
  if (!r) return null
  const n = b.rng.int(6, 10)
  return {
    stages: [st(r, 'go'), st(r, 'stack', { rail: true, wagons: n })],
    metres: ride(b, r),
    dwell: 330,
    p: { wagons: n },
  }
}
function hook(b: Build) {
  const term = near(
    b,
    b.sites.filter((s: any) => s.kind === 'berth'),
  )
  if (!term) return null
  const q = berthOf(b, term)
  if (!q) return null
  const n = b.rng.int(6, 8 + Math.floor(b.heat)),
    ship = shipName(b.rng)
  return {
    stages: [
      st(term, 'go', { berth: q.id }, mid(q), 16),
      st(term, 'hook', { berth: q.id, rig: q.kind === 'geared' ? 'derrick' : 'gantry', n, ship }, mid(q), 80),
    ],
    metres: ride(b, term),
    dwell: n * 58,
    moves: n,
    ship: true,
    p: { berth: q.id, n, rig: q.kind === 'geared' ? "the ship's crane" : 'the gantry', ship, term: term.key },
  }
}
function lighter(b: Build) {
  const g = b.sites.find((s: any) => s.key === 'banglabazar'),
    anc = b.rng.weighted(
      b.sites.filter((s: any) => s.kind === 'anchorage'),
      (s: any) => (s.key === 'anch_c' ? 3 : 1),
    )
  if (!g || !anc) return null
  const cargo = b.rng.pick(['wheat', 'cement clinker', 'raw sugar', 'fertiliser', 'lentils'])
  const dark = clockAt(b.ctx.min || 0).night // after dark the sareng comes too: only he takes a laden lighter over the bars at night
  return {
    stages: [
      st(g, 'go', {}, [g.ghat.x, g.ghat.z], 12),
      st(g, 'board', { who: 'crew', n: 2 }, [g.ghat.x, g.ghat.z], 12),
      ...(dark ? [st(g, 'board', { who: 'sareng', n: 1 }, [g.ghat.x, g.ghat.z], 12)] : []),
      st(anc, 'transfer', { cut: 'down the river on the ebb' }, [anc.ships[0].x, anc.ships[0].z]),
      st(anc, 'load', { cargo }, [anc.ships[0].x, anc.ships[0].z], 80),
      st(anc, 'bar', {}, null, 120),
      st(g, 'transfer', { cut: 'up the river on the flood' }),
      st(g, 'unload', {}, g.pontoons[1], 20),
    ],
    metres: ride(b, g),
    dwell: 190 + 160,
    p: { cargo, from: anc.name, ship: shipName(b.rng) },
  }
}
/** The big one: a ship to work and sail before its high water. It moves between the three terminals and never repeats the last two. */
function turnround(b: Build) {
  const term = b.rng.weighted(
    b.sites.filter((s: any) => s.kind === 'berth'),
    (s: any) => (b.ctx.recent.areas.includes(s.key) ? (b.loose ? 0.1 : 0) : 1),
  )
  if (!term) return null
  const q = berthOf(b, term)
  if (!q) return null
  const n = b.rng.int(7, 8 + Math.floor(b.heat / 2)),
    gang = b.rng.int(3, 4),
    ship = shipName(b.rng)
  return {
    stages: [
      st(term, 'go', { berth: q.id }, mid(q), 16),
      st(term, 'board', { who: 'gang', n: gang, signaller: true }, mid(q), 16),
      st(term, 'lash', { berth: q.id, ship, first: true }, mid(q), 60),
      st(term, 'hook', { berth: q.id, rig: q.kind === 'geared' ? 'derrick' : 'gantry', n, ship }, mid(q), 80),
      st(term, 'sail', { berth: q.id, ship }, mid(q), 30),
    ],
    metres: ride(b, term),
    dwell: 120 + n * 46,
    moves: n,
    ship: true,
    area: term.key,
    p: { ship, berth: q.id, n, gang, from: b.rng.pick(FROM), term: term.key },
  }
}
function signal(b: Build) {
  const g = b.sites.find((s: any) => s.key === 'gate')!
  if (b.ctx.recent.areas.includes('storm') && !b.loose) return null
  const crew = b.rng.int(2, 3)
  return {
    stages: [
      st(g, 'go'),
      st(g, 'board', { who: 'crew', n: crew }),
      st(g, 'storm', { signal: b.rng.pick([6, 7, 8, 9]) }, null, 3000),
    ],
    metres: ride(b, g),
    dwell: 500,
    area: 'storm',
    p: { crew },
  }
}
/** Job 1 is the same for everyone: lash at GCB, haul at GCB, take a sampan over at Sadarghat. */
function first(sites: Site[], ctx: Run, base: string) {
  const gcb = sites.find((s: any) => s.key === 'gcb')!,
    sad = sites.find((s: any) => s.key === 'sadarghat')!,
    here = sites[ctx.siteId],
    season = seasonAt(ctx.season, 0)
  const out: Job[] = []
  const mk = (slot: number, type: string, d: any) => {
    const j =
      finish(
        ctx,
        makeRng(`${base}:first:${slot}`),
        type,
        d,
        heatAt(0) * HEAT.offers[slot],
        slot,
        base,
        season,
      ) || fallback(sites, ctx, base, slot, 1, season)
    out.push(j)
  }
  const q = gcb.berths[2],
    k = gcb.blocks[2],
    b = { sites, ctx, here, rng: makeRng(base + ':first'), heat: 1 }
  mk(0, 'lash', {
    stages: [
      st(gcb, 'go', { berth: q.id }, mid(q), 16),
      st(gcb, 'lash', { berth: q.id, ship: 'MV Teak Wind' }, mid(q), 60),
    ],
    metres: ride(b, gcb),
    ship: true,
    p: { berth: q.id, term: 'gcb', ship: 'MV Teak Wind' },
  })
  mk(1, 'haul', {
    stages: [
      st(gcb, 'go', { berth: gcb.berths[4].id }, mid(gcb.berths[4]), 16),
      st(gcb, 'haul', { berth: gcb.berths[4].id, block: k.id, n: 5 }, mid(gcb.berths[4]), 400),
    ],
    metres: ride(b, gcb),
    dwell: Math.round((5 * 2 * 220) / (PACE.truck * PACE.average) + 5 * 24),
    moves: 5,
    ship: true,
    p: { berth: gcb.berths[4].id, block: k.id, n: 5, term: 'gcb', ship: 'MV Coral Gull' },
  })
  mk(2, 'sampan', {
    stages: [
      st(sad, 'go', {}, [sad.ghat.x, sad.ghat.z], 10),
      st(sad, 'cross', { trips: 2, pax: 6 }, [sad.ghat.x, sad.ghat.z], 900),
    ],
    metres: ride(b, sad),
    dwell: 2 * (sad.crossing.m / SAMPAN.engineMps + 25),
    people: 12,
    p: { trips: 2, pax: 6 },
  })
  return out
}

// ---------------------------------------------------------------- twists, time, pay
function finish(
  ctx: Run,
  rng: ReturnType<typeof makeRng>,
  type: string,
  d: any,
  heat: number,
  slot: number,
  base: string,
  season: string,
) {
  const T = TYPES[type],
    twists: string[] = []
  let room = heat - 1 + (T.big ? 0.5 : 0)
  // too far to ride: the port bus or a tempo takes you, in an 8 s cut, so any place can offer any job
  // for a big job the sardar sends a tempo sooner, at a third of the distance
  const s0 = d.stages[0],
    rideM = d.ride ?? d.metres,
    longS =
      d.metres / (PACE.bike * PACE.average) + (d.dwell ?? T.dwell) + d.stages.length * 6 >
      (T.big ? LIMITS.maxBigS : LIMITS.maxJobS)
  if (
    (rideM > (T.big ? LIMITS.maxRideM / 3 : LIMITS.maxRideM) || (longS && rideM > 400)) &&
    s0.kind !== 'transfer'
  ) {
    const inPort = s0.port
    d = {
      ...d,
      stages: [
        {
          kind: 'transfer',
          site: s0.site,
          x: s0.x,
          z: s0.z,
          radiusM: 30,
          p: { at: s0.p.at, cut: inPort ? 'bus' : 'tempo' },
        },
        ...d.stages,
      ],
      metres: d.metres - rideM,
      dwell: (d.dwell ?? T.dwell) + 30,
    }
  }
  const night = clockAt(ctx.min || 0).night
  if (night && type !== 'signal') twists.push('night')
  for (let i = twists.length; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q: any) => {
      const W = TWISTS[q]
      if (
        q === 'night' ||
        twists.includes(q) ||
        W.cost > room ||
        (W.only && !W.only.includes(type)) ||
        (W.not && W.not.includes(type)) ||
        (W.seasons && !W.seasons.includes(season)) ||
        CLASH.some((c: any) => c.includes(q) && twists.some((m: any) => c.includes(m)))
      )
        return 0
      return W.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const travelS = d.metres / (PACE.bike * PACE.average),
    workS = d.dwell ?? T.dwell,
    expectedS = Math.round(travelS + workS + d.stages.length * 6)
  if (expectedS > (T.big ? LIMITS.maxBigS : LIMITS.maxJobS)) return null
  // a ship leaves on a high water: the first one far enough away to do the job. That is the time limit, in seconds, as 1 game minute = 1 s
  let timeLimitS = null,
    highWater = null
  if (d.ship) {
    const now = ctx.min || 0,
      slack = twists.includes('rush') ? 1.15 : Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.12 * heat)
    let hw = nextHigh(now + Math.max(LIMITS.minHighWaterLeadS, expectedS * slack) / 1, ctx.phase || 0)
    highWater = hw
    timeLimitS = Math.round(hw.min - now)
  } else if (twists.includes('rush')) timeLimitS = Math.ceil(expectedS * 1.25)
  const big = !!T.big,
    tryout = !ctx.tickets.includes(T.needs) ? T.needs : null,
    round = (v: any, q: any) => Math.round(v / q) * q,
    minutes = expectedS / 60
  const pay = Math.max(
    PAY.round,
    round(minutes * PAY.perMinute * (1 + PAY.heatBonus * heat) * (big ? 1 + PAY.bigBonus : 1), PAY.round),
  )
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    big,
    tryout,
    stages: d.stages,
    metres: Math.round(d.metres),
    people: d.people || 0,
    moves: d.moves || 0,
    area: d.area,
    twists,
    season,
    heat: +heat.toFixed(2),
    expectedS,
    timeLimitS,
    highWater,
    pay,
    score: Math.round(
      minutes * SCORE.perMinute * (1 + SCORE.heatBonus * heat) * (big ? 1 + SCORE.bigBonus : 1),
    ),
    p: d.p,
  }
}
/** So no place is ever empty: lash at the nearest terminal. */
function fallback(sites: Site[], ctx: Run, base: string, slot: number, heat: number, season: string) {
  const here = sites[ctx.siteId],
    terms_ = sites
      .filter((s: any) => s.kind === 'berth')
      .sort((a: any, b: any) => metres(sites, here.id, a.id) - metres(sites, here.id, b.id)),
    t = terms_[0],
    q = t.berths[(ctx.jobIndex + slot * 3) % t.berths.length]
  const b = { sites, ctx, here }
  const j = finish(
    { ...ctx, tickets: ctx.tickets },
    makeRng(`${base}:${slot}:last`),
    'lash',
    {
      stages: [
        st(t, 'go', { berth: q.id }, mid(q), 16),
        st(t, 'lash', { berth: q.id, ship: 'MV Bay Heron' }, mid(q), 60),
      ],
      metres: ride(b, t),
      ship: true,
      p: { berth: q.id, term: t.key, ship: 'MV Bay Heron' },
    },
    heat,
    slot,
    base,
    season,
  )
  if (!j) throw new Error(`no job at all from ${here.name}`)
  return j
}

// A coast-wide warning can arrive from a larger host independently of the board rotation.
export function signalOffer(sites: Site[], ctx: Run, number: number, alert: number): Job {
  const heat = heatAt(ctx.jobIndex),
    season = seasonAt(ctx.season, ctx.jobIndex)
  const base = ctx.seed + ':alert:' + ctx.jobIndex,
    rng = makeRng(base)
  const plan = signal({ sites, ctx, rng, heat, loose: true, here: sites[ctx.siteId], season })!
  const job: Job = finish(ctx, rng, 'signal', plan, heat, 2, base, season)!
  Object.assign(job.stages.find((stage) => stage.kind === 'storm')!.p, { signal: number, alert })
  return job
}
