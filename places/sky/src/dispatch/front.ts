import type { Front, Tour, Day, Task, Event, Point, Location, Post, Cabin, Call } from './types'
// One day at the front: posts under pressure, men in camps, fuel in drums. Pure state, no clock, no DOM, no Three.js.
// The game flies the helicopter and calls act.* when it has landed. tick() does everything else.
import { planDay, dist } from './plan.js'
import {
  BURN,
  CAMP,
  DAY,
  FLY,
  FUEL,
  GUN,
  HELIS,
  LIFT,
  LIMITS,
  LOAD,
  MARKS,
  POST,
  PROMISE,
  RESERVE,
  SCORE,
  TWISTS,
} from '../tuning.js'

const kit = (tour: Tour, k: string) => tour.kit.filter((x) => x === k).length
export const spec = (tour: Tour) => {
  const h = HELIS[tour.heli]
  return {
    ...h,
    id: tour.heli,
    tankL: Math.round(h.tankL * (1 + 0.25 * kit(tour, 'aux_tank'))),
    liftKg: Math.round(h.liftKg * (1 + 0.1 * kit(tour, 'blades'))),
    hull: Math.round(h.hull * (1 + 0.35 * kit(tour, 'armour'))),
    winch: ('winch' in h && h.winch) || kit(tour, 'winch') > 0,
  }
}

export function startDay(front: Front, tour: Tour): Day {
  const plan = planDay(front, { seed: tour.seed, day: tour.day, season: tour.season, lastBig: tour.lastBig })
  const by = (id: string) => front.sites.find((s) => s.id === id)!
  const H = spec(tour)
  const camps: Day['camps'] = {}
  for (const c of front.sites.filter((s) => s.kind === 'camp'))
    camps[c.id] = { ready: CAMP.teams + kit(tour, 'reserves'), resting: [] }
  camps.base = { ready: CAMP.baseTeams, resting: [] }
  const fuel = { ...plan.fuel }
  fuel.base += 260 * kit(tour, 'bowser')
  const toPost = (c: string) => Math.min(...plan.posts.map((p) => dist(by(c), by(p))))
  Object.keys(camps)
    .filter((c) => c !== 'base')
    .sort((a, b) => toPost(a) - toPost(b))
    .slice(0, kit(tour, 'field_pump'))
    .forEach((c) => (fuel[c] += 360))
  for (const id in fuel)
    fuel[id] += Math.round((tour.leftFuel?.[front.key]?.[id] || 0) * FUEL.overnight * 0.5)
  const park = tour.parkAt && camps[tour.parkAt] ? tour.parkAt : plan.hub,
    b = by(park) // you wake up where you parked
  return {
    plan,
    t: 0,
    over: false,
    posts: plan.posts.map((id) => ({
      id,
      teams: Array.from({ length: POST.garrison }, () => ({ onS: 0 })),
      hold: POST.holdStart,
      contact: null,
      ammoLow: false,
      wounded: 0,
      woundedS: 0,
      lost: false,
      leaving: 0,
      hurtS: 0,
    })),
    camps,
    fuel,
    tasks: [],
    done: [],
    promises: [],
    queue: { contacts: plan.contacts.slice(), tasks: plan.tasks.slice(), trucks: plan.trucks.slice() },
    heli: {
      at: park,
      x: b.x,
      z: b.z,
      fuelL: Math.round(H.tankL * 0.8),
      hull: 1,
      teams: 0,
      tired: 0,
      wounded: 0,
      people: 0,
      crates: 0,
      drums: 0,
      loaded: false,
    },
    stats: {
      landed: 0,
      held: 0,
      lost: 0,
      home: 0,
      wounded: 0,
      litres: 0,
      metres: 0,
      legs: 0,
      empty: 0,
      broken: 0,
      kept: 0,
    },
  }
}

// ---------- questions the radio board asks
export const siteOf = (front: Front, D: Day, id: string): Location =>
  front.sites.find((s) => s.id === id) ||
  (() => {
    const t = [...D.tasks, ...D.done].find((q) => q.id === id)
    return t
      ? {
          ...(t.at || front.sites.find((s) => s.id === t.post)!),
          id,
          kind: 'task',
          en: t.kind.replaceAll('_', ' '),
        }
      : null!
  })()
export const postOf = (D: Day, id: string) => D.posts.find((p) => p.id === id)!
export const worthOf = (p: Post) =>
  p.teams.reduce((s, t) => s + (t.onS > POST.tiredAfterS ? POST.tiredWorth : 1), 0) *
  (p.ammoLow ? POST.noAmmoWorth : 1)
/** Attack strength right now: a door gun on them takes one off. */
export const pressureOf = (p: Post) =>
  p.contact ? Math.max(1, p.contact.strength - ((p.contact.pinnedS ?? 0) > 0 ? GUN.worth : 0)) : 0
export const drainOf = (tour: Tour, D: Day, p: Post) => {
  if (!p.contact || p.lost) return 0
  const a = pressureOf(p),
    d = worthOf(p)
  if (d >= a) return 0
  const pr = D.promises.some((q) => q.post === p.id) ? PROMISE.drain : p.broken ? PROMISE.brokenDrain : 1
  return (
    ((100 / p.contact.fallS) * ((a - d) / Math.max(1, p.contact.strength - 1)) * pr) /
    (1 + 0.15 * kit(tour, 'sandbags'))
  )
}
export const timeLeft = (tour: Tour, D: Day, p: Post) => {
  const d = drainOf(tour, D, p)
  return d > 0 ? p.hold / d : Infinity
}
export const teamsNeeded = (p: Post) =>
  p.contact && !p.lost ? Math.max(0, Math.ceil(p.contact.strength - worthOf(p) - 0.01)) : 0
export const kgAboard = (h: Cabin) =>
  (h.teams + h.tired) * LOAD.teamSize * LOAD.personKg +
  (h.wounded + h.people) * LOAD.personKg +
  h.crates * LOAD.crateKg +
  h.drums * LOAD.drumKg
export const seatsUsed = (h: Cabin) => (h.teams + h.tired) * LOAD.teamSize + h.wounded + h.people
export const liftNow = (front: Front, tour: Tour, D: Day) => {
  const u = D.t / DAY.lengthS,
    hot = D.plan.twists.includes('heat') && u > LIFT.hotFrom && u < LIFT.hotTo
  return spec(tour).liftKg * (front.kind === 'hills' ? LIFT.hills : 1) * (hot ? LIFT.hotAfternoon : 1)
}
/** Kilograms still free. Negative: it will not leave the ground. */
export const liftFree = (front: Front, tour: Tour, D: Day) =>
  liftNow(front, tour, D) - kgAboard(D.heli) - D.heli.fuelL * LOAD.fuelKgPerL
export const teamsThatFit = (front: Front, tour: Tour, D: Day, fuelL = D.heli.fuelL) => {
  const h = D.heli,
    seats = Math.floor((spec(tour).seats - seatsUsed(h)) / LOAD.teamSize),
    kg = liftNow(front, tour, D) - kgAboard(h) - fuelL * LOAD.fuelKgPerL
  return Math.max(0, Math.min(seats, Math.floor(kg / (LOAD.teamSize * LOAD.personKg) + 1e-9)))
}
export const slowNow = (D: Day) =>
  (D.plan.squall && D.t > D.plan.squall.t && D.t < D.plan.squall.t + D.plan.squall.lengthS
    ? FLY.squallSpeed
    : 1) * (D.plan.twists.includes('fog_dawn') && D.t < DAY.lengthS * 0.23 ? FLY.fogSpeed : 1)
/** Seconds and litres for a straight leg, landing included: high and fast, then low for the last stretch to a post or a task. The board shows these for every call. */
export function leg(_front: Front, tour: Tour, D: Day, from: Point, to: Point & { kind: string }) {
  const m = dist(from, to),
    H = spec(tour),
    k = slowNow(D),
    dark = D.t > D.plan.darkAtS && !kit(tour, 'lamp') ? 3 : 0
  const low = to.kind === 'post' || to.kind === 'task' ? Math.min(m, FLY.lowNearPostM) : 0
  const air = (low / H.lowMps + (m - low) / H.highMps) / k,
    load = Math.min(1, kgAboard(D.heli) / H.liftKg)
  return {
    m,
    s: air + FLY.climbS + FLY.approachS + dark,
    litres:
      H.burnLps *
      (air * (BURN.empty + (BURN.full - BURN.empty) * load) + (FLY.approachS + dark) * BURN.hover),
  }
}
export const clock = (D: Day) => {
  const h = DAY.clockFrom + (DAY.clockTo - DAY.clockFrom) * Math.min(1.05, D.t / DAY.lengthS)
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`
}

/** Everything that wants you, worst first. This is the radio board. */
export function calls(front: Front, tour: Tour, D: Day) {
  const out: Call[] = []
  const here = D.heli
  const row = (kind: string, site: Location, left: number, o: Partial<Call> & { worth: number }) => {
    const l = leg(front, tour, D, here, site)
    out.push({
      kind,
      site: site.id,
      en: site.en,
      leftS: left,
      flyS: l.s,
      litresOut: Math.round(l.litres),
      km: Math.round(l.m / 100),
      late: l.s > left,
      ...o,
    })
  }
  for (const p of D.posts) {
    const s = siteOf(front, D, p.id)
    if (p.leaving > 0) row('pull_out', s, p.leaving, { teams: p.teams.length, worth: 80 * p.teams.length })
    else if (!p.lost && teamsNeeded(p))
      row('reinforce', s, timeLeft(tour, D, p), {
        teams: teamsNeeded(p),
        hold: p.hold,
        worth: SCORE.held * p.contact!.strength,
      })
    if (p.wounded && !p.lost)
      row('wounded', s, p.woundedS, { people: p.wounded, worth: SCORE.wounded * p.wounded })
  }
  for (const t of D.tasks)
    row(t.kind, siteOf(front, D, t.id), t.leftS, {
      worth: t.worth,
      people: t.people,
      big: t.big,
      stage: t.stage,
    })
  return out.sort((a, b) => a.leftS - b.leftS)
}

// When the last usable litre leaves a pump, dispatch the same reserve
// carried by the field van. Scheduled deliveries always take priority.
function reserveTruck(d: Day) {
  if (!d.queue.trucks.length && !Object.values(d.fuel).some((n) => n >= 1)) {
    d.queue.trucks.push({ t: d.t + FUEL.fieldS, litres: FUEL.fieldL })
  }
}

// ---------- time
const bump = (tour: Tour, by: number) => {
  tour.streak = Math.max(1, Math.min(SCORE.streakCap, +(tour.streak + by).toFixed(2)))
  tour.bestStreak = Math.max(tour.bestStreak, tour.streak)
}
const gain = (tour: Tour, pts: number) => {
  const g = Math.round(pts * tour.streak)
  tour.score += g
  return g
}

/** Moves the day on by dt seconds. Returns what happened, for the radio, the sound and the screen. */
export function tick(front: Front, tour: Tour, D: Day, dt: number) {
  const ev: Event[] = [],
    say = (kind: string, o: Partial<Event> = {}) => ev.push({ kind, ...o })
  if (D.over) return ev
  D.t += dt
  while (D.queue.contacts.length && D.queue.contacts[0].t <= D.t) {
    const c = D.queue.contacts.shift()!
    const open = D.posts.filter((p) => p.contact).length
    let p: Post | undefined = postOf(D, c.post)
    if (p.lost || p.contact) p = D.posts.find((q) => !q.lost && !q.contact)
    if (p && open < LIMITS.openContacts) {
      p.contact = { strength: c.strength, fallS: c.fallS, pushS: 0, forS: 0 }
      say('contact', { post: p.id, strength: c.strength })
    }
  }
  while (D.queue.trucks.length && D.queue.trucks[0].t <= D.t) {
    const k = D.queue.trucks.shift()!
    D.fuel.base += k.litres
    say('truck', { litres: k.litres })
  }
  while (D.queue.tasks.length && D.queue.tasks[0].t <= D.t) {
    const t: Task = { ...D.queue.tasks.shift()!, leftS: 0, stage: 0, doneN: 0, holdS: 0 }
    t.leftS = t.deadlineS
    const p = postOf(D, t.post)
    if (p.lost && !t.at) continue
    if (t.kind === 'ammo') {
      if (p.ammoLow) continue
      p.ammoLow = true
    }
    if (t.kind === 'cut_off' && !p.contact)
      p.contact = { strength: t.strength!, fallS: 215, pushS: 0, forS: 0 }
    D.tasks.push(t)
    say('task', { task: t.id, type: t.kind })
  }
  for (const id in D.camps) {
    const c = D.camps[id]
    for (let i = c.resting.length - 1; i >= 0; i--)
      if ((c.resting[i] -= dt) <= 0) {
        c.resting.splice(i, 1)
        c.ready++
      }
  }
  for (const p of D.posts) {
    if (p.leaving > 0) {
      p.leaving -= dt
      if (p.leaving <= 0 || !p.teams.length) {
        p.leaving = 0
        p.walked = p.teams.length
        p.teams = []
        say('walked', { post: p.id })
      }
      continue
    }
    if (p.lost) continue
    for (const t of p.teams) t.onS += p.contact ? dt : dt * 0.35
    if (p.contact) {
      const k = p.contact,
        d = drainOf(tour, D, p)
      k.forS += dt
      if (k.pinnedS && k.pinnedS > 0) k.pinnedS -= dt
      if (d > 0) {
        k.pushS = 0
        p.hold -= d * dt
        p.hurtS += dt
        if (!p.wounded && p.hurtS > POST.woundedAfterS && !p.hurtDone) {
          p.hurtDone = true
          p.wounded =
            POST.woundedN[0] +
            ((D.plan.day * 7 + D.plan.posts.indexOf(p.id) * 5 + D.stats.held) %
              (POST.woundedN[1] - POST.woundedN[0] + 1))
          p.woundedS = POST.woundedClockS + 60 * kit(tour, 'medic')
          say('wounded', { post: p.id, n: p.wounded })
        }
      } else if ((k.pushS += dt) >= POST.pushS) {
        p.contact = null
        p.hurtS = 0
        p.hurtDone = false
        D.stats.held++
        tour.stats.held++
        const pts = gain(tour, SCORE.held * k.strength * (1 + (1 - p.hold / 100)))
        say('held', { post: p.id, pts })
        for (const t of D.tasks.filter((q) => q.kind === 'cut_off' && q.post === p.id)) finish(tour, D, t, ev)
      }
      if (p.hold <= 0) {
        p.hold = 0
        p.lost = true
        p.contact = null
        p.leaving = POST.leaveS
        D.stats.lost++
        tour.stats.lost++
        tour.marks--
        tour.streak = 1
        D.promises = D.promises.filter((q) => q.post !== p.id)
        say('lost', { post: p.id, marks: tour.marks })
        for (const t of D.tasks.filter((q) => !q.at && q.post === p.id)) drop(D, t)
      }
    } else p.hold = Math.min(100, p.hold + POST.recoverPerS * dt)
    if (p.wounded && (p.woundedS -= dt) <= 0) {
      p.wounded = 0
      if (p.teams.length > 1) p.teams.pop()
      bump(tour, -0.3)
      say('wounded_by_road', { post: p.id })
    } // nobody dies on screen: they go out by road, and the post is a team short
  }
  for (const t of [...D.tasks]) {
    if (!t.aboard) t.leftS -= dt
    const st = t.stages[t.stage]
    if (st?.verb === 'hold' && (t.holdS += dt) >= st.s!) next(t)
    if (t.leftS <= 0) {
      drop(D, t)
      if (t.kind === 'ammo') postOf(D, t.post).ammoLow = false
      bump(tour, -0.2)
      say('task_lost', { task: t.id })
    }
  }
  for (const q of [...D.promises])
    if ((q.leftS -= dt) <= 0) {
      D.promises.splice(D.promises.indexOf(q), 1)
      const p = postOf(D, q.post)
      if (teamsNeeded(p)) {
        p.broken = true
        D.stats.broken++
        bump(tour, -0.3)
        say('promise_broken', { post: q.post })
      }
    }
  if (tour.marks <= 0) {
    D.over = true
    tour.over = { front: front.key, day: tour.day, why: 'line' }
    say('tour_over')
  } else if (D.t >= DAY.lengthS && (!D.posts.some((p) => p.contact) || D.t > DAY.lengthS + DAY.overtimeS)) {
    D.over = true
    say('day_over')
  }
  return ev
}
const next = (t: Task) => {
  t.stage++
  t.holdS = 0
}
const drop = (D: Day, t: Task) => {
  D.tasks = D.tasks.filter((q) => q !== t)
  D.done.push(t)
  if (t.teams) D.camps.base.resting.push(...Array(t.teams).fill(CAMP.restS))
  t.teams = 0
} // a team that went in walks out and is back later
function finish(tour: Tour, D: Day, t: Task, ev?: Event[]) {
  if (!D.tasks.includes(t)) return
  drop(D, t)
  t.won = true
  tour.stats.tasks++
  const pts = gain(tour, t.worth)
  ev?.push({ kind: 'task_done', task: t.id, pts })
}

// ---------- what you do on the ground. Each returns false if it cannot be done.
export const act = {
  /** Call on every landing, before loading or unloading. A full cabin builds the streak, an empty one spends it. */
  landed(front: Front, tour: Tour, D: Day, id: string, metres = 0) {
    const s = siteOf(front, D, id),
      h = D.heli
    const full = seatsUsed(h) + h.crates + h.drums > 0
    if (metres > 120) {
      D.stats.legs++
      if (full) bump(tour, SCORE.streakUp)
      else {
        D.stats.empty++
        bump(tour, -SCORE.streakEmpty)
      }
      const km = Math.floor((tour.stats.metres + metres) / 100) - Math.floor(tour.stats.metres / 100)
      tour.stats.metres += metres
      tour.score += km * SCORE.perRealKm
    }
    Object.assign(h, { at: id, x: s.x, z: s.z })
    return full
  },
  burn(D: Day, litres: number) {
    D.heli.fuelL = Math.max(0, D.heli.fuelL - litres)
    D.stats.litres += litres
    return D.heli.fuelL > 0
  },
  refuel(front: Front, tour: Tour, D: Day, litres: number) {
    const h = D.heli,
      have = D.fuel[h.at] || 0,
      room = spec(tour).tankL - h.fuelL,
      kg = Math.max(0, liftFree(front, tour, D)) / LOAD.fuelKgPerL
    const n = Math.max(0, Math.min(litres, have, room, kg))
    if (n < 1) return 0
    h.fuelL += n
    D.fuel[h.at] -= n
    reserveTruck(D)
    return n
  },
  dump(D: Day, litres: number) {
    const h = D.heli
    const n = Math.min(litres, h.fuelL)
    h.fuelL -= n
    if (D.fuel[h.at] !== undefined) D.fuel[h.at] += n
    return n
  }, // pump fuel back out to make room for a team
  board(front: Front, tour: Tour, D: Day, n = 1) {
    const c = D.camps[D.heli.at]
    n = Math.min(n, c?.ready || 0, teamsThatFit(front, tour, D))
    if (n < 1) return 0
    c.ready -= n
    D.heli.teams += n
    return n
  },
  /** Teams leave you: at a post they join the line, at a camp they rest. Wounded and villagers go to a camp or the base. */
  unload(_front: Front, tour: Tour, D: Day) {
    const h = D.heli,
      p = postOf(D, h.at),
      c = D.camps[h.at],
      ev = []
    let pts = 0
    if (p && !p.lost && h.teams) {
      for (let i = 0; i < h.teams; i++) p.teams.push({ onS: 0 })
      pts += gain(tour, SCORE.teamLanded * h.teams * (p.contact ? 1 + (1 - p.hold / 100) : 0.5))
      D.stats.landed += h.teams
      tour.stats.landed += h.teams
      const q = D.promises.find((r) => r.post === p.id)
      if (q) {
        D.promises.splice(D.promises.indexOf(q), 1)
        D.stats.kept++
        tour.stats.kept++
        pts += gain(tour, PROMISE.bonus)
        ev.push('kept')
      }
      h.teams = 0
    }
    if (c) {
      c.resting.push(...Array(h.tired).fill(CAMP.restS))
      c.ready += h.teams
      pts += gain(tour, SCORE.relief * h.tired)
      if (h.wounded) {
        pts += gain(tour, SCORE.wounded * h.wounded)
        D.stats.wounded += h.wounded
        tour.stats.wounded += h.wounded
      }
      h.tired = h.teams = h.wounded = 0
      if (h.drums) {
        D.fuel[h.at] += h.drums * LOAD.drumL
        pts += gain(tour, SCORE.drum * h.drums)
        h.drums = 0
      }
      for (const t of [...D.tasks]) {
        const st = t.stages[t.stage]
        if (t.aboard && st?.verb === 'deliver' && (st.to === 'any' || st.to === h.at)) {
          h.people -= t.aboard
          t.home = (t.home || 0) + t.aboard
          t.aboard = 0
          tour.stats.home += t.people && t.home >= t.people ? t.people : 0
          if (t.home >= t.people!) finish(tour, D, t)
          else t.stage--
        }
      }
    }
    const t = D.tasks.find((q) => q.id === h.at)
    if (t && t.stages[t.stage]?.verb === 'land' && h.teams) {
      t.teams = (t.teams || 0) + h.teams
      h.teams = 0
      if (t.teams >= t.stages[t.stage].teams!) next(t)
    }
    return { pts, ev }
  },
  /** Take people off a post: the wounded first, then teams that are tired, or everyone if it is being left. */
  pickup(front: Front, tour: Tour, D: Day, what = 'wounded') {
    const h = D.heli,
      p = postOf(D, h.at),
      free = () =>
        Math.min(spec(tour).seats - seatsUsed(h), Math.floor(liftFree(front, tour, D) / LOAD.personKg + 1e-9))
    if (!p) return 0
    if (what === 'wounded') {
      const n = Math.min(p.wounded, Math.max(0, free()))
      p.wounded -= n
      h.wounded += n
      return n
    }
    let k = 0
    const keep = p.leaving ? 0 : p.contact ? Math.ceil(p.contact.strength) : 1
    const order = [...p.teams].sort((a, b) => b.onS - a.onS)
    for (const t of order) {
      if (p.teams.length <= keep || free() < LOAD.teamSize || (!p.leaving && t.onS < POST.tiredAfterS * 0.6))
        break
      p.teams.splice(p.teams.indexOf(t), 1)
      h.tired++
      k++
    }
    if (p.leaving && k) tour.score += 80 * k
    return k
  },
  /** People of a task: villagers, a crew, hostages. Lift is the winch or a low hover, and takes longer. */
  collect(front: Front, tour: Tour, D: Day): number {
    const h = D.heli,
      t = D.tasks.find((q) => q.id === h.at),
      st = t?.stages[t.stage]
    if (!t || !st) return 0
    if (st.verb === 'find') {
      next(t)
      return act.collect(front, tour, D)
    }
    if (st.verb !== 'board' && st.verb !== 'lift') return 0
    const n = Math.min(
      t.people! - (t.home || 0) - (t.aboard || 0),
      spec(tour).seats - seatsUsed(h),
      Math.max(0, Math.floor(liftFree(front, tour, D) / LOAD.personKg + 1e-9)),
    )
    if (n < 1) return 0
    h.people += n
    t.aboard = (t.aboard || 0) + n
    next(t)
    return n
  },
  crate(D: Day, n = 1) {
    if (D.camps[D.heli.at]) {
      D.heli.crates += n
      return true
    }
    return false
  },
  dropCrate(_front: Front, tour: Tour, D: Day, id: string) {
    const p = postOf(D, id)
    if (!p || !D.heli.crates) return false
    D.heli.crates--
    if (!p.ammoLow) return false
    p.ammoLow = false
    const t = D.tasks.find((q) => q.kind === 'ammo' && q.post === id)
    if (t) finish(tour, D, t)
    return true
  },
  hookDrums(_tour: Tour, D: Day, n: number) {
    const h = D.heli
    n = Math.min(n, Math.floor((D.fuel[h.at] || 0) / LOAD.drumL))
    if (n < 1) return 0
    D.fuel[h.at] -= n * LOAD.drumL
    h.drums += n
    reserveTruck(D)
    return n
  },
  /** "On my way." Costs nothing until you are late. */
  promise(front: Front, tour: Tour, D: Day, id: string) {
    const p = postOf(D, id),
      max = PROMISE.max + kit(tour, 'radio')
    if (!p || !teamsNeeded(p) || D.promises.length >= max || D.promises.some((q) => q.post === id))
      return false
    const eta = promiseEta(front, tour, D, id)
    D.promises.push({ post: id, leftS: eta * PROMISE.slack + 8 })
    return true
  },
  /** The door gun has kept their heads down for GUN.aimS seconds near this post. */
  pin(D: Day, id: string) {
    const p = postOf(D, id)
    if (!canFire(D) || !p?.contact) return false
    p.contact.pinnedS = GUN.pinnedS
    return true
  },
  hit(D: Day, share: number) {
    D.heli.hull = Math.max(0, D.heli.hull - share)
    return D.heli.hull > 0
  },
  repair(D: Day) {
    D.heli.hull = 1
  },
  /** The helicopter is gone. Crew walk away, a spare is flown in to the base, and the line has one mark less. */
  wreck(front: Front, tour: Tour, D: Day) {
    tour.marks--
    tour.streak = 1
    tour.stats.wrecks++
    const b = front.sites[0]
    Object.assign(D.heli, {
      at: 'base',
      x: b.x,
      z: b.z,
      fuelL: spec(tour).tankL * 0.4,
      hull: 1,
      teams: 0,
      tired: 0,
      wounded: 0,
      people: 0,
      crates: 0,
      drums: 0,
    })
    for (const t of D.tasks)
      if (t.aboard) {
        t.aboard = 0
        t.stage = Math.max(0, t.stage - 1)
      }
    if (tour.marks <= 0) {
      D.over = true
      tour.over = { front: front.key, day: tour.day, why: 'aircraft' }
    }
    return tour.marks > 0
  },
  closePass(tour: Tour, closeness: number) {
    const g = gain(
      tour,
      SCORE.closePass[0] + (SCORE.closePass[1] - SCORE.closePass[0]) * Math.max(0, Math.min(1, closeness)),
    )
    tour.stats.close++
    return g
  },
}
/** Seconds to pick up what is missing and be there: what a promise is measured against. */
export function promiseEta(front: Front, tour: Tour, D: Day, id: string) {
  const p = postOf(D, id),
    s = siteOf(front, D, id),
    h = D.heli
  if (h.teams >= 1) return leg(front, tour, D, h, s).s
  const c = Object.keys(D.camps)
    .filter((k) => D.camps[k].ready)
    .map((k) => siteOf(front, D, k))
  return c.length
    ? Math.min(
        ...c.map(
          (k) => leg(front, tour, D, h, k).s + FLY.boardS * teamsNeeded(p) + leg(front, tour, D, k, s).s,
        ),
      )
    : 120
}
export const canFire = (D: Day) => D.heli.teams + D.heli.tired > 0 // the door gun works only while soldiers are aboard
export const lowFuel = (tour: Tour, D: Day) => D.heli.fuelL < spec(tour).tankL * RESERVE
export { MARKS, TWISTS }
