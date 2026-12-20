import { obstruction } from '../world/props'
import { HAZARD as H, LIMITS, DANGER, GUN, STEP_S as dt } from '../tuning'
import { distance, type World, type Point, type Front, clamp } from '../world/world'
import { act, spec, canFire, postOf } from '../dispatch/front'
import { aircraft } from './flight'
import type { Run } from './run'
type Hazard = Point & { kind: string; b: Point; top: number; seen: number; pass: boolean }
export type Nest = Point & { post: string; age: number; retreat: number }
type Shot = { a: Point; b: Point; post: string; left: number; active: boolean }
export function perimeter(front: Front) {
  const obstacles: Hazard[] = []
  function add(a: Point, b: Point, kind: string, top: number) {
    obstacles.push({ x: a.x, z: a.z, b, kind, top, seen: 0, pass: false })
  }
  for (const line of front.wires)
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i],
        n = Math.ceil(Math.hypot(u - x, v - z) / H.spacingM)
      let a = { x, z }
      for (let j = 1; j <= n; j++) {
        const b = { x: x + ((u - x) * j) / n, z: z + ((v - z) * j) / n }
        add(a, b, 'Power line', H.wireTopM)
        a = b
      }
    }
  for (const s of front.sites)
    if (s.kind !== 'post') {
      const p = { x: s.x - 122, z: s.z + 75 },
        q = { x: s.x + 174, z: s.z - 146 }
      add(p, p, 'Phone mast', H.mastTopM)
      if (front.kind === 'plain') add(q, q, 'Brick kiln', H.chimneyTopM)
    }
  const shots: Shot[] = Array.from({ length: LIMITS.guns }, () => ({
    a: { x: 0, z: 0 },
    b: { x: 0, z: 0 },
    post: '',
    left: 0,
    active: false,
  }))
  return {
    obstacles,
    shots,
    nests: [] as Nest[],
    safe: 0,
    warning: '',
    cool: 0,
    aim: 0,
    lockX: 0,
    lockZ: 0,
    lock: '',
    door: false,
    hit: '',
    grace: 0,
    tree: 0,
    burst: 0,
  }
}
export function lineDistance(a: Point, b: Point, p: Point) {
  const x = b.x - a.x,
    z = b.z - a.z,
    u = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))
  return Math.hypot(p.x - a.x - u * x, p.z - a.z - u * z)
}
export function clearLine(a: Point, b: Point, neighbors: Point[]) {
  for (const p of neighbors) if (lineDistance(a, b, p) <= H.exclusionM) return false
  return true
}
export function protectedArea(w: World, r: Run, a: Point, b: Point) {
  if (!clearLine(a, b, w.homes)) return true
  for (const t of r.D.tasks)
    if (t.at && lineDistance(a, b, t.at) <= H.exclusionM + H.groupRadiusM) return true
  return false
}
export function knock(w: World, r: Run, share: number, label: string) {
  const h = r.haz
  if (h.safe > 0) return
  h.safe = DANGER.safeS
  h.hit = label + ' · Hull damaged'
  if (!act.hit(r.D, (share * 100) / spec(r.T).hull)) {
    act.wreck(w.front, r.T, r.D)
    r.f = aircraft(w.front.sites[0], r.T.heli)
    r.guide = false
    r.busy = r.wait = r.metres = 0
    h.hit = 'Crew safe. Spare ready at base. One mark lost.'
  }
}
function nearMiss(r: Run, d: number) {
  if (r.f.speed < H.passMps || d >= DANGER.closeM) return false
  const pts = act.closePass(r.T, 1 - d / DANGER.closeM)
  r.haz.hit = 'Close pass +' + pts
  return true
}
export function hazards(w: World, r: Run, fire: boolean, aim?: Point) {
  const { f, D, haz: h } = r
  h.safe -= dt
  h.cool -= dt
  h.burst -= dt
  const warn = (label: string) => {
    if (!h.warning.includes(label)) h.warning += (h.warning ? ' · ' : '') + label
  }
  h.warning = ''
  h.door = false
  for (const o of h.obstacles) {
    if (o.kind === 'Brick kiln' && w.season === 'monsoon') continue
    const d = lineDistance(o, o.b, f)
    if (f.landed || d > H.warningM) {
      o.seen = 0
      o.pass = false
      continue
    }
    o.seen += dt
    warn(o.kind)
    if (!f.low || f.landed || o.seen < LIMITS.hazardSeenS || f.up > o.top) continue
    if (d < H.hitM && h.safe <= 0) {
      knock(w, r, o.kind === 'Power line' ? DANGER.wireHull : DANGER.treeHull, o.kind)
      f.vx *= -0.5
      f.vz *= -0.5
      f.high = true
      r.guide = false
    } else if (d > H.hitM && !o.pass) o.pass = nearMiss(r, d - H.hitM)
  }
  if (!f.safe && f.speed < 6 && !w.near(f.x, f.z, 32) && obstruction(w, f.x, f.z, H.treeM) === 'Trees') {
    warn('Trees')
    h.tree += dt
    if (h.tree >= LIMITS.hazardSeenS && !f.high) {
      knock(w, r, DANGER.treeHull, 'Trees')
      f.high = true
    }
  } else h.tree = 0
  let best: Nest | undefined,
    score = Infinity
  for (const p of D.posts) {
    if (!p.contact) continue
    const s = w.front.sites.find((s) => s.id === p.id)!
    if (!h.nests.some((n) => n.post === p.id)) {
      for (let i = 0; i < (p.contact.strength >= 4 ? 2 : 1); i++) {
        const a = ((s.out! + i * 35) * Math.PI) / 180
        h.nests.push({
          x: s.x + Math.sin(a) * H.nestM,
          z: s.z + Math.cos(a) * H.nestM,
          post: p.id,
          age: 0,
          retreat: 0,
        })
      }
    }
  }
  for (let i = h.nests.length - 1; i >= 0; i--) {
    const n = h.nests[i],
      p = postOf(D, n.post),
      k = p.contact
    if (!k) {
      if ((n.retreat += dt) > 3) h.nests.splice(i, 1)
      continue
    }
    const d = distance(n, f)
    if (d > H.warningM) {
      n.age = 0
      continue
    }
    if (!f.landed) n.age += dt
    else n.age = 0
    warn('Nest')
    if (d > GUN.rangeM || !f.low || (k.pinnedS ?? 0) > 0 || protectedArea(w, r, n, f)) continue
    const error = aim ? distance(n, aim) : d
    if (error < score && (!aim || error <= H.aimM) && canFire(D)) {
      best = n
      score = error
    }
    const shot = h.shots.find((q) => !q.active)
    if (!shot || n.age < LIMITS.hazardSeenS || h.cool > 0 || f.landed) continue
    const u = f.x + f.vx * LIMITS.warnS,
      v = f.z + f.vz * LIMITS.warnS
    shot.b.x = u
    shot.b.z = v
    if (!w.inside(u, v) || protectedArea(w, r, n, shot.b)) continue
    shot.a.x = n.x
    shot.a.z = n.z
    shot.post = p.id
    shot.active = true
    shot.left = LIMITS.warnS + dt
    h.cool = H.shotEveryS
  }
  if (!best || best.post !== h.lock || best.x !== h.lockX || best.z !== h.lockZ || !fire) h.aim = 0
  h.lock = best?.post || ''
  h.lockX = best?.x ?? 0
  h.lockZ = best?.z ?? 0
  if (best && fire) {
    h.door = true
    h.aim += dt
    if (h.aim >= GUN.aimS && act.pin(D, best.post)) {
      h.aim = 0
      h.hit = 'Heads down · ' + GUN.pinnedS + ' seconds'
    }
  }
  for (const q of h.shots)
    if (q.active) {
      const p = postOf(D, q.post)
      if (!p.contact || p.contact.pinnedS! > 0 || protectedArea(w, r, q.a, q.b)) {
        q.active = false
        continue
      }
      const was = q.left
      q.left -= dt
      if (was > 0 && q.left <= 0) {
        const d = distance(q.b, f)
        if (f.low && !f.landed && d < H.hitM && !protectedArea(w, r, q.a, f))
          knock(w, r, DANGER.shotHull, 'Shot')
        else if (d > H.hitM) nearMiss(r, d - H.hitM)
        h.burst = 0.16
      }
      if (q.left < -0.16) q.active = false
    }
}
