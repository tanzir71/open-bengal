import type { Front, Point, Job, Contact, Twist } from './types'
import type { Season } from '../tuning'
// What one day will throw at you. Plain data from a seed: same seed, day and front give the same day, so resume and replay are free.
import { makeRng } from './rng.js'
import { CONTACTS, DAY, FUEL, HEAT, LIMITS, POST, TASKS, TWISTS, HELIS } from '../tuning.js'

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 on day 1, rises like a logarithm, 1 around day 24. Every fifth day is easier. */
export function heatOf(day: number) {
  const h = Math.min(1, Math.log(day) / Math.log(HEAT.fullDay))
  return day % HEAT.breather === 0 ? h * HEAT.breatherEase : h
}

/** Sites in play today. Each day leans on one camp: the posts around it come first, and the stretch gets wider as the days go by. */
export function sitesToday(front: Front, _day: number, rng: ReturnType<typeof makeRng>, heat: number) {
  const base = front.sites.find((s) => s.kind === 'base')!,
    camps = front.sites.filter((s) => s.kind === 'camp'),
    fuel = front.sites.filter((s) => s.kind === 'fuel')
  const v = HELIS.chil.highMps,
    near = (p: Point) => Math.min(...[base, ...camps].map((c) => dist(c, p)))
  const hubs = [base, ...camps],
    posts = front.sites.filter((s) => s.kind === 'post' && near(s) / v <= LIMITS.reachS)
  const spread = (h: Point) =>
    posts
      .map((p) => dist(h, p))
      .sort((a, b) => a - b)
      .slice(0, 4)
      .reduce((a, b) => a + b, 0)
  const hub = rng.weighted(hubs, (h) => 1e9 / spread(h) ** 3) || camps[0]
  const n = Math.min(posts.length, 4 + Math.round(heat * 3))
  return {
    base,
    camps,
    fuel,
    hub,
    posts: posts
      .slice()
      .sort((a, b) => dist(hub, a) - dist(hub, b))
      .slice(0, n),
  }
}

export function planDay(
  front: Front,
  o: { seed: string; day: number; season: Season; lastBig?: string | null },
) {
  const { seed, day, season } = o,
    rng = makeRng(`${seed}|${front.key}|${day}`),
    heat = heatOf(day)
  const S = sitesToday(front, day, rng, heat)
  const at = (u: number) => Math.round(u * DAY.lengthS)
  // twists first: they change the rest
  const twists: Twist[] = []
  let budget = 0.15 + heat
  const open = rng
    .shuffle(Object.keys(TWISTS) as Twist[])
    .filter(
      (k) =>
        TWISTS[k].seasons.includes(season) &&
        (k !== 'low_cloud' || TWISTS.low_cloud.kinds.includes(front.kind)),
    )
  for (const k of open) {
    if (twists.length >= (day < 3 ? 1 : 2)) break
    if (TWISTS[k].cost <= budget && rng.chance(0.35 + 0.35 * heat)) {
      twists.push(k)
      budget -= TWISTS[k].cost
    }
  }
  // contacts: spread over the day, never more than LIMITS.openContacts at once
  const n = Math.round(lerp(CONTACTS.perDay[0], CONTACTS.perDay[1], heat) + rng.range(-0.4, 0.4)),
    last = CONTACTS.lastAt * DAY.lengthS,
    step = (last - CONTACTS.firstAtS) / n
  const contacts: Contact[] = []
  let prev: Contact | null = null
  for (let i = 0; i < n; i++) {
    const pair: boolean = !!prev && rng.chance(lerp(CONTACTS.pair[0], CONTACTS.pair[1], heat)),
      t = pair ? prev!.t + rng.range(2, 8) : CONTACTS.firstAtS + step * (i + rng.range(0, 0.55))
    const recent = contacts.slice(-Math.min(3, S.posts.length - 1)).map((c) => c.post)
    const post = rng.pick(S.posts.filter((p) => !recent.includes(p.id))) || rng.pick(S.posts)
    const a = lerp(CONTACTS.strength[0], CONTACTS.strength[1], heat) + rng.range(-0.55, 0.55)
    const strength = Math.min(LIMITS.strength, Math.max(2, Math.round(a)))
    const fallS = Math.max(
      LIMITS.fallS,
      Math.round(lerp(POST.fallS[0], POST.fallS[1], heat) * rng.range(0.92, 1.12)),
    )
    const c: Contact = { t: Math.round(t), post: post.id, strength, fallS }
    contacts.push(c)
    prev = c
  }
  contacts.sort((a, b) => a.t - b.t)
  // side tasks and, every third day, the big one
  const tasks: Job[] = []
  let m = Math.floor(lerp(TASKS.perDay[0], TASKS.perDay[1], heat) + rng.next())
  const kinds = [
    'ammo',
    'villagers',
    'crew_down',
    ...(front.kind === 'haor' || season === 'monsoon' ? ['rooftops'] : []),
  ]
  while (m-- > 0) {
    const kind = rng.pick(kinds.filter((k) => !tasks.some((t) => t.kind === k))) || 'ammo'
    tasks.push(task(kind, { rng, S, t: at(rng.range(0.15, 0.7)), heat, front }))
  }
  if (day % TASKS.everyBigDays === 0)
    tasks.push(
      task(
        rng.pick(
          [
            'cut_off',
            'hostages',
            season === 'monsoon' || season === 'autumn' ? 'flood_night' : 'hostages',
            'cut_off',
          ].filter((k) => k !== o.lastBig),
        ) || 'cut_off',
        { rng, S, t: at(rng.range(0.42, 0.56)), heat, front },
      ),
    )
  tasks.sort((a, b) => a.t - b.t)
  // fuel
  const dry = 1 - FUEL.droughtPerHeat * heat
  const fuel: Record<string, number> = { base: Math.round(FUEL.baseL * dry) }
  for (const c of S.camps) fuel[c.id] = Math.round(FUEL.campL * dry * rng.range(0.6, 1.3))
  for (const f of S.fuel) fuel[f.id] = Math.round(FUEL.pointL * dry * rng.range(0.75, 1.25))
  if (twists.includes('dry_pump')) fuel[rng.pick(S.fuel).id] = 0
  const trucks = FUEL.trucksAt
    .map((u) => ({
      t: at(u + (twists.includes('trucks_late') ? FUEL.lateTruck : 0)),
      litres: Math.round(FUEL.truckL * dry),
    }))
    .filter((k) => k.t < DAY.lengthS)
  const squall = twists.includes('squall') ? { t: at(rng.range(0.3, 0.6)), lengthS: 70 } : null
  return {
    day,
    heat,
    season,
    front: front.key,
    twists,
    contacts,
    tasks,
    fuel,
    trucks,
    squall,
    darkAtS: at(DAY.darkAt - (twists.includes('long_night') ? 0.12 : 0)),
    hub: S.hub.id,
    posts: S.posts.map((p) => p.id),
  }
}

/** Stages are small verbs the game already has: land, hold, board, lift, drop, deliver. */
function task(
  kind: string,
  {
    rng,
    S,
    t,
    heat,
  }: {
    rng: ReturnType<typeof makeRng>
    S: ReturnType<typeof sitesToday>
    t: number
    heat: number
    front: Front
  },
): Job {
  const post = rng.pick(S.posts),
    near = (r0: number, r1: number) => {
      const d = (q: number[]) => Math.hypot(q[0] - post.x, q[1] - post.z),
        fit = post.side!.filter((q) => d(q) >= r0 && d(q) <= r1),
        [x, z] = rng.pick(fit.length ? fit : post.side!)
      return { x, z }
    } // baked spots: always dry, always on this side of the border
  const id = `${kind}-${t}`
  const mk = (o: Omit<Job, 'id' | 'kind' | 't' | 'post'> & { kind?: string }) => ({
    id,
    kind,
    t,
    post: post.id,
    ...o,
  })
  if (kind === 'ammo')
    return mk({ worth: 90, deadlineS: 150, stages: [{ verb: 'drop', site: post.id, crates: 1 }] })
  if (kind === 'villagers') {
    const n = rng.int(5, 8)
    return mk({
      worth: 70 * n,
      deadlineS: Math.round(lerp(190, 150, heat)),
      at: near(250, 520),
      people: n,
      stages: [
        { verb: 'board', people: n },
        { verb: 'deliver', to: 'any' },
      ],
    })
  }
  if (kind === 'crew_down') {
    const n = rng.int(2, 4)
    return mk({
      worth: 110 * n,
      deadlineS: Math.round(lerp(210, 165, heat)),
      at: near(350, 800),
      searchM: 260,
      people: n,
      stages: [{ verb: 'find' }, { verb: 'lift', people: n }, { verb: 'deliver', to: 'base' }],
    })
  }
  if (kind === 'rooftops') {
    const n = rng.int(6, 10)
    return mk({
      worth: 70 * n,
      deadlineS: 180,
      at: near(300, 700),
      people: n,
      stages: [
        { verb: 'lift', people: n },
        { verb: 'deliver', to: 'any' },
      ],
    })
  }
  if (kind === 'cut_off')
    return mk({
      big: true,
      worth: 900,
      deadlineS: 230,
      strength: 4,
      stages: [{ verb: 'land', site: post.id, teams: 3 }],
    })
  if (kind === 'hostages') {
    const n = rng.int(4, 7)
    return mk({
      big: true,
      worth: 200 * n,
      deadlineS: 250,
      at: near(500, 900),
      people: n,
      stages: [
        { verb: 'land', teams: 1 },
        { verb: 'hold', s: 30 },
        { verb: 'board', people: n },
        { verb: 'deliver', to: 'base' },
      ],
    })
  }
  const n = rng.int(14, 18)
  return mk({
    big: true,
    kind: 'flood_night',
    worth: 75 * n,
    deadlineS: 280,
    at: near(400, 900),
    people: n,
    stages: [
      { verb: 'lift', people: n },
      { verb: 'deliver', to: 'any' },
    ],
  })
}
