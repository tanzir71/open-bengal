// From reference/missions/generator.js
// Endless jobs in the mango belt. Pure: the same inputs always give the same three offers. No Three.js, no DOM, no Math.random, no Date.
// Seed + season + day + job number + place + slot decides everything, so a resumed run, or a friend typing the same seed, meets the same jobs.
// Your own trees are not a job: they are always on the board as the first card. These are the jobs other people offer.
import { makeRng } from './rng.js'
import { HEAT, LIMITS, MEMORY, PACE, PAY, SCORE, DAYS, VARIETY } from '../tuning.js'
import type { Base, Job, Stage } from './run'
import type { sitesFrom } from './world'
export type Site = ReturnType<typeof sitesFrom>[number]
type Context = Pick<Base, 'seed' | 'season' | 'day' | 'recent' | 'jobIndex' | 'reroll' | 'hour'> & {
  siteId: number
}
type RNG = ReturnType<typeof makeRng>
type Build = { sites: Site[]; ctx: Context; rng: RNG; loose: boolean; ph: string; here: Site }
type Draft = Pick<Job, 'stages' | 'metres' | 'p'> & Partial<Job> & { timed?: boolean; workS: number }
type Test = (s: Site) => unknown

/** id: weight, heat cost, phases it fits, and only (job types). */
export const TWISTS: Record<
  string,
  { w: number; cost: number; phases?: string[]; not?: string[]; only?: string[] }
> = {
  jam: { w: 3, cost: 0.4, phases: ['harvest'], not: ['spray', 'bag'] }, // trucks back up on the highway at the haat
  puncture: { w: 2, cost: 0.3 },
  heat: { w: 3, cost: 0.35, phases: ['set', 'harvest'] }, // fruit softens faster in the van
  norwester: { w: 3, cost: 0.55, phases: ['set', 'harvest'], not: ['night'] }, // announced three game hours ahead
  check: { w: 2, cost: 0.3, phases: ['harvest'], only: ['haul', 'train', 'truck'] }, // the calendar check at the haat gate: only unripe fruit is turned back
  rain: { w: 2, cost: 0.3, phases: ['harvest', 'late'] },
  short: { w: 2, cost: 0.45, only: ['pick', 'truck', 'train'] }, // the crew is one short
}
const CLASH = [
  ['norwester', 'rain'],
  ['heat', 'rain'],
]

/** from: first job number. phases: when the work exists. big: what the bold slot is kept for. */
export const TYPES: Record<
  string,
  { w: number; from: number; phases: string[]; big?: boolean; build: (b: Build) => Draft | null }
> = {
  pick: { w: 6, from: 0, phases: ['harvest', 'late'], build: pickJob },
  haul: { w: 5, from: 0, phases: ['harvest', 'late'], build: haul },
  spray: { w: 5, from: 0, phases: ['bloom'], build: careJob('spray') },
  bag: { w: 5, from: 0, phases: ['set'], build: careJob('bag') },
  water: { w: 3, from: 0, phases: ['set'], build: careJob('water') },
  salvage: { w: 4, from: 0, phases: ['set', 'harvest'], build: salvage },
  courier: { w: 4, from: 1, phases: ['harvest', 'late'], build: courier },
  night: { w: 3, from: 1, phases: ['harvest'], build: night },
  gift: { w: 2, from: 0, phases: ['bloom', 'set', 'harvest', 'late'], build: gift },
  supply: { w: 3, from: 0, phases: ['bloom', 'set'], build: supply },
  train: { w: 6, from: 1, phases: ['harvest'], big: true, build: train },
  truck: { w: 6, from: 1, phases: ['harvest', 'late'], big: true, build: truck },
  export: { w: 5, from: 2, phases: ['harvest'], big: true, build: exportLot },
  lease: { w: 5, from: 0, phases: ['bloom', 'set'], big: true, build: lease },
}
export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)
const phaseOf = (ctx: Context) => DAYS[ctx.day].phase
const ripeAt = (ctx: Context, kinds?: string[]) =>
  Object.keys(VARIETY).filter(
    (v) =>
      VARIETY[v as keyof typeof VARIETY].from <= ctx.day &&
      VARIETY[v as keyof typeof VARIETY].from >= ctx.day - 6 &&
      (!kinds || kinds.includes(v)),
  )

/** Three offers for where the player is. Always three, always playable. ctx: { seed, season, day, jobIndex, siteId, reroll, recent, hour } */
export function makeOffers(sites: Site[], ctx: Context) {
  const base = `${ctx.seed}:${ctx.season}:${ctx.day}:${ctx.jobIndex}:${ctx.siteId}:${ctx.reroll || 0}`,
    heat = heatAt(ctx.jobIndex),
    out = [],
    used = new Set(),
    ph = phaseOf(ctx)
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14
      const type = rng.weighted(Object.keys(TYPES), (k) => {
        const T = TYPES[k]
        if (ctx.jobIndex < T.from || used.has(k) || !T.phases.includes(ph)) return 0
        if (slot === 0 && T.big) return 0
        if (slot === 2 && !T.big && t < 24) return 0
        return T.w * (ctx.recent.types.includes(k) && !loose ? 0.3 : 1)
      })
      const draft = type && TYPES[type].build({ sites, ctx, rng, loose, here: sites[ctx.siteId], ph })
      if (draft && type) job = finish(ctx, rng, type, draft, heat * HEAT.offers[slot], slot, base, ph)
    }
    job ||= fallback(sites, ctx, base, slot, heat * HEAT.offers[slot], ph)
    used.add(job.type)
    out.push(job)
  }
  return out
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if this place cannot host one.
const at = (s: Site, kind: string, p: Stage['p'] = {}, radiusM = 12): Stage => ({
  kind,
  site: s.id,
  x: s.x,
  z: s.z,
  radiusM,
  p: { at: s.name, ...p },
})
const links = (b: Build, from: Site, lo: number, hi: number, test: Test = () => true) =>
  from.links
    .map(([id, m]) => ({ to: b.sites[id], m }))
    .filter((l) => l.m >= lo && l.m <= hi && (b.loose || !b.ctx.recent.sites.includes(l.to.id)) && test(l.to))
const drive = LIMITS.maxDriveM,
  hasTrees = (s: Site) => s.old + s.young > 0
function pickJob(b: Build) {
  const l = b.rng.weighted(
    links(b, b.here, 0, drive * 0.7, hasTrees).concat(hasTrees(b.here) ? [{ to: b.here, m: 0 }] : []),
    (q) => 1 + q.to.old,
  )
  if (!l) return null
  const v = b.rng.pick(ripeAt(b.ctx).length ? ripeAt(b.ctx) : ['fazli']),
    trees = b.rng.int(6, 14),
    crew = b.rng.int(1, 3),
    kg = Math.round(trees * VARIETY[v as keyof typeof VARIETY].kgOld * 0.9)
  return {
    stages: [
      at(l.to, 'reach'),
      at(l.to, 'crew', { n: crew }),
      at(l.to, 'pick', { trees, variety: v, bagan: b.rng.int(0, Math.max(0, l.to.baguns.length - 1)) }),
      at(l.to, 'load', { kg }),
    ],
    metres: l.m,
    workS: trees * PACE.crewTreeS + kg / 25,
    kg,
    crew,
    p: {
      trees,
      variety: VARIETY[v as keyof typeof VARIETY].en,
      owner: OWNER[b.rng.int(0, OWNER.length - 1)],
      to: l.to.name,
    },
  }
}
function haul(b: Build) {
  const from = b.rng.weighted(
    links(b, b.here, 0, drive * 0.5, hasTrees).concat(hasTrees(b.here) ? [{ to: b.here, m: 0 }] : []),
    () => 1,
  )
  if (!from) return null
  const to = b.rng.weighted(
    links(b, from.to, LIMITS.minLegM, drive, (s) => s.haat),
    () => 1,
  )
  if (!to) return null
  const kg = b.rng.int(4, 9) * 100
  return {
    stages: [
      at(from.to, 'reach'),
      at(from.to, 'load', { kg }),
      at(to.to, 'deliver', { kg, arot: b.rng.int(0, 9) }),
    ],
    metres: from.m + to.m,
    workS: kg / 30,
    kg,
    timed: b.rng.chance(0.5),
    p: { kg, from: from.to.name, to: to.to.name },
  }
}
function careJob(kind: 'spray' | 'bag' | 'water') {
  return (b: Build) => {
    const l = b.rng.weighted(
      links(b, b.here, 0, drive * 0.6, hasTrees).concat(hasTrees(b.here) ? [{ to: b.here, m: 0 }] : []),
      () => 1,
    )
    if (!l) return null
    const trees = b.rng.int(8, LIMITS.maxTrees),
      per = { spray: PACE.sprayTreeS, bag: PACE.bagTreeS, water: 12 }[kind]
    return {
      stages: [
        at(l.to, 'reach'),
        at(l.to, kind, { trees, bagan: b.rng.int(0, Math.max(0, l.to.baguns.length - 1)) }),
      ],
      metres: l.m,
      workS: trees * per,
      trees,
      p: { trees, owner: OWNER[b.rng.int(0, OWNER.length - 1)], to: l.to.name },
    }
  }
}
function salvage(b: Build) {
  const l = b.rng.weighted(links(b, b.here, 0, drive * 0.5, hasTrees), () => 1)
  if (!l) return null
  const to = b.rng.weighted(
    links({ ...b, loose: true }, l.to, LIMITS.minLegM, drive, (s) => s.haat || s.key === 'rajshahi'),
    () => 1,
  )
  if (!to) return null
  const kg = b.rng.int(2, 6) * 50
  return {
    stages: [at(l.to, 'reach'), at(l.to, 'gather', { kg }), at(to.to, 'deliver', { kg, to: 'pulp' })],
    metres: l.m + to.m,
    workS: kg / 6,
    kg,
    timed: true,
    p: { kg, from: l.to.name, to: to.to.name },
  }
}
function courier(b: Build) {
  const office = b.rng.weighted(
    links(b, b.here, 0, drive, (s) => s.courier).concat(b.here.courier ? [{ to: b.here, m: 0 }] : []),
    () => 1,
  )
  if (!office) return null
  const stops = b.rng.weighted([2, 3], () => 1)!,
    st = [],
    seen = new Set()
  let cur = office.to,
    m = office.m // orchards round the courier office, then back to it before the counter shuts
  for (let i = 0; i < stops; i++) {
    const l = b.rng.weighted(
      links({ ...b, loose: true }, cur, 0, drive * 0.45, hasTrees).concat(
        i === 0 && hasTrees(cur) ? [{ to: cur, m: 0 }] : [],
      ),
      (q) => (seen.has(q.to.id) ? 0 : 1),
    )
    if (!l) break
    st.push(at(l.to, 'pack', { boxes: b.rng.int(3, 8) }))
    seen.add(l.to.id)
    m += l.m
    cur = l.to
  }
  if (st.length < 2) return null
  const back = cur.id === office.to.id ? 0 : cur.links.find(([id]) => id === office.to.id)![1]
  if (back > drive) return null
  const boxes = st.reduce((a, s) => a + s.p.boxes, 0)
  return {
    stages: [...st, at(office.to, 'deliver', { boxes, to: 'courier' })],
    metres: m + back,
    workS: boxes * 20,
    kg: boxes * 12,
    timed: true,
    deadlineH: 18,
    p: { boxes, to: office.to.name },
  }
}
function night(b: Build) {
  const l = b.rng.weighted(
    links(b, b.here, 0, drive * 0.6, (s) => s.old > 0).concat(b.here.old > 0 ? [{ to: b.here, m: 0 }] : []),
    () => 1,
  )
  if (!l) return null
  return {
    stages: [
      at(l.to, 'reach'),
      at(l.to, 'guard', { hours: b.rng.int(3, 5), bagan: b.rng.int(0, Math.max(0, l.to.old - 1)) }),
    ],
    metres: l.m,
    workS: 120,
    night: true,
    p: { owner: OWNER[b.rng.int(0, OWNER.length - 1)], to: l.to.name },
  }
}
/** Before the harvest the van carries what orchards need: fertiliser, fruit bags, pesticide, pipe. */
function supply(b: Build) {
  const from = b.rng.weighted(
    links(b, b.here, 0, drive * 0.6, (s) => s.haat || s.kind === 'town').concat(
      b.here.haat || b.here.kind === 'town' ? [{ to: b.here, m: 0 }] : [],
    ),
    () => 1,
  )
  if (!from) return null
  const to = b.rng.weighted(links(b, from.to, LIMITS.minLegM, drive * 0.8, hasTrees), () => 1)
  if (!to) return null
  const kg = b.rng.int(3, 8) * 50,
    what = b.rng.pick(['fertiliser', 'fruit bags', 'pipe and a pump', 'traps and spray'])
  return {
    stages: [at(from.to, 'load', { kg, what }), at(to.to, 'deliver', { kg, to: 'orchard' })],
    metres: from.m + to.m,
    workS: kg / 30,
    kg,
    timed: b.rng.chance(0.3),
    p: { kg, what, from: from.to.name, to: to.to.name },
  }
}
function gift(b: Build) {
  const l = b.rng.weighted(
    links(b, b.here, LIMITS.minLegM, drive, (s) => s.sight),
    () => 1,
  )
  if (!l) return null
  return {
    stages: [at(b.here, 'load', { boxes: 2 }), at(l.to, 'deliver', { boxes: 2, to: 'sight' })],
    metres: l.m,
    workS: 30,
    p: { to: l.to.name, sight: l.to.sight },
  }
}
/** The big jobs move round the belt. Too far to drive: a short night-coach or truck-cab scene carries you there, and a hired van waits. */
function far(b: Build, test: Test) {
  const cands = b.sites.filter((s) => test(s) && !b.ctx.recent.areas.includes(s.area)),
    per: Record<string, number> = {}
  for (const s of cands) per[s.area] = (per[s.area] || 0) + 1
  const s = b.rng.weighted(cands, (q) => 1 / per[q.area])
  if (!s) return null // each area as likely as any other, however many places it has
  const m = s.id === b.here.id ? 0 : b.here.links.find(([id]) => id === s.id)![1]
  return { to: s, m, transfer: m > drive }
}
/** True if any of these sites is further than a drive from here: then the job starts with a transfer to its base. */
const tooFar = (b: Build, ids: number[]) =>
  ids.some((id) => id !== b.here.id && b.here.links.find(([q]) => q === id)![1] > drive)
function train(b: Build) {
  const st = far(b, (s) => s.station && s.key !== 'naogaon')
  if (!st) return null
  const src = st.to.links
    .map(([id, m]) => ({ to: b.sites[id], m }))
    .filter((l) => hasTrees(l.to) && l.m < drive * 0.7)
    .concat(hasTrees(st.to) ? [{ to: st.to, m: 0 }] : [])
  if (!src.length) return null
  const picks = b.rng.shuffle(src).slice(0, b.rng.int(1, 2)),
    kg = picks.length * b.rng.int(4, 8) * 100,
    S = []
  if (
    st.transfer ||
    tooFar(
      b,
      picks.map((p) => p.to.id),
    )
  )
    S.push(at(st.to, 'transfer', { by: 'coach' }))
  for (const p of picks) S.push(at(p.to, 'load', { kg: Math.round(kg / picks.length) }))
  S.push(
    at(st.to, 'train', {
      kg,
      leaveH: { rohanpur: 16, nachole: 16.5, amnura: 17, chapai: 17.5, rajshahi: 18.5 }[
        st.to.key as 'rohanpur'
      ],
    }),
  )
  return {
    stages: S,
    metres: picks.reduce((a, p) => a + p.m * 2, 0),
    workS: kg / 30,
    kg,
    area: st.to.area,
    timed: true,
    p: { kg, at: st.to.name, stops: picks.length },
  }
}
function truck(b: Build) {
  const s = far(b, (q) => q.haat || q.old > 2)
  if (!s) return null
  const src = s.to.links
    .map(([id, m]) => ({ to: b.sites[id], m }))
    .filter((l) => hasTrees(l.to) && l.m < drive * 0.4)
    .concat(hasTrees(s.to) ? [{ to: s.to, m: 0 }] : [])
  if (src.length < 2) return null
  const picks = b.rng.shuffle(src).slice(0, 2),
    kg = b.rng.int(12, 20) * 100,
    S = []
  if (
    s.transfer ||
    tooFar(
      b,
      picks.map((p) => p.to.id),
    )
  )
    S.push(at(s.to, 'transfer', { by: 'truck cab' }))
  S.push(at(s.to, 'crew', { n: b.rng.int(2, 4) }))
  for (const p of picks)
    S.push(
      at(p.to, 'pick', {
        trees: Math.round(kg / picks.length / 100),
        variety: b.rng.pick(ripeAt(b.ctx).length ? ripeAt(b.ctx) : ['ashwina']),
        bagan: 0,
      }),
      at(p.to, 'load', { kg: Math.round(kg / picks.length) }),
    )
  S.push(at(s.to, 'deliver', { kg, to: 'truck' }))
  return {
    stages: S,
    metres: picks.reduce((a, p) => a + p.m * 2, 0),
    workS: kg / 40 + (kg / 100) * PACE.crewTreeS,
    kg,
    crew: S.find((q) => q.kind === 'crew')!.p.n,
    area: s.to.area,
    timed: true,
    deadlineH: 19,
    p: { kg, at: s.to.name, buyer: BUYER[b.rng.int(0, BUYER.length - 1)] },
  }
}
function exportLot(b: Build) {
  const s = far(b, (q) => q.packhouse)
  if (!s) return null
  const src = s.to.links
    .map(([id, m]) => ({ to: b.sites[id], m }))
    .filter((l) => hasTrees(l.to) && l.m < drive * 0.4 && l.m > 0)
  if (!src.length) return null
  const v = b.rng.pick(
      ['khirsapat', 'amrapali', 'gopalbhog', 'langra']
        .filter((q) => ripeAt(b.ctx).includes(q))
        .concat(['amrapali'])
        .slice(0, 2),
    ),
    kg = b.rng.int(6, 12) * 100,
    p = b.rng.pick(src),
    S = []
  if (s.transfer || tooFar(b, [p.to.id])) S.push(at(s.to, 'transfer', { by: 'coach' }))
  S.push(
    at(p.to, 'pick', { trees: Math.ceil(kg / 60), variety: v, bagan: 0, bagged: true }),
    at(p.to, 'pack', { boxes: Math.round(kg / 12), grade: 'A' }),
    at(s.to, 'inspect', { kg }),
    at(s.to, 'deliver', { kg, to: 'packhouse' }),
  )
  return {
    stages: S,
    metres: p.m * 2,
    workS: kg / 20,
    kg,
    area: s.to.area,
    timed: true,
    p: { kg, variety: VARIETY[v as keyof typeof VARIETY].en, at: s.to.name },
  }
}
/** Before the harvest the big job is a lease: walk a far orchard with its owner, count the bloom and bid for its crop. */
function lease(b: Build) {
  const s = far(b, (q) => q.old + q.young >= 3)
  if (!s) return null
  const S = []
  if (s.transfer) S.push(at(s.to, 'transfer', { by: 'coach' }))
  S.push(
    at(s.to, 'reach'),
    at(s.to, 'count', { trees: 24, bagan: b.rng.int(0, Math.max(0, s.to.baguns.length - 1)) }),
    at(s.to, 'bid', {}),
  )
  return {
    stages: S,
    metres: s.m,
    workS: 150,
    area: s.to.area,
    p: { at: s.to.name, owner: OWNER[b.rng.int(0, OWNER.length - 1)] },
  }
}

// ---------------------------------------------------------------- twists, time, pay
function finish(
  ctx: Context,
  rng: RNG,
  type: string,
  d: Draft,
  heat: number,
  slot: number,
  base: string,
  ph: string,
): Job | null {
  const twists: string[] = []
  let room = heat - 1 + (TYPES[type].big ? 0.5 : 0)
  for (let i = 0; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      if (
        twists.includes(q) ||
        T.cost > room ||
        (T.only && !T.only.includes(type)) ||
        (T.not && T.not.includes(type)) ||
        (T.phases && !T.phases.includes(ph)) ||
        CLASH.some((c) => c.includes(q) && twists.some((m) => c.includes(m)))
      )
        return 0
      return T.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const transfers = d.stages.filter((s) => s.kind === 'transfer').length,
    expectedS = Math.round(
      d.metres / PACE.van + d.stages.length * PACE.dwellS + (d.workS || 0) + transfers * PACE.transferS,
    )
  if (expectedS > LIMITS.maxJobS || (d.kg || 0) > LIMITS.maxKg) return null
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.15 * heat),
    round = (v: number, q: number) => Math.round(v / q) * q
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    big: !!TYPES[type].big,
    stages: d.stages,
    metres: d.metres,
    kg: d.kg || 0,
    crew: d.crew || 0,
    area: d.area,
    night: !!d.night,
    twists,
    heat: +heat.toFixed(2),
    expectedS,
    timeLimitS: d.timed ? Math.ceil(expectedS * slack) : null,
    deadlineH: d.deadlineH || null,
    pay: Math.max(
      PAY.round,
      round(
        (expectedS / 60) * PAY.perMinute * (1 + PAY.heatBonus * heat) +
          (d.kg || 0) * PAY.perKg * (type === 'haul' || type === 'pick' ? 1 : 0.4),
        PAY.round,
      ),
    ),
    score: Math.round(
      (expectedS / 60) * SCORE.perMinute * (1 + SCORE.heatBonus * heat) + (d.kg || 0) * SCORE.perKg,
    ),
    p: d.p,
  }
}
/** So a quiet place is never empty: carry a load to the nearest haat. */
function fallback(sites: Site[], ctx: Context, base: string, slot: number, heat: number, ph: string) {
  const here = sites[ctx.siteId],
    type = ph === 'bloom' || ph === 'set' ? 'supply' : 'haul',
    l =
      here.links
        .map(([id, m]) => ({ to: sites[id], m }))
        .filter((q) => q.to.haat && q.m <= LIMITS.maxDriveM)
        .sort((a, b) => a.m - b.m)[slot % 3] ||
      here.links
        .map(([id, m]) => ({ to: sites[id], m }))
        .filter((q) => q.to.haat)
        .sort((a, b) => a.m - b.m)[0]
  const S = [
    at(here, 'load', { kg: 300 }),
    ...(l.m > LIMITS.maxDriveM ? [at(l.to, 'transfer', { by: 'truck cab' })] : []),
    at(l.to, 'deliver', { kg: 300, arot: 0 }),
  ]
  const j = finish(
    ctx,
    makeRng(`${base}:${slot}:last`),
    type,
    {
      stages: S,
      metres: Math.min(l.m, LIMITS.maxDriveM),
      workS: 10,
      kg: 300,
      p: { kg: 300, what: 'empty crates', from: here.name, to: l.to.name },
    },
    heat,
    slot,
    base,
    ph,
  )
  if (!j) throw new Error(`no job at all from ${here.name}`)
  return j
}
/** Invented names only. */
export const OWNER = [
  'Mojibur bhai',
  'Rokeya khala',
  'Anwar chacha',
  'Shefali apa',
  'Habib mama',
  'Monowara khala',
  'Selim bhai',
  'Nurjahan apa',
  'Kader chacha',
  'Parul khala',
]
export const BUYER = [
  'a Karwan Bazar buyer',
  'a Jatrabari wholesaler',
  'a Chattogram trader',
  'a Sylhet fruit shop',
  'a Khulna wholesaler',
]
