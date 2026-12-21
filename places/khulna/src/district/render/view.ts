import * as T from 'three'
import type { Game } from '../game'
import type { Region } from '../world/world'
import { models, terrain, person, release } from './terrain.js'
import { MOOD, U } from './look.js'
import { VIEW } from '../tuning'
import { sunrise, sunset } from '../farm/farm'
import { fireflies } from './fireflies'
import { Props } from './action'
export class View {
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-32, 32, 18, -18, 1, 900)
  sun = new T.DirectionalLight()
  hemi = new T.HemisphereLight()
  load!: Awaited<ReturnType<typeof models>>
  land?: T.Group
  w!: Region
  actor!: T.Group
  jar!: T.Object3D
  joints: Record<string, T.Object3D> = {}
  focusX = 0
  focusZ = 0
  leanX = 0
  leanZ = 0
  view: number = VIEW.homeM
  floor = 1
  busy = false
  dirty = true
  elapsed = 0
  color = new T.Color()
  lightDir = new T.Vector3()
  tone = new T.Vector3()
  lastMinute = -1
  lastLight = 0
  props = new Props(this)
  dots!: () => void
  constructor(public g: Game) {}
  async init() {
    const { host } = this.g
    this.load = await models(host.assets.url)
    const L = this.sun,
      r = 58,
      res = innerWidth <= 900 ? VIEW.phoneShadowPx : VIEW.shadowPx
    this.scene.add(L, L.target, this.hemi)
    L.castShadow = true
    Object.assign(L.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 })
    L.shadow.camera.updateProjectionMatrix()
    L.shadow.mapSize.set(res, res)
    L.shadow.bias = -0.0006
    L.shadow.normalBias = 0.12
    this.scene.background = new T.Color()
    this.dots = fireflies(this)
    await Promise.all([this.dress(), this.rebuild()])
  }
  async dress() {
    const o = await person(this.load, { who: 'farmer_' + this.g.who, s: 1.4 })
    const glass = (await this.load('item_jar')).clone()
    o.getObjectByName('hand_r')?.add(glass)
    glass.name = 'glass'
    glass.scale.setScalar(0.65)
    const pot = (await this.load('item_kolshi')).clone()
    o.getObjectByName('hand_l')?.add(pot)
    this.jar = pot
    pot.scale.setScalar(0.7)
    if (this.actor) this.scene.remove(this.actor)
    this.actor = o
    this.scene.add(o)
    o.traverse((part: T.Object3D) => {
      this.joints[part.name] = part
    })
  }
  async rebuild() {
    if (this.busy) {
      this.dirty = true
      return
    }
    this.busy = true
    this.dirty = false
    const { p, world, farm, host } = this.g,
      x = Math.round(p.x / 6) * 6,
      z = Math.round(p.z / 6) * 6
    const width = Math.max(
      180,
      Math.ceil((this.view * (Math.min(3, innerWidth / innerHeight) + 1) + 64) / 12) * 12,
    )
    try {
      const { scene, w } = await terrain(world, this.load, {
        x,
        z,
        width,
        view: this.view,
        follow: this.g.evening.flock,
        farm,
        tank: !!this.g.run.tools.tank,
        van: !this.g.travel.riding,
        trail: true,
        night: this.g.evening.dark,
        season: farm.season,
        mood: 'day',
        floatLinear: host.renderer.extensions.has('OES_texture_float_linear'),
      })
      if (this.land) {
        this.scene.remove(this.land)
        release(this.land)
      }
      this.land = scene
      this.scene.add(scene)
      this.w = w
      this.focusX = x
      this.focusZ = z
      this.lean()
      world.ahead(x, z, p.heading)
    } finally {
      this.busy = false
    }
  }
  lean() {
    const { p } = this.g,
      w = this.w
    let dx = 0,
      dz = 0,
      n = 0
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        const x = p.x + a * 6,
          z = p.z + b * 6
        if (w.out(x, z) || w.edge(x, z) > 10) {
          dx -= a
          dz -= b
          n++
        }
      }
    this.leanX = n ? (dx / (n + 5)) * 4 : 0
    this.leanZ = n ? (dz / (n + 5)) * 4 : 0
  }
  tick(dt: number) {
    this.elapsed += dt
    const p = this.g.p
    if (
      !this.busy &&
      (this.dirty || Math.max(Math.abs(p.x - this.focusX), Math.abs(p.z - this.focusZ)) > VIEW.moveM)
    ) {
      void this.rebuild().catch(() => {
        this.g.note('Waiting for the map')
      })
    }
  }
  lighting(x: number, z: number) {
    const f = this.g.farm,
      m = f.minute
    const mode = this.g.work.twists.includes('fog')
      ? 'fogm'
      : f.season === 'winter' && m >= sunrise(f) && m < sunrise(f) + 90
        ? 'fogm'
        : this.g.work.breach.active
          ? 'storm'
          : m < sunrise(f) - 20 || m > sunset(f) + 20
            ? 'night'
            : m < sunrise(f) + 80
              ? 'dawn'
              : m > sunset(f) - 45
                ? 'dusk'
                : 'day'
    const M = MOOD[mode],
      L = this.sun,
      H = this.hemi
    const blend =
      this.lastMinute < 0 || (Math.abs(this.lastMinute - m) > 2 && m > 1) || this.g.host.options?.reduced
        ? 1
        : 1 - Math.exp(-(this.elapsed - this.lastLight) / VIEW.fadeS)
    this.lastMinute = m
    this.lastLight = this.elapsed
    H.color.lerp(this.color.set(M.sky), blend)
    H.groundColor.lerp(this.color.set(M.ground), blend)
    H.intensity += (M.hemiI - H.intensity) * blend
    L.color.lerp(this.color.set(M.sun), blend)
    L.intensity += (M.sunI - L.intensity) * blend
    const dir = this.lightDir.lerp(this.tone.fromArray(M.dir), blend)
    const texel = 116 / L.shadow.mapSize.x,
      cx = Math.round(x / texel) * texel,
      cz = Math.round(z / texel) * texel
    L.position.set(cx + dir.x * 160, dir.y * 160, cz + dir.z * 160)
    L.target.position.set(cx, 0, cz)
    U.uFocus.value.set(this.actor.position.x, this.actor.position.y + 1, this.actor.position.z)
    U.uFogC.value.lerp(this.color.set(M.fog), blend)
    if (mode === 'fogm') U.uFog.value.set(16, 40)
    else U.uFog.value.set(this.view * 1.7, this.view * 3)
    U.uTint.value.lerp(this.tone.fromArray(M.tint), blend)
    U.uTime.value = this.g.host.options?.reduced ? 0 : this.elapsed
    ;(this.scene.background as T.Color).copy(U.uFogC.value)
    const u = this.land!.userData.water.uniforms
    u.uSun.value.copy(dir).normalize()
    u.uSunC.value.copy(L.color).multiplyScalar(L.intensity / 2.7)
    u.uHemi.value.copy(H.color).multiplyScalar(H.intensity / 1.75)
  }
  draw(alpha: number) {
    const { p } = this.g,
      w = this.w,
      cam = this.camera
    const x = p.prevX + (p.x - p.prevX) * alpha,
      z = p.prevZ + (p.z - p.prevZ) * alpha
    const [rd, c] = w.road(x, z),
      y = w.height(x, z),
      base = rd < 0 ? (w.edge(x, z) > -2 ? Math.max(1.5, y) : y) + (c === 'lane' ? 0.12 : 0.3) : y
    const atSteps = this.g.place.ghat && p.distance(this.g.place.ghat.at) < 4
    const swim = p.wet > 1 && !atSteps,
      bend = p.pose > 0 ? Math.sin((p.pose * Math.PI) / 0.65) : 0,
      swing = Math.sin(p.phase) * Math.min(0.48, p.speed * 0.3)
    this.actor.position.set(x, swim ? -1.3 : atSteps ? Math.max(0.95, base) : base, z)
    this.actor.rotation.set(swim ? 1 : 0, p.heading, 0, 'YXZ')
    const j = this.joints
    j.arm_l.rotation.x = this.g.water ? -0.9 : swing - bend
    j.arm_r.rotation.x = -swing - bend
    j.leg_l.rotation.x = -swing
    j.leg_r.rotation.x = swing
    j.torso.rotation.x = 0.5 * bend
    j.glass.visible = !!this.g.evening.night
    j.arm_r.rotation.x = j.glass.visible ? -1 : j.arm_r.rotation.x
    this.jar.visible = !!this.g.water && !j.glass.visible
    this.props.draw()
    const goal = this.g.zoom()
    this.view += (goal - this.view) * (this.g.host.options?.reduced ? 1 : 0.08)
    this.floor +=
      (Math.max(0, base) +
        (this.g.work.busy ? this.g.run.sim.y * 0.7 : (this.g.skills.climb?.y || 0) * 0.7) -
        this.floor) *
      0.12
    const hh = this.view / 2,
      hw = hh * Math.min(3, innerWidth / innerHeight),
      sweep = this.g.work.round.active ? this.g.work.round.s : null
    const offset = sweep ? sweep.pond.d / 2 + 1 : 0,
      rot = sweep ? (sweep.pond.rot * Math.PI) / 180 : 0
    const cx = sweep ? x - Math.sin(rot) * offset : x + this.leanX,
      cz = sweep ? z + Math.cos(rot) * offset : z + this.leanZ
    cam.left = -hw
    cam.right = hw
    cam.top = hh
    cam.bottom = -hh
    cam.updateProjectionMatrix()
    cam.position.set(cx + 208, this.floor + 208, cz + 208)
    cam.lookAt(cx, this.floor, cz)
    this.lighting(x, z)
    this.dots()
    return this
  }
  dispose() {
    if (this.land) release(this.land)
    this.sun.shadow.dispose()
    this.scene.clear()
  }
}
