import routes from '../../../../public/places/rivers/world/routes.json'
import bridges from '../../../../public/places/rivers/world/bridges.json'
import { Site } from '../jobs/world'
import { nearest, World, Point, distance, hash, clamp } from '../world/world'
import { COMBAT, SEPARATION as S, ARCADE as A, BOATS, STEP_S as dt, DRIVE } from '../tuning'
import { act, Run } from '../jobs/run'
import { stage } from '../jobs/stages'
import { raft } from './sea'
import { Boat, sizes, navigable } from './boat'

export type Body = Point & { yaw: number; key: string }
type Normal = { x: number; z: number }
// Return the separation and, on contact, the axis that moves a out of b.
// Traffic reserves its entire drawn footprint. Player damage uses the 80% waterline.
export function gap(a: Body, b: Body, scale = 1, out?: Normal) {
  const p = sizes[a.key],
    q = sizes[b.key],
    dx = a.x - b.x,
    dz = a.z - b.z
  const c = Math.abs(Math.cos(a.yaw - b.yaw)),
    s = Math.abs(Math.sin(a.yaw - b.yaw))
  const ax = Math.sin(a.yaw),
    az = Math.cos(a.yaw),
    bx = Math.sin(b.yaw),
    bz = Math.cos(b.yaw)
  const u = dx * ax + dz * az,
    v = dx * az - dz * ax,
    m = dx * bx + dz * bz,
    n = dx * bz - dz * bx
  const U = Math.abs(u) - scale * (p.l + c * q.l + s * q.w),
    V = Math.abs(v) - scale * (p.w + c * q.w + s * q.l)
  const M = Math.abs(m) - scale * (q.l + c * p.l + s * p.w),
    N = Math.abs(n) - scale * (q.w + c * p.w + s * p.l)
  const best = Math.max(U, V, M, N)
  if (out) {
    const sign = (best === U ? u : best === V ? v : best === M ? m : n) < 0 ? -1 : 1
    out.x = sign * (best === U ? ax : best === V ? az : best === M ? bx : bz)
    out.z = sign * (best === U ? az : best === V ? -ax : best === M ? bz : -bx)
  }
  return best
}
// Find the common time interval in which all four projections overlap.
// This catches crossing, overtaking and reversing boats, not just head-on traffic.
export function contactTime(b: Boat, h: Hazard) {
  const a = sizes[b.key],
    q = sizes[h.key],
    dx = h.x - b.x,
    dz = h.z - b.z
  const ax = Math.sin(b.yaw),
    az = Math.cos(b.yaw),
    bx = Math.sin(h.yaw),
    bz = Math.cos(h.yaw)
  const c = Math.abs(ax * bx + az * bz),
    s = Math.abs(ax * bz - az * bx)
  const vx = b.speed * ax + b.slip * az - h.velocity * bx,
    vz = b.speed * az - b.slip * ax - h.velocity * bz
  let entry = 0,
    exit = A.warningS
  for (let i = 0; i < 4; i++) {
    const x = i === 0 ? ax : i === 1 ? az : i === 2 ? bx : bz
    const z = i === 0 ? az : i === 1 ? -ax : i === 2 ? bz : -bx
    const radius =
      i === 0
        ? a.l + c * q.l + s * q.w
        : i === 1
          ? a.w + c * q.w + s * q.l
          : i === 2
            ? q.l + c * a.l + s * a.w
            : q.w + c * a.w + s * a.l
    const d = x * dx + z * dz,
      v = x * vx + z * vz
    if (Math.abs(v) < 1e-6) {
      if (Math.abs(d) > radius) return Infinity
      continue
    }
    const mid = d / v,
      half = radius / Math.abs(v)
    entry = Math.max(entry, mid - half)
    exit = Math.min(exit, mid + half)
    if (entry > exit) return Infinity
  }
  return entry
}
const paths = routes.map((r) => {
  let length = 0
  const segments = r.points
    .slice(1)
    .map(([x, z], i) => {
      const [u, v] = r.points[i],
        d = Math.hypot(x - u, z - v),
        start = length
      length += d
      return { x: u, z: v, dx: (x - u) / d, dz: (z - v) / d, d, start }
    })
    .filter((s) => s.d > 0)
  return { segments, length, type: r.traffic }
})
const piers = bridges.flatMap((b) => {
  const [x, z] = b.a,
    dx = b.b[0] - x,
    dz = b.b[1] - z,
    n = Math.max(2, Math.round(b.lengthM / 32))
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: x + (dx * i) / n,
    z: z + (dz * i) / n,
    key: 'bridge_pier',
    yaw: Math.atan2(dx, dz),
    span: i === n ? '' : b.style.includes('truss') ? 'bridge_span_truss' : 'bridge_span_girder',
    len: b.lengthM / n,
  }))
})
function hazard(body: Body) {
  return {
    ...body,
    age: 0,
    speed: 0,
    route: -1,
    along: 0,
    side: 1,
    lane: 0,
    berth: false,
    wait: 0,
    velocity: 0,
    touch: false,
    min: Infinity,
    passed: false,
    hit: false,
    span: '',
    len: 0,
  }
}
export type Hazard = ReturnType<typeof hazard>
function position(h: Hazard, w: World) {
  const r = paths[h.route],
    s = r.segments.find((s) => s.start + s.d >= h.along)
  if (!s) return false
  const u = s.x + s.dx * (h.along - s.start),
    v = s.z + s.dz * (h.along - s.start)
  const lane = h.lane * h.side
  h.x = u - s.dz * lane
  h.z = v + s.dx * lane
  h.yaw = Math.atan2(s.dx * h.side, s.dz * h.side)
  if (w.shore(h.x, h.z) < sizes[h.key].w + 1) {
    h.x = u
    h.z = v
  }
  return w.shore(h.x, h.z) > 0
}
const fleet: Record<string, string> = {
  launch: 'passenger_launch',
  steamer: 'paddle_steamer',
  ferry: 'k_type_ferry',
  trawler: 'sea_trawler',
  barge: 'bulkhead',
  bulkhead: 'bulkhead',
  lighter: 'bulkhead',
  seatruck: 'sea_trawler',
}
const kinds = [
  'hyacinth_mat',
  'hyacinth_mat',
  'buoy_green',
  'drift_log',
  'net_floats',
  'bamboo_stakes',
  'buoy_red',
  'katha_brush_pile',
  'bamboo_timber_raft',
]
export class Traffic {
  items = new Map<string, Hazard>()
  refresh = 0
  immune = A.reactS
  clear = true
  fouled = 0
  warning: Hazard | null = null
  slow = false
  message = ''
  until = 0
  private normal = { x: 0, z: 0 }
  private solid: Hazard[] = []
  steps?: Point & { yaw: number }
  private berthId = -1
  private first = true
  private mission?: Hazard
  // A rescue raft, stranded dingi or jetty is physical. It cannot damage either crew.
  private objective(run: Run) {
    const s = stage(run),
      target = raft(run)
    const camp = run.job?.type === 'hostage_rescue' && (s?.kind === 'reach' || s?.kind === 'hold')
    const tow = run.job?.type === 'tow' && (s?.kind === 'reach' || s?.kind === 'attach')
    const key = target ? 'rescue_raft' : camp ? 'terminal_pontoon' : tow ? 'dingi' : ''
    const at = target || s
    if (this.mission?.key !== key) {
      if (this.mission) {
        this.items.delete('objective')
        const i = this.solid.indexOf(this.mission)
        if (i >= 0) this.solid.splice(i, 1)
        this.mission = undefined
      }
      if (key && at) {
        this.mission = hazard({ x: at.x, z: at.z, key, yaw: 0 })
        this.mission.berth = true
        this.items.set('objective', this.mission)
        this.solid.push(this.mission)
      }
    }
    if (this.mission && at) {
      this.mission.x = at.x
      this.mission.z = at.z - (camp ? COMBAT.jettyOffsetM : 0)
    }
  }
  // Reject overlaps at creation and before committing any movement, even across different route IDs.
  private free(h: Hazard, pad: number) {
    const size = sizes[h.key]
    for (const other of this.solid) {
      if (h === other) continue
      const q = sizes[other.key],
        d = (size.l + size.w + q.l + q.w) / A.hullScale + pad
      if (Math.abs(h.x - other.x) > d || Math.abs(h.z - other.z) > d) continue
      if (gap(h, other, 1 / A.hullScale) < pad) return false
    }
    return true
  }
  private dock(d: Site, b: Boat, w: World) {
    if (d.id === this.berthId || distance(d, b) > A.spawnM) return
    this.berthId = d.id
    const p = nearest(d.x, d.z),
      a = Math.atan2(d.x - p.x, d.z - p.z)
    // The chart mooring is in navigable water. Attach shore props to the nearest real bank.
    this.steps = undefined
    let best = Infinity
    for (let i = 0; i < 24; i++) {
      const yaw = (i * Math.PI) / 12
      for (let r = 2; r <= Math.min(best, 120); r += 2) {
        const x = d.x - r * Math.sin(yaw),
          z = d.z - r * Math.cos(yaw)
        if (w.shore(x, z) <= 0) {
          this.steps = { x, z, yaw }
          best = r
          break
        }
      }
    }
    const add = (key: string, side: number, offset: number, i = 0, yaw = a) => {
      const x = d.x + side * Math.cos(a) - offset * Math.sin(a),
        z = d.z - side * Math.sin(a) - offset * Math.cos(a)
      const id = 'dock' + d.id + key + i
      if (this.items.has(id)) return
      const h = hazard({ x, z, key, yaw })
      h.berth = true
      if (gap(h, b, 1 / A.hullScale) < 1 || !this.free(h, 0.3)) return
      const { w: beam, l } = sizes[key]
      for (const t of [-l, 0, l]) if (w.shore(x + t * Math.sin(yaw), z + t * Math.cos(yaw)) < beam) return
      this.items.set(id, h)
      this.solid.push(h)
    }
    add('terminal_pontoon', 0, 17)
    if (d.fuel === true) add('fuel_barge', 18, 10)
    if (d.food) add('tea_boat', -17, 11)
    if (d.key === 'sadarghat' || d.key === 'barishal') {
      add('passenger_launch', -42, -5, 0, a - 0.36)
      add('passenger_launch', -59, 22, 1, a - 0.36)
      if (b.key !== 'baich_boat')
        for (let i = 0; i < 8; i++) add('dingi', i % 2 ? -26 : 26, 54 - i * 14, i, a + i * 0.32)
    }
    if (d.kind === 'market') for (let i = 0; i < 8; i++) add('guava_boat', i * 6 - 21, -21, i)
  }
  private advance(h: Hazard, w: World, b: Boat) {
    const x = h.x,
      z = h.z,
      a = h.yaw,
      old = h.along
    const r = paths[h.route]
    const step = h.speed * dt
    h.along += step * h.side
    if (h.along < 0 || h.along > r.length) return false
    // Look ahead along the centre line. Never jump sideways when a segment turns.
    const next = h.along
    h.along = clamp(next + S.lookM * h.side, 0, r.length)
    position(h, w)
    const target = Math.atan2(h.x - x, h.z - z)
    h.along = next
    const da = Math.atan2(Math.sin(target - a), Math.cos(target - a))
    const maxTurn = S.turnRadS * dt
    const size = sizes[h.key]
    for (let attempt = 0; attempt < 3; attempt++) {
      const yaw = a + (attempt === 0 ? clamp(da, -maxTurn, maxTurn) : attempt === 1 ? -maxTurn : maxTurn)
      const fx = Math.sin(yaw),
        fz = Math.cos(yaw)
      const look = h.speed * S.followingS
      h.x = x + fx * (step + look)
      h.z = z + fz * (step + look)
      h.yaw = yaw
      if (w.shore(h.x + fx * size.l, h.z + fz * size.l) < size.w || !this.free(h, S.laneGapM)) continue
      h.x = x + fx * step
      h.z = z + fz * step
      if (!this.free(h, S.laneGapM)) continue
      if (gap(h, b) < 0 && w.shore(b.x + fx, b.z + fz) < 2) continue
      h.wait = 0
      h.velocity = h.speed
      return true
    }
    h.x = x
    h.z = z
    h.yaw = a
    h.along = old
    h.velocity = 0
    h.wait += dt
    // A queued vessel waits for the right of way. Retire it only beyond the visible river.
    return h.wait < 10 || distance(h, b) < A.spawnM
  }
  resolve(b: Boat, w: World, run: Run) {
    const n = this.normal
    for (let pass = 0; pass < 3; pass++) {
      let corrected = false
      for (const h of this.items.values()) {
        const p = sizes[b.key],
          q = sizes[h.key]
        const reach = p.l + p.w + q.l + q.w + S.releaseM
        if (Math.abs(h.x - b.x) > reach || Math.abs(h.z - b.z) > reach) {
          h.touch = false
          continue
        }
        const sep = gap(b, h, 1, n)
        if (sep > S.releaseM) h.touch = false
        if (sep >= 0) continue
        if (h.key === 'hyacinth_mat') {
          this.slow = true
          continue
        }
        if (h.key === 'net_floats') {
          if (!h.hit && h.age >= A.reactS) {
            this.fouled = A.cutS
            h.hit = true
          }
          continue
        }
        const nx = n.x,
          nz = n.z,
          fx = Math.sin(b.yaw),
          fz = Math.cos(b.yaw)
        const vx = b.speed * fx + b.slip * fz,
          vz = b.speed * fz - b.slip * fx
        const moving = h.velocity * (nx * Math.sin(h.yaw) + nz * Math.cos(h.yaw))
        const approach = Math.max(0, moving - vx * nx - vz * nz)
        const X = b.x + nx * (S.contactM - sep),
          Z = b.z + nz * (S.contactM - sep)
        if (navigable(w, b, X, Z, b.speed)) {
          b.x = X
          b.z = Z
        } else {
          b.x = b.px
          b.z = b.pz
          b.yaw = b.prevYaw
        }
        corrected = true
        const crash =
          approach > BOATS[b.key].top * S.crashRatio &&
          Math.abs(nx * fx + nz * fz) >= Math.sin((S.scrapeDeg * Math.PI) / 180)
        const hit =
          h !== this.mission && !h.touch && h.age >= A.reactS && this.immune <= 0 && approach > S.slowMps
        h.touch = true
        h.hit = true
        // Remove inward speed but preserve the tangent so steering or reversing frees the boat.
        const impulse = Math.max(0, -vx * nx - vz * nz) + (hit && crash ? 0.16 * approach : 0)
        b.speed = (b.speed + impulse * (fx * nx + fz * nz)) * (hit ? 0.75 : 1)
        b.slip = (b.slip + impulse * (fz * nx - fx * nz)) * (hit ? 0.75 : 1)
        if (!hit) continue
        const loss = (crash ? A.crashLoss : A.scrapeLoss) * (b.key === 'bulkhead' ? 0.45 : 1)
        run.needs.hull = Math.max(0, run.needs.hull - loss)
        run.streak = 1
        this.immune = A.invulnerableS
        this.notify((crash ? 'Crash' : 'Scrape') + ' −' + Math.round(loss * 100) + ' hull', run.clockS)
      }
      if (!corrected) break
    }
    b.moved = Math.hypot(b.x - b.px, b.z - b.pz)
  }
  notify(t: string, clock: number) {
    this.message = t
    this.until = clock + A.tagS
  }
  spawn(b: Boat, w: World, run: Run, dock: Site) {
    const x = b.x,
      z = b.z
    for (const [id, h] of this.items)
      if (h !== this.mission && distance(h, b) > A.dropM) this.items.delete(id)
    for (const [i, p] of piers.entries())
      if (distance(p, b) < A.spawnM && !this.items.has('p' + i))
        this.items.set('p' + i, { ...hazard(p), span: p.span, len: p.len })
    this.solid.length = 0
    for (const h of this.items.values())
      if (h.route >= 0 || h.key === 'bridge_pier' || h.berth) this.solid.push(h)
    if (distance(dock, b) > A.dropM) {
      this.berthId = -1
      this.steps = undefined
    }
    this.dock(dock, b, w)
    const grid = A.stemsM
    for (let i = Math.floor((x - A.spawnM) / grid); i <= (x + A.spawnM) / grid; i++)
      for (let j = Math.floor((z - A.spawnM) / grid); j <= (z + A.spawnM) / grid; j++) {
        const id = i + '_' + j
        if (this.items.has(id)) continue
        const X = (i + hash(i, j)) * grid,
          Z = (j + hash(i, j, 4)) * grid,
          s = w.shore(X, Z)
        if (s < 4 || Math.hypot(X - x, Z - z) > A.spawnM) continue
        const dice = hash(i, j, 8),
          mods = run.job?.mods
        let key = kinds[Math.floor(hash(i, j, 7) * kinds.length)]
        if (dice < 0.32 && mods?.includes('net_season')) key = 'net_floats'
        if (dice < 0.5 && mods?.includes('hyacinth')) key = 'hyacinth_mat'
        if (w.reg('waterType', X, Z) === 9 && s < 25) key = 'coral_rocks'
        if (w.reg('exposure', X, Z) > 100 && dice > 0.22) continue
        if (
          Math.hypot(X - x, Z - z) < 18 ||
          (Math.abs((X - x) * Math.cos(b.yaw) - (Z - z) * Math.sin(b.yaw)) < 6 &&
            Math.hypot(X - x, Z - z) < 60)
        )
          continue
        const h = hazard({ key, x: X, z: Z, yaw: dice * 6.28 })
        if (!this.first && distance(h, b) < A.spawnM - 36) continue
        if (this.free(h, 1) && contactTime(b, h) >= A.reactS) this.items.set(id, h)
      }
    for (let i = 0; i < paths.length; i++) {
      const r = paths[i]
      let best = A.spawnM,
        near = 0
      for (const s of r.segments) {
        const t = clamp((x - s.x) * s.dx + (z - s.z) * s.dz, 0, s.d)
        const d = Math.hypot(s.x + s.dx * t - x, s.z + s.dz * t - z)
        if (d < best) {
          best = d
          near = s.start + t
        }
      }
      if (best >= A.spawnM) continue
      const spacing = A.trafficIntervalM * (run.job?.mods.includes('heavy_traffic') ? 0.65 : 1)
      for (const side of [-1, 1]) {
        const speed = side > 0 ? A.launchMps : A.smallMps,
          offset = run.clockS * side * speed + hash(i, side) * spacing
        for (
          let n = Math.ceil((near - A.spawnM - offset) / spacing);
          n <= (near + A.spawnM - offset) / spacing;
          n++
        ) {
          const id = 'v' + i + '_' + side + '_' + n
          if (this.items.has(id)) continue
          const along = n * spacing + offset
          if (along < 0 || along > r.length) continue
          const key =
            side > 0 && hash(i, n) > 0.45
              ? fleet[r.type] || 'sampan'
              : hash(n, i, 2) > 0.52
                ? 'engine_nouka'
                : 'dingi'
          const h = hazard({ x, z, key, yaw: 0 })
          Object.assign(h, { speed, route: i, along, side, lane: 10 + hash(n, i, 4) * 28 })
          if (!position(h, w) || distance(h, b) >= A.spawnM || gap(h, b, 1 / A.hullScale) < S.spawnClearM)
            continue
          if (!this.first && distance(h, b) < A.spawnM - 36) continue
          if (!this.free(h, S.laneGapM)) continue
          h.velocity = speed
          if (contactTime(b, h) < A.reactS) continue
          this.items.set(id, h)
          this.solid.push(h)
        }
      }
    }
  }
  tick(b: Boat, w: World, run: Run, cut: boolean, dock: Site) {
    this.objective(run)
    if ((this.refresh -= dt) <= 0) {
      this.spawn(b, w, run, dock)
      this.first = false
      this.refresh = 1
    }
    this.immune -= dt
    this.slow = false
    this.warning = null
    this.clear = true
    if (cut && this.fouled > 0) this.fouled = Math.max(0, this.fouled - dt)
    const fx = Math.sin(b.yaw),
      fz = Math.cos(b.yaw)
    let soon = A.warningS
    for (const [id, h] of this.items) {
      h.age += dt
      if (h.route >= 0) {
        if (!this.advance(h, w, b)) {
          this.items.delete(id)
          this.solid.splice(this.solid.indexOf(h), 1)
          continue
        }
      }
      const dx = h.x - b.x,
        dz = h.z - b.z,
        d = Math.hypot(dx, dz),
        along = dx * fx + dz * fz,
        across = dx * fz - dz * fx
      const big = h.route >= 0 || h.key === 'bridge_pier'
      if (d < DRIVE.clearM && along > 0 && (big || Math.abs(across) < 9)) this.clear = false
      if (d > A.spawnM) continue
      if (h !== this.mission && h.key !== 'hyacinth_mat' && !h.touch) {
        const eta = contactTime(b, h)
        if (eta < soon && eta > 0) {
          this.warning = h
          soon = eta
        }
      }
      if (d > sizes[h.key].l + sizes[h.key].w + sizes[b.key].l + 8) continue
      const sep = gap(b, h)
      if (sep > 0) {
        if (big && sep < A.closeM && Math.abs(b.speed) > A.minPassMps) h.min = Math.min(h.min, sep)
        if (!h.hit && !h.passed && sep > h.min + 0.5) {
          h.passed = true
          this.notify('+' + act.nearMiss(run, 1 - h.min / A.closeM) + ' Close pass', run.clockS)
        }
        continue
      }
      if (h.key === 'hyacinth_mat') this.slow = true
    }
  }
}
