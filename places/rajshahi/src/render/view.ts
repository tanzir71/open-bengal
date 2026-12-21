// From ../sylhet/src/render/view.ts and reference/lookdev/scene.js
import { traffic } from '../sim/road'
import * as T from 'three'
import { terrain, load, person } from './terrain.js'
import { MOOD, U, C, propMat } from './look.js'
import { type MapData, type Region, dist } from '../world/map'
import { frame } from './framing'
import { QUALITY, VIEW, DAYS, HAND } from '../tuning'
import { type Run, under, branch } from '../sim/picking'
import { ready } from '../jobs/orchard'
import { options } from '../ui/options'
import type { Pose } from '../sim/walk'
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900),
  scene = new T.Scene()
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('#world')!, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const phone = matchMedia('(pointer:coarse),(max-width:900px)').matches
const M = MOOD.day,
  sun = new T.DirectionalLight(C(M.sun), M.sunI),
  sky = new T.HemisphereLight(C(M.sky), C(M.ground), M.hemiI)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 420 })
sun.shadow.mapSize.setScalar(phone ? VIEW.phonePx : VIEW.shadowPx)
sun.shadow.bias = -0.0006
sun.shadow.normalBias = 0.12
scene.add(sky, sun, sun.target)
scene.background = C(M.fog)
U.uFogC.value.copy(C(M.fog))
let quality = 1,
  sampleS = 0,
  samples = 0,
  shadowS = 0,
  low = false
function size() {
  renderer.setPixelRatio(options.low ? Math.min(quality, QUALITY.lowRatio) : quality)
  renderer.setSize(innerWidth, innerHeight)
}
function budget(dt: number) {
  sampleS += dt
  samples++
  if (sampleS >= QUALITY.intervalS || low !== options.low) {
    const avg = sampleS / samples
    const ratio =
      avg > QUALITY.slowFrameS
        ? Math.max(QUALITY.minRatio, quality - QUALITY.step)
        : avg < QUALITY.fastFrameS
          ? Math.min(1, quality + QUALITY.step)
          : quality
    if (quality !== ratio || low !== options.low) {
      quality = ratio
      low = options.low
      size()
    }
    sampleS = samples = 0
  }
  renderer.shadowMap.autoUpdate = false
  if ((shadowS -= dt) <= 0) {
    renderer.shadowMap.needsUpdate = true
    shadowS = low || quality < 1 ? QUALITY.shadowIntervalS : 0
  }
}
addEventListener('resize', size)
size()
let patch: Awaited<ReturnType<typeof terrain>>,
  building = false,
  cx = 0,
  cz = 0,
  revision = -1
const pool = new Map<string, T.Object3D>()
const fleet = new Map<string, T.Object3D>()
async function setupFleet() {
  for (const k of ['cycle_van', 'motor_van', 'pickup', 'jhuri', 'bus', 'rickshaw', 'truck_mango']) {
    if (!pool.has(k)) pool.set(k, await load(k))
  }
}
function vehicleAt(name: string, id: string, x: number, z: number, ry: number, w: Region) {
  const key = name + id
  let car = fleet.get(key)
  if (!car) {
    car = pool.get(name)!.clone(true)
    fleet.set(key, car)
    scene.add(car)
  }
  car.visible = true
  const road = w.road(x, z)[0] <= 0
  car.position.set(
    x,
    (road ? Math.max(w.height(x, z), 1.5) + 0.32 : w.height(x, z)) + (name === 'jhuri' ? 1.1 : 0),
    z,
  )
  car.rotation.y = ry
}
let model: T.Object3D, pole: T.Object3D, fruit: T.Object3D
const tip = new T.Vector3(),
  along = new T.Vector3(),
  up = new T.Vector3(0, 1, 0),
  inverse = new T.Quaternion()
let focus = { x: 0, z: 0, height: 1 },
  view: number = VIEW.walkM,
  refreshS = 0,
  ax = 0,
  az = 0,
  cy = 0
export let region: Region
let pending: ReturnType<typeof terrain>
export async function refresh(map: MapData, r: Run): Promise<void> {
  if (building) {
    await pending
    return refresh(map, r)
  }
  building = true
  const { x, z } = r.pose,
    rev = r.revision,
    phase = DAYS[r.day].phase
  const stages = Object.fromEntries(
    r.trees.map((t) => [
      t.id,
      !t.crop
        ? 'bare'
        : t.bagged
          ? 'bags'
          : phase === 'bloom'
            ? 'bloom'
            : ready(t, r.day, r.permitFor === t.variety)
              ? 'ripe'
              : 'fruit',
    ]),
  )
  const S = {
    x,
    z,
    view: VIEW.patchM,
    mood: 'day',
    phase,
    stages,
    fallback: phase === 'bloom' ? 'bloom' : 'fruit',
    people: [{}],
    props: [
      ['sort_tarp', r.tarpAt.x - x, r.tarpAt.z - z, 30],
      ['jhuri', r.tarpAt.x + 2 - x, r.tarpAt.z + 1 - z],
      ['jhuri_empty', r.tarpAt.x - 2 - x, r.tarpAt.z - z],
    ],
  }
  pending = terrain(map, S)
  const next = await pending
  if (patch) {
    scene.remove(patch.scene)
    patch.dispose()
  }
  patch = next
  cx = x
  cz = z
  revision = rev
  region = next.w as unknown as Region
  scene.add(next.scene)
  refreshS = 0
  building = false
}
export async function startView(map: MapData, r: Run) {
  if (model) scene.remove(model)
  shadowS = 0
  model = await person({ who: r.who === 'man' ? 'farmer_man' : 'farmer_woman' })
  pole = (await load('kota')).clone(true)
  pole.rotation.set(Math.PI + 0.22, 0, 0.34)
  model.getObjectByName('hand_r')!.add(pole)
  if (!fruit) {
    const g = new T.IcosahedronGeometry(0.17, 1).scale(0.84, 1.24, 0.8)
    const col = new Float32Array(g.attributes.position.count * 3)
    const shade = C('#f0b32e')
    for (let i = 0; i < col.length; i += 3) shade.toArray(col, i)
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    fruit = new T.Mesh(g, propMat)
    fruit.castShadow = true
    scene.add(fruit)
  }
  scene.add(model)
  await refresh(map, r)
  void setupFleet()
  cy = region.height(r.pose.x, r.pose.z)
}
export function draw(map: MapData, r: Run, prev: Pose, alpha: number, dt: number, cover: boolean) {
  budget(dt)
  const p = r.pose,
    x = prev.x + (p.x - prev.x) * alpha,
    z = prev.z + (p.z - prev.z) * alpha,
    w = region
  if (!building && (Math.hypot(x - cx, z - cz) > VIEW.rebuildM || revision !== r.revision))
    void refresh(map, r)
  const driving = p.on !== 'foot',
    t = under(r),
    aim = !r.watching && !driving && !!t && ready(t, r.day, r.permitFor === t.variety) && r.speed < 0.2
  const aspect = innerWidth / innerHeight,
    desired = r.watching
      ? VIEW.watchM
      : driving
        ? VIEW.roadM
        : cover
          ? VIEW.walkM
          : aim
            ? VIEW.kotaM
            : VIEW.walkM
  const y = Math.max(w.height(x, z), w.edge(x, z) > 0 ? 0 : -10) + (w.road(x, z)[0] < 0 ? 0.34 : 0)
  for (const m of fleet.values()) m.visible = false
  const name = ({ cycle: 'cycle_van', van: 'motor_van', pickup: 'pickup' } as Record<string, string>)[
    r.gear.vehicle
  ]
  if (pool.has(name)) {
    vehicleAt(name, 'mine', driving ? x : r.van.x, driving ? z : r.van.z, r.vanAngle, w)
    if (pool.has('jhuri') && r.cargo.length)
      vehicleAt(
        'jhuri',
        'cargo',
        r.van.x - Math.sin(r.vanAngle) * 0.7,
        r.van.z - Math.cos(r.vanAngle) * 0.7,
        r.vanAngle,
        w,
      )
  }
  for (let i = 0; i < traffic.length; i++) {
    const c = traffic[i]
    if (c.model && pool.has(c.model) && dist(c, p) < 75) vehicleAt(c.model, String(i), c.x, c.z, c.ry, w)
  }
  model.position.set(x, y + (driving ? 0.08 : 0), z)
  model.getObjectByName('lower_sit')!.visible = driving
  for (const k of ['leg_l', 'leg_r', 'lower_stand']) {
    const n = model.getObjectByName(k)
    if (n) n.visible = !driving
  }
  model.rotation.y = aim ? Math.atan2(t.x - x, t.z - z) + r.aim : p.ry
  pole.visible = aim
  const a = r.speed > 0.05 ? Math.sin(r.stride) * 0.44 : 0,
    hit = Math.max(0, r.pullS / HAND.delayS)
  model.getObjectByName('leg_l')!.rotation.x = a
  model.getObjectByName('leg_r')!.rotation.x = -a
  model.getObjectByName('arm_l')!.rotation.x = aim ? -2.62 + hit : -a
  model.getObjectByName('arm_r')!.rotation.x = aim ? -2.79 + hit : a
  fruit.visible = aim
  if (aim) {
    const dy = options.motion ? 0 : (branch(r, options.easy).tick - 6) * 0.14
    model.updateMatrixWorld()
    const hand = model.getObjectByName('hand_r')!
    hand.getWorldPosition(tip)
    along
      .set(Math.sin(model.rotation.y) * 2.4 + dy, 4.1 - hit * 2, Math.cos(model.rotation.y) * 2.4 - dy)
      .normalize()
    hand.getWorldQuaternion(inverse).invert()
    pole.quaternion.setFromUnitVectors(up, along).premultiply(inverse)
    pole.scale.set(1.65, 0.83, 1.65)
    fruit.position.copy(tip).addScaledVector(along, 4.8)
    fruit.scale.setScalar(1)
  }
  if ((refreshS -= dt) <= 0) {
    focus = frame(w, driving ? 'van' : 'foot', p, desired, aspect)
    refreshS = 0.2
  }
  const blend = options.motion ? 1 : Math.min(1, dt / VIEW.leanS)
  view += (desired * focus.height - view) * blend
  ax += ((cover ? -6 : focus.x) - ax) * blend
  az += ((cover ? 6 : focus.z) - az) * blend
  cy += (y + (aim ? 1.6 : 0) - cy) * blend
  const h = view / 2
  Object.assign(camera, { left: -h * aspect, right: h * aspect, top: h, bottom: -h })
  camera.position.set(x + ax + 208, cy + 208, z + az + 208)
  camera.lookAt(x + ax, cy, z + az)
  camera.updateProjectionMatrix()
  U.uFocus.value.set(x, 0, z)
  U.uFog.value.set(view * 1.7, view * 3)
  U.uTime.value += dt
  const unit = 96 / sun.shadow.mapSize.x
  sun.target.position.set(Math.round(x / unit) * unit, 0, Math.round(z / unit) * unit)
  sun.position.set(M.dir[0] * 160, M.dir[1] * 160, M.dir[2] * 160).add(sun.target.position)
  patch.update(x, z, view, aspect, phone || options.low || quality < 1)
  atmosphere(r, map, dt)
  renderer.render(scene, camera)
}
import { WEATHER, ORCHARD } from '../tuning'
import { raining } from '../sim/weather'
import { stage, target } from '../sim/work'
import { can } from '../jobs/run'
const rainGeo = new T.BufferGeometry(),
  drops = new Float32Array(WEATHER.rainDrops * 6)
rainGeo.setAttribute('position', new T.BufferAttribute(drops, 3))
const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xa3bdb5 }))
rain.frustumCulled = false
scene.add(rain)
const extras = new Map<string, T.Object3D>(),
  waiting = new Set<string>()
function extra(k: string, id: string, x: number, z: number, ry = 0, lift = 0) {
  const key = k + id
  const o = extras.get(key)
  if (!o) {
    if (!waiting.has(key)) {
      waiting.add(key)
      void load(k).then((v) => {
        const a = v.clone(true)
        a.traverse((n: T.Object3D) => {
          if (['lower_sit', 'hat_gamcha', 'hat_mathal'].includes(n.name)) n.visible = false
        })
        a.visible = false
        extras.set(key, a)
        scene.add(a)
      })
    }
    return
  }
  o.visible = true
  o.position.set(x, region.height(x, z) + lift, z)
  o.rotation.y = ry
}
const fog = new T.Color(),
  tint = new T.Vector3(),
  tmp = new T.Color()
let lastMood = '',
  fade = 0
function atmosphere(r: Run, map: MapData, dt: number) {
  const p = r.pose,
    wet = raining(r),
    key =
      r.watching || r.hour > 19
        ? 'night'
        : wet
          ? 'storm'
          : r.hour < 6
            ? 'dawn'
            : r.hour < 7
              ? 'fogm'
              : r.hour > 17
                ? 'dusk'
                : 'day'
  const mood = MOOD[key]
  if (lastMood !== key) {
    fade = lastMood ? WEATHER.fadeS : 0
    lastMood = key
  }
  const f = options.motion || r.watching || fade < dt ? 1 : dt / fade
  fade -= dt
  sun.intensity += (mood.sunI - sun.intensity) * f
  sky.intensity += (mood.hemiI - sky.intensity) * f
  sun.color.lerp(tmp.set(mood.sun), f)
  sky.color.lerp(tmp.set(mood.sky), f)
  sky.groundColor.lerp(tmp.set(mood.ground), f)
  fog.set(mood.fog)
  if (r.warningS > 0) fog.lerp(tmp.set('#a6927a'), 1 - r.warningS / WEATHER.warnS)
  U.uFogC.value.lerp(fog, f)
  ;(scene.background as T.Color).copy(U.uFogC.value)
  U.uTint.value.lerp(tint.fromArray(mood.tint), f)
  U.uSL.value.set(p.x, p.z, 0, r.lamp ? 1 : 0)
  U.uSLr.value = ORCHARD.thief.lampM
  rain.visible = wet && !options.motion
  if (rain.visible) {
    for (let i = 0; i < drops.length; i += 6) {
      const x = p.x + ((((i * 47.31 - r.elapsed * 6) % 76) + 76) % 76) - 38,
        z = p.z + ((i * 8.191) % 70) - 35,
        y = cy + ((((i * 6.13 - r.elapsed * 22) % 22) + 22) % 22)
      drops[i] = x
      drops[i + 1] = y
      drops[i + 2] = z
      drops[i + 3] = x + 0.18
      drops[i + 4] = y + (r.hitS > 0 ? 0.34 : 0.8)
      drops[i + 5] = z
    }
    rainGeo.attributes.position.needsUpdate = true
  }
  for (const o of extras.values()) o.visible = false
  if (r.job?.type === 'train') {
    const station = map.places[r.job.stages.at(-1)!.site].station!
    if (dist(p, station) < 110) {
      const a = Math.PI / 2 - (station.dir * Math.PI) / 180
      extra('loco', 'train', station.x, station.z, a)
      for (let i = 1; i <= 3; i++)
        extra('luggage_van', 'car' + i, station.x - 14 * i * Math.sin(a), station.z - 14 * i * Math.cos(a), a)
    }
  }
  if (r.job?.type === 'truck' && stage(r)?.kind === 'deliver') {
    const s = stage(r)!
    extra('truck_mango', 'buyer', s.x + 5, s.z + 5)
  }
  if (r.job?.type === 'courier') extra('box_stack', 'counter', r.van.x - 1, r.van.z)
  if (r.watching) {
    extra('machan', 'post', r.post.x - 5, r.post.z + 2)
    if (r.pickers && r.visitor) {
      extra('night_picker', '', r.guest.x, r.guest.z, r.visitor === 'leave' ? Math.PI / 2 : -Math.PI / 2)
      if (r.visitor !== 'approach') extra('item_sack', '', r.guest.x + 0.6, r.guest.z)
    }
    if (!r.pickers) extra('goat', '', r.gap.x, r.gap.z)
    if (can(r).dog) extra('dog', '', p.x + 1, p.z - 1)
    if (r.lamp) extra('item_lamp', '', p.x + 0.6, p.z, 0, 1)
  }
  if (r.fallenKg > 0)
    for (let i = 0; i < 12; i++) {
      const t = r.watching ? r.post : r.trees[i]
      extra('mango_fall', String(i), t.x + Math.sin(i) * 2, t.z + Math.cos(i) * 2)
    }
  if (r.aboard.crew && p.on === 'foot') {
    for (let i = 0; i < r.aboard.crew; i++)
      extra(i % 2 ? 'picker' : 'picker_woman', String(i), p.x + 2 + i, p.z - 1 + i, Math.PI)
    if (stage(r)?.kind === 'pick') {
      const q = target(r, map)
      for (let i = 0; i < can(r).ropes; i++)
        extra('jhuri', 'rope' + i, q.x + i * 1.2 - 1, q.z + 1, 0, Math.max(0, 5 - r.ropes[i] * 0.55))
    }
  }
}
