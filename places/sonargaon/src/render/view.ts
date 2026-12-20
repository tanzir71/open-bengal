import * as T from 'three'
import { MOOD, U, C } from './look.js'
import { townAt, askFor, untouched } from '../jobs/timeline'
import { places } from '../world/map'
import { model, pose } from './models'
import { ground } from '../world/world.js'
import { WeatherArt } from './rain'
import { Town, filterWater } from './town'
import { Thread } from './thread'
import type { State } from '../world/map'
import type { Walker } from '../sim/walk'
import { StreetArt } from './street'
export class View {
  rain = new WeatherArt()
  street = new StreetArt()
  renderer = new T.WebGLRenderer({ antialias: true, canvas: document.querySelector('canvas')! })
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900)
  sun = new T.DirectionalLight()
  sky = new T.HemisphereLight()
  thread = new Thread()
  hero!: T.Group
  town!: Town
  before?: Town
  preview?: T.Group
  split = 0
  wide = false
  zoom = 0
  async display(name: string, id: number) {
    this.hidePreview()
    const s = places()[id],
      m = (await model(name)).clone()
    m.position.set(s.x, ground(s.x, s.z), s.z)
    m.rotation.y = s.ry
    this.scene.add(m)
    this.preview = m
    this.town.hide = s
  }
  hidePreview() {
    this.preview?.removeFromParent()
    this.preview = undefined
    this.town.hide = undefined
  }
  height = 40
  constructor() {
    const r = this.renderer,
      l = this.sun
    filterWater(r.extensions.has('OES_texture_float_linear'))
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    l.castShadow = true
    Object.assign(l.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 420 })
    l.shadow.mapSize.setScalar(innerWidth < 900 ? 1024 : 2048)
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.25
    this.scene.add(this.rain, this.street, l, l.target, this.sky, this.thread)
    this.mood('day')
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  mood(key: keyof typeof MOOD) {
    const M = MOOD[key]
    this.sky.color.set(M.sky)
    this.sky.groundColor.set(M.ground)
    this.sky.intensity = M.hemiI
    this.sun.color.set(M.sun)
    this.sun.intensity = M.sunI
    this.sun.position.fromArray(M.dir).multiplyScalar(160).add(this.sun.target.position)
    U.uFogC.value.set(M.fog)
    U.uFog.value.set(60, 135)
    U.uTint.value.fromArray(M.tint)
    this.scene.background = C(M.fog)
  }
  async enter(run: State, p: Walker, who = 'f', season = 'cool', previousEra?: number) {
    if (this.town) {
      this.town.clearTiles()
      this.town.removeFromParent()
      this.hero.removeFromParent()
    }
    this.before?.clearTiles()
    this.before?.removeFromParent()
    const sale = townAt(places(), run, run.era)
      .filter((q) => askFor(run, run.era, q))
      .map((q) => q.id)
    this.town = new Town(run, season, sale, previousEra)
    this.before =
      run.deeds.length || run.causes.some((c) => c.era <= run.era)
        ? new Town(untouched(run), season)
        : undefined
    if (this.before) {
      this.before.visible = false
      this.scene.add(this.before)
    }
    this.hero = await model('hero_' + who)
    this.hero.scale.setScalar(1.55)
    this.scene.add(this.town, this.hero)
    await this.town.stream(p.x, p.z, this.height, innerWidth / innerHeight)
    this.before?.stream(p.x, p.z, 80, innerWidth / innerHeight)
  }
  draw(p: Walker, f: number, dt: number) {
    const x = T.MathUtils.lerp(p.prev.x, p.x, f),
      z = T.MathUtils.lerp(p.prev.z, p.z, f),
      k = innerWidth / innerHeight
    const view = (this.height = T.MathUtils.damp(
      this.height,
      this.wide ? 80 : this.zoom || (p.cart ? 52 : 40),
      8,
      dt,
    ))
    this.town.stream(x, z, view, k)
    this.before?.stream(x, z, 80, k)
    const divide = this.split && this.before?.children.length ? this.split : 0
    this.town.cull(x, z, view, k, divide)
    if (divide) this.before?.cull(x, z, view, k, 0, divide)
    const c = this.camera
    Object.assign(c, { left: (-view * k) / 2, right: (view * k) / 2, top: view / 2, bottom: -view / 2 })
    c.position.set(x + 185, 185, z + 185)
    c.lookAt(x, 0, z)
    c.updateProjectionMatrix()
    const a = Math.round(x * 8) / 8,
      b = Math.round(z * 8) / 8
    this.sun.position.sub(this.sun.target.position)
    this.sun.target.position.set(a, 0, b)
    this.sun.position.add(this.sun.target.position)
    U.uTime.value += dt
    U.uFocus.value.set(x, 0, z)
    this.hero.position.set(x, ground(x, z), z)
    this.hero.rotation.y = p.ry
    pose(this.hero, Math.sin(p.stride) * Math.min(p.speed * 0.3, 1))
    this.thread.draw(p, Math.min(1, view / 46))
    if (divide && this.before) {
      this.sun.castShadow = innerWidth > 900
      const r = this.renderer,
        w = Math.round(this.split * innerWidth)
      r.setScissorTest(true)
      r.setScissor(0, 0, w, innerHeight)
      this.before.visible = true
      this.town.visible = false
      r.render(this.scene, c)
      this.before.visible = false
      this.town.visible = true
      r.setScissor(w, 0, innerWidth - w, innerHeight)
      r.render(this.scene, c)
      r.setScissorTest(false)
    } else {
      this.sun.castShadow = true
      this.renderer.render(this.scene, c)
    }
  }
}
