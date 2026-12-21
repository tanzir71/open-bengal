import * as T from 'three'
import { FAR } from '../jobs/generator'
import type { Day } from '../jobs/types'
import type { Events } from '../sim/events'
import type { Market } from '../sim/market'
import { dist, Hazard, hazards, People, Run, Walk } from '../sim/street'
import { Traffic } from '../sim/traffic'
import { CITY, DAY, WALK } from '../tuning'
import { Point, World } from '../world'
import { scatter } from '../world/scatter.js'
import { destination, sites } from '../world/trips'
import { C, G, MOOD, setLamps, U } from './look.js'
import { Models } from './models'
import { modelFor, pose } from './pose.js'
import { terrain } from './terrain.js'
const mix = T.MathUtils.lerp
type Thing = Point & { model: string; yaw: number; s: number; sy: number; y: number }
const sockets = ['front', 'back'] as const
export class View {
  scene = new T.Scene()
  renderer = new T.WebGLRenderer({ antialias: true, canvas: document.querySelector('canvas')! })
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 500)
  sun = new T.DirectionalLight(C(MOOD.day.sun), MOOD.day.sunI)
  hemi = new T.HemisphereLight(C(MOOD.day.sky), C(MOOD.day.ground), MOOD.day.hemiI)
  kit = new Models(this.scene)
  person!: T.Group
  pole!: T.Group
  ref = new T.Vector3()
  center = { x: Infinity, z: 0 }
  target = { x: 0, z: 0 }
  patch = { x: Infinity, z: 0 }
  props: Thing[] = []
  near: Hazard[] = []
  obstacles: Hazard[]
  traffic: Traffic
  people: People
  size = WALK.viewM
  constructor(public w: World) {
    const r = this.renderer,
      L = this.sun,
      R = WALK.shadowM
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    this.resize()
    L.castShadow = true
    Object.assign(L.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 320 })
    L.shadow.mapSize.set(1024, 1024)
    L.shadow.bias = -0.0006
    L.shadow.normalBias = 0.06
    this.scene.add(L, L.target, this.hemi, this.rain)
    const l = w.town.rail
    for (let i = 1; i < l.length; i++) this.railM += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])
    this.scene.background = C(MOOD.day.fog)
    this.land(w)
    this.obstacles = hazards(w)
    this.people = new People(w)
    this.traffic = new Traffic(w)
  }
  low = 0
  samples = 0
  elapsed = 0
  resize() {
    const ratio = Math.min(devicePixelRatio, innerWidth < 1000 ? 1.1 : 1.35)
    this.renderer.setPixelRatio(Math.max(0.44, ratio * Math.pow(0.78, this.low)))
    this.renderer.setSize(innerWidth, innerHeight)
  }
  scale(dt: number) {
    if (dt <= 0 || dt > 2) return
    this.samples++
    this.elapsed += dt
    if (this.samples < 12 || this.elapsed < 0.65) return
    const mean = this.elapsed / this.samples
    if (mean > 0.024 && this.low < 4) {
      this.low++
      this.resize()
    } else if (mean < 0.014 && this.low > 0) {
      this.low--
      this.resize()
    }
    this.elapsed = this.samples = 0
  }
  async init() {
    await this.kit.init()
    this.pole = await this.kit.load('bhar')
    this.scene.add(this.pole)
  }
  base!: World
  far = ''
  grounds = new Map<string, { group: T.Group; world: World; road: null; kinds: null; box: T.Vector4 }>()
  land(w: World) {
    if (!this.base) this.base = w
    let g = this.grounds.get(this.far)
    if (!g) {
      const group = new T.Group()
      terrain(group, w)
      g = { world: w, group, road: G.uRoad.value, kinds: G.uKinds.value, box: G.uBox.value.clone() }
      this.grounds.set(this.far, g)
      this.scene.add(group)
    }
    for (const l of this.grounds.values()) l.group.visible = l === g
    G.uRoad.value = g.road
    G.uKinds.value = g.kinds
    G.uBox.value.copy(g.box)
    this.w = g.world
  }
  change(far: string, district: string) {
    if (far === this.far) return
    this.far = far
    this.land(far ? destination(this.base, far, district) : this.base)
    this.people = new People(this.w)
    this.traffic = new Traffic(this.w)
    this.obstacles = far ? [] : hazards(this.w)
    this.patch.x = Infinity
    this.lastFocus.x = Infinity
  }
  async start(r: Run) {
    this.change((r.state === 'day' && r.plan?.far) || '', r.plan?.district)
    this.people = new People(this.w)
    this.traffic = new Traffic(this.w)
    if (this.person) this.scene.remove(this.person)
    this.person = await this.kit.load(r.who === 'm' ? 'doiwala' : 'doiwali')
    this.scene.add(this.person)
    this.rebuild(r.pose)
    this.focus(r.pose)
    Object.assign(this.center, this.target)
    await Promise.all([
      this.kit.load('sora_lal'),
      this.kit.load('sora_shada'),
      ...this.props.filter((q) => dist(q, r.pose) < 18).map((q) => this.kit.load(q.model)),
    ])
  }
  rebuild(p: Point) {
    const w = this.w,
      L = this.props,
      lamps: number[][] = []
    Object.assign(this.patch, p)
    L.length = 0
    const add = (model: string, x: number, z: number, yaw = 0, s = 1, sy = s, y = 0) => {
      if (Math.hypot(x - p.x, z - p.z) < 60) L.push({ model, x, z, yaw, s, sy, y })
    }
    for (const l of w.lots)
      if (dist(p, l) < 60) add(modelFor(l), l.x, l.z, l.ry, 1, l.ring && !l.cut ? 0.74 : 1)
    scatter(w, Math.floor(p.x / 12) * 12, Math.floor(p.z / 12) * 12, 60, add, lamps)
    this.lamps = lamps.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))
    setLamps(this.lamps)
    this.near = this.obstacles.filter((h) => dist(p, h) < 48)
    for (const h of this.near) add(h.type === 'breaker' ? 'speed_breaker' : 'pothole', h.x, h.z, h.yaw)
    for (const b of w.town.bridges) {
      const t = (b.turn * Math.PI) / 180,
        a = Math.cos(t),
        c = Math.sin(t)
      for (const j of [1, -1])
        for (let u = -b.long / 2 + 2; u < b.long / 2 - 1; u += 4)
          add(
            'bridge_rail',
            b.x + a * u - c * j * (b.wide / 2 - 0.2),
            b.z + c * u + a * j * (b.wide / 2 - 0.2),
            -t,
          )
    }
    if (this.far) {
      const [x, z, ls] = sites[FAR[this.far].scene]
      for (const [name, a, b, yaw] of ls) add(name, x + a, z + b, ((yaw || 0) * Math.PI) / 180)
      return
    }
    add('ghat_steps', 53, -61, Math.PI / 2)
    add('pickup_water', 55, -61)
    const rail = w.town.rail
    for (let i = 1; i < rail.length; i++) {
      const [x, z] = rail[i - 1],
        dx = rail[i][0] - x,
        dz = rail[i][1] - z,
        d = Math.hypot(dx, dz)
      for (let u = 0; u < d; u += 8) {
        const len = Math.min(d - u, 8),
          a = (u + len / 2) / d
        add('rail_track', x + dx * a, z + dz * a, Math.atan2(dx, dz), len / 8, 1, -0.14)
      }
    }
    for (const [x, z] of w.town.gates) {
      const [a, b] = w.intoRoad(x, z)
      for (const n of [1, -1]) add('rail_gate', x + a * n * 6, z + b * n * 6, Math.atan2(a * n, b * n))
    }
  }
  focus(p: Point) {
    let best = -Infinity
    const aspect = innerWidth / innerHeight
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        if (Math.hypot(i, j) > 3) continue
        const x = p.x + (i * WALK.leanM) / 3,
          z = p.z + (j * WALK.leanM) / 3
        let score = -Math.hypot(i, j) * 2
        for (let a = -5; a <= 5; a++)
          for (let b = -5; b <= 5; b++) {
            const h = a * this.size * aspect * 0.064,
              v = b * this.size * 0.111
            if (this.w.open(x + h + v, z - h + v)) score++
          }
        if (score > best) {
          best = score
          this.target.x = x
          this.target.z = z
        }
      }
  }
  project(p: Point, y = 2) {
    const v = this.ref.set(p.x, y, p.z).project(this.cam)
    return 'left:' + (1 + v.x) * 50 + '%;top:' + (1 - v.y) * 50 + '%;transform:translate(-50%,-100%)'
  }
  lamps: number[][] = []
  tone = new T.Color()
  dir = new T.Vector3()
  light(h: number, day: Day, fx: Events) {
    const a =
      fx.wet && day.sky !== 'drizzle'
        ? MOOD.storm
        : h < 7
          ? day.sky === 'fog'
            ? MOOD.fogm
            : MOOD.dawn
          : h < 17.5
            ? MOOD.day
            : h < 19
              ? MOOD.dusk
              : MOOD.night
    const b = a === MOOD.storm ? a : h < 7 ? MOOD.day : h < 17.5 ? MOOD.dusk : MOOD.night
    const t = Math.min(1, Math.max(0, 1 - ((h < 7 ? 7 : h < 17.5 ? 17.5 : 19) - h) / CITY.blendH))
    const L = this.sun,
      H = this.hemi
    L.intensity = mix(a.sunI, b.sunI, t)
    H.intensity = mix(a.hemiI, b.hemiI, t)
    L.color.set(a.sun).lerp(this.tone.set(b.sun), t)
    H.color.set(a.sky).lerp(this.tone.set(b.sky), t)
    H.groundColor.set(a.ground).lerp(this.tone.set(b.ground), t)
    U.uFogC.value.set(a.fog).lerp(this.tone.set(b.fog), t)
    U.uFogA.value = 1
    U.uNight.value = mix(a.night, b.night, t)
    for (let i = 0; i < 3; i++) {
      this.dir.setComponent(i, mix(a.dir[i], b.dir[i], t))
      U.uTint.value.setComponent(i, mix(a.tint[i], b.tint[i], t))
    }
    if (a === MOOD.fogm) U.uFog.value.set(16, 42)
    setLamps(U.uNight.value > 0 ? this.lamps : empty)
  }
  draw(r: Run, m: Walk, f: number, dt: number, market: Market, fx: Events, day: Day) {
    const p = r.pose,
      k = this.kit,
      c = this.center,
      cam = this.cam
    if (dist(this.patch, p) > 9) this.rebuild(p)
    if (dist(this.lastFocus, p) > 1.5) {
      this.focus(p)
      Object.assign(this.lastFocus, p)
    }
    const a = Math.min(1, dt * WALK.camHz)
    // Keep a stationary seller and the queue centred, away from edge controls.
    if (m.down) {
      c.x = mix(c.x, p.x - WALK.sellOffsetM, dt ? a : 1)
      c.z = mix(c.z, p.z - WALK.sellOffsetM, dt ? a : 1)
    } else {
      c.x = mix(c.x, this.target.x, a)
      c.z = mix(c.z, this.target.z, a)
    }
    this.size = mix(this.size, m.down ? WALK.sellViewM : this.far ? 24 : WALK.viewM, dt ? a : 1)
    cam.top = this.size / 2
    cam.bottom = -cam.top
    cam.right = (cam.top * innerWidth) / innerHeight
    cam.left = -cam.right
    cam.position.set(c.x + 90, 90, c.z + 90)
    cam.lookAt(c.x, 0, c.z)
    cam.updateProjectionMatrix()
    const tx = Math.round(c.x * 16) / 16,
      tz = Math.round(c.z * 16) / 16,
      d = this.dir
    this.sun.position.set(tx + d.x * 120, d.y * 120, tz + d.z * 120)
    this.sun.target.position.set(tx, 0, tz)
    U.uFocus.value.set(c.x, 0, c.z)
    U.uFog.value.set(this.size * 1.5, this.size * 2.6)
    U.uTime.value = m.clock
    this.light((r.hour || 6) + market.sec / DAY.hourS, day, fx)
    k.begin()
    for (const q of this.traffic.cars) {
      const l = dist(q, c)
      if (l > 34) continue
      k.add(q.model, q.x, q.z, q.yaw, 1, 1, 0, l > 24 ? 2 : l > 14 ? 1 : 0)
      if (q.model === 'motorbike' || q.model.startsWith('rickshaw'))
        k.add(
          'puller',
          q.x + Math.sin(q.yaw) * 0.65,
          q.z + Math.cos(q.yaw) * 0.65,
          q.yaw,
          1,
          0.86,
          0.12,
          l > 14 ? 1 : 0,
        )
    }
    for (const o of this.props) {
      const h = o.x - c.x,
        v = o.z - c.z
      if (Math.abs(h - v) * 0.707 > cam.right + 9 || Math.abs(h + v) * 0.408 > cam.top + 11) continue
      const len = Math.hypot(h, v)
      k.add(
        o.model === 'rail_gate' && !fx.gate ? 'rail_gate_open' : o.model,
        o.x,
        o.z,
        o.yaw,
        o.s,
        o.sy,
        o.y,
        len > 29 ? 2 : len > 20 ? 1 : 0,
      )
    }
    for (const o of this.people.walkers) {
      const len = dist(o, c)
      if (len < 25)
        k.add(
          o.model,
          o.x,
          o.z,
          o.yaw,
          1,
          1,
          Math.abs(Math.sin(m.clock * 5 + o.offset)) * 0.045,
          len > 19 ? 2 : len > 11 ? 1 : 0,
        )
    }
    const x = mix(m.prev.x, p.x, f),
      z = mix(m.prev.z, p.z, f),
      yaw = mix(m.prev.yaw, p.yaw, f)
    const seller = this.person,
      pole = this.pole
    seller.position.set(
      x + (m.down ? 0.62 : 0),
      r.mode === 'van' && !m.down ? 0.25 : 0,
      z + (m.down ? 0.62 : 0),
    )
    seller.rotation.y = m.down ? -Math.PI * 0.75 : yaw
    pole.visible = !r.mode || r.mode === 'foot'
    pose(
      seller,
      m.down ? 'serve' : r.mode === 'van' ? 'pedal' : 'carry',
      m.speed > 0.05 ? r.stats.metres / WALK.stepM : 0,
    )
    pole.position.set(x, m.down ? -0.42 : 0, z)
    pole.rotation.y = m.down ? -Math.PI / 4 : yaw
    for (const side of sockets)
      pole.getObjectByName(side)!.rotation.x = m.down
        ? 0
        : mix(m.prevA, m.bhar.a, f) * (side === 'front' ? 1 : 0.8)
    pole.updateMatrixWorld()
    for (const side of sockets) {
      const list = m.bhar[side]
      for (let i = 0; i < list.length; i++) {
        const q = list[i],
          spot = pole.getObjectByName(side + '_' + i)
        if (!spot || !pole.visible) continue
        const v = this.ref.setFromMatrixPosition(spot.matrixWorld)
        k.add(
          q.size + '_' + (q.tied ? 'tied' : q.kind === 'tok' && q.size !== 'sora' ? 'shada' : q.kind),
          v.x,
          v.z,
          yaw,
          1,
          1,
          v.y,
          0,
          q.state === 'turning' ? 0xffc26a : q.state === 'sour' ? 0x88bfea : 0xffffff,
        )
      }
    }
    for (const q of market.queue) {
      k.add(
        q.who,
        q.x,
        q.z,
        q.status === 'leaving' ? Math.PI : q.status === 'unsure' ? Math.sin(q.time * 8) * 0.4 + 0.8 : 0.8,
      )
      if (q.status === 'eating') k.add('cup_lal', q.x + 0.24, q.z + 0.28, 0, 1, 1, 1.35)
    }
    this.effects(r, m, fx)
    k.finish()
    this.renderer.render(this.scene, cam)
  }
  rain = rainfall()
  effects(r: Run, m: Walk, f: Events) {
    const { x, z, yaw } = r.pose,
      k = this.kit
    G.uWet.value = f.wet ? 0.86 : 0
    this.rain.visible = f.wet
    if (f.wet) {
      this.rain.position.set(x, 5 - ((m.clock * 14) % 6), z)
    }
    if (r.helper) k.add('helper', x - Math.sin(yaw) * 2, z - Math.cos(yaw) * 2, yaw)
    if (f.dog) k.add('street_dog', x + 1.6, z - 1.3, -0.7)
    if (f.crows) {
      k.add('crow', x - 0.8, z + 0.7, 2, 1, 1, 0.28)
      k.add('crow', x - 0.6, z + 0.9, 1, 1, 1, 0.28)
    }
    if (f.round) k.add('clerk', x - 2, z - 1, 1)
    if (f.rival) {
      k.add('rival', x - 4, z + 1, 1)
      k.add('parcel_basket', x - 3.4, z + 1)
    }
    if (f.dug) k.add('brick_mound', x - 5, z - 3)
    if (f.covered && m.down)
      for (const j of [1, -1]) k.add('chhati', x + j * 0.67, z - j * 0.67, 0, 0.7, 0.7, 0.28)
    if (r.own.includes('bell')) k.add('hand_bell', x + 0.45, z, 0.5, 1, 1, 1.2)
    if (r.own.includes('icebox')) k.add('ice_box', x + 0.6, z - 0.4, 0, 0.7, 0.7, m.down ? 0 : 0.3)
    if (r.own.includes('umbrella')) k.add('umbrella_black', x, z, 0, 1, 1, 2.05)
    if (r.lent === 'van') k.add('doi_van', x + 3, z - 1, 1)
    else if (r.mode === 'van') k.add('doi_van', x, z, yaw)
    else if (r.own.includes('van')) k.add('doi_van', this.w.town.home.x + 3, this.w.town.home.z, 1)
    if (!this.far && r.own.includes('shop')) {
      const p = this.w.pitch('nawabbari')
      k.add('doi_shop', p.x, p.z, 0.8)
    }
    if (r.plan?.order && !r.plan.order.done && r.plan.district === this.w.town.pitches[r.pitch]?.district) {
      k.add('parcel_basket', x + 1.6, z - 0.3)
      k.add('host', x - 2, z - 2, 0.8)
    }
    if (r.plan?.type === 'puja' || r.plan?.type === 'eid') {
      const a = this.w.town.pitches[r.plan.pitch!]
      k.add('mela_stall', a.x - 4, a.z - 7)
      k.add('tea_stall', a.x + 6, a.z - 7)
    }
    if (f.train >= 0) {
      const l = this.w.town.rail
      for (let j = 0; j < 5; j++) {
        let target = f.train * 1.12 * this.railM - j * 16
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1],
            b = l[i],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            n = Math.hypot(dx, dz)
          if (target >= 0 && target < n) {
            const tx = a[0] + (target * dx) / n,
              tz = a[1] + (target * dz) / n
            if (Math.hypot(x - tx, z - tz) > 4)
              k.add(j ? 'train_coach' : 'train_loco', tx, tz, Math.atan2(dx, dz))
            break
          }
          target -= n
          if (target < 0) break
        }
      }
    }
  }
  railM = 0
  lastFocus = { x: Infinity, z: 0 }
}
const empty: number[][] = []
function rainfall() {
  const a = []
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 50 - 25,
      y = Math.random() * 24 - 12,
      z = Math.random() * 50 - 25
    a.push(x, y, z, x + 0.06, y - 0.5, z)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  return new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xcfdcd8, transparent: true, opacity: 0.42 }))
}
