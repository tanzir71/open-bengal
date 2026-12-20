import { prefs } from '../ui/preferences'
import * as T from 'three'
import { MOOD, C, U } from './look'
import { Batches } from './models'
import { terrain, makeWater } from './terrain'
import { tileM } from '../world/props'
import { Landing, helicopter, SCALE, SCALE_HIGH } from './air'
import { World, clamp, type Site } from '../world/world'
import type { Flight } from '../sim/flight'
import { MAP, VIEW } from '../tuning'

const m = MOOD.day
export class Scene {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1600)
  sun = new T.DirectionalLight(C(m.sun), m.sunI)
  sky = new T.HemisphereLight(C(m.sky), C(m.ground), m.hemiI)
  batches = new Batches(this.scene)
  water = makeWater()
  tiles = new Map<number, ReturnType<typeof terrain>>()
  queue: { x: number; z: number; d: number; key: number }[] = []
  landing = new Landing(this.scene)
  bird!: Awaited<ReturnType<typeof helicopter>>
  phone = matchMedia('(max-width:900px),(pointer:coarse)').matches
  last = -1
  wet = -1
  constructor(public world: World) {
    const { renderer: r, scene: s, sun: l } = this
    document.body.prepend(r.domElement)
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    s.background = C(m.fog)
    l.castShadow = true
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.25
    const hs = 188
    Object.assign(l.shadow.camera, { left: -hs, right: hs, top: hs, bottom: -hs, near: 10, far: 620 })
    l.shadow.mapSize.setScalar(this.phone ? 512 : 1024)
    s.add(l, l.target, this.sky, this.water.mesh)
    U.uFog.value.set(180, 300)
    const resize = () => {
      r.setPixelRatio(Math.min(this.phone ? 1 : 1.25, devicePixelRatio))
      r.setSize(innerWidth, innerHeight)
      this.last = -1
    }
    resize()
    addEventListener('resize', resize)
  }
  async init(f: Flight) {
    if (this.bird?.group.name !== f.key) {
      if (this.bird) this.scene.remove(this.bird.group)
      this.bird = await helicopter(f.key)
      this.bird.group.name = f.key
      this.scene.add(this.bird.group)
    }
    this.last = this.wet = -1
    for (const t of this.tiles.values()) {
      this.scene.remove(t.terr)
      t.terr.geometry.dispose()
    }
    this.tiles.clear()
    this.stream(f.x, f.z, 0, 0, true)
  }
  stream(x: number, z: number, vx: number, vz: number, initial = false) {
    const a = Math.floor(x / tileM),
      b = Math.floor(z / tileM),
      k = a + b * 2048,
      aspect = innerWidth / innerHeight
    if (this.last !== k) {
      this.last = k
      const radius = Math.ceil((Math.max(1.8, aspect) * VIEW.highM * 0.62 + 90) / tileM) + 1
      for (const [id, t] of this.tiles)
        if (Math.max(Math.abs((id % 2048) - a), Math.abs(Math.floor(id / 2048) - b)) > radius + 1) {
          this.tiles.delete(id)
          this.scene.remove(t.terr)
          t.terr.geometry.dispose()
        }
      this.queue.length = 0
      for (let i = a - radius; i <= a + radius; i++)
        for (let j = b - radius; j <= b + radius; j++) {
          const key = i + j * 2048
          if (this.tiles.has(key)) continue
          const u = i * tileM,
            v = j * tileM
          const d = Math.hypot(u + 32 - x - vx * 0.52, v + 32 - z - vz * 0.52)
          if (d < (radius + 0.4) * tileM) this.queue.push({ x: u, z: v, d, key })
        }
      this.queue.sort((p, q) => q.d - p.d)
    }
    const until = performance.now() + MAP.queueMs
    while (this.queue.length && (initial ? this.queue.at(-1)!.d < 200 : performance.now() < until)) {
      const job = this.queue.pop()!,
        t = terrain(this.world, job.x, job.z, prefs.light)
      this.tiles.set(job.key, t)
      if (t.terr.visible) this.scene.add(t.terr)
    }
    const wx = Math.round(x / 128),
      wz = Math.round(z / 128),
      wid = wx + wz * 1024
    if (wid !== this.wet) {
      this.water.mesh.visible = false
      for (const tile of this.tiles.values())
        if (tile.water) {
          this.water.mesh.visible = true
          break
        }
      if (this.water.mesh.visible) {
        this.water.center(this.world, wx * 128, wz * 128)
        this.wet = wid
      }
    }
  }
  site(s: Site, t: number, walk: number, aboard: number) {
    const { x, z } = s,
      y = s.height + 1.2,
      b = this.batches
    this.landing.zone.visible = true
    this.landing.zone.position.set(x, y + 0.2, z)
    b.put(s.kind === 'base' ? 'helipad_large' : 'helipad', x, y + 0.05, z)
    b.put('windsock', x + 17, y, z - 12)
    if (s.kind === 'post') {
      b.put('border_post', x - 15, y, z - 16, 0.6)
      b.put('sandbag_wall', x + 4, y, z - 19)
    } else {
      b.put('fuel_drums', x + 14, y, z - 16)
      b.put('fuel_bowser', x + 6, y, z - 20, -1.57)
      if (s.kind !== 'fuel') {
        b.put(s.kind === 'base' ? 'hangar' : 'camp_tent', x - 16, y, z - 15, 0.8)
        b.put('field_hospital', x - 22, y, z + 6, 1.57)
      }
    }
    if (s.kind !== 'fuel') {
      for (let i = 0; i < 5; i++) {
        const u = walk ? clamp(Math.abs(walk) * 1.5 - i * 0.1) : 0,
          p = walk < 0 ? 1 - u : u
        if ((walk > 0 && p >= 1) || (!walk && aboard && s.kind !== 'post')) continue
        const X = x + (-12 + (i % 3) * 2) * (1 - p) - 2 * p,
          Z = z + (-5 + Math.floor(i / 3) * 2) * (1 - p)
        b.put(
          'soldier',
          X,
          y + (walk ? Math.abs(Math.sin(t * 10 + i)) * 0.28 : 0),
          Z,
          walk < 0 ? -2.1 : 1,
          1.35,
        )
      }
    }
  }
  smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({
      color: '#e78b54',
      flatShading: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    128,
  )
  signals(d: import('../dispatch/types').Day) {
    const cloud = this.smoke
    if (!cloud.parent) {
      this.scene.add(cloud)
      cloud.frustumCulled = false
    }
    cloud.count = 0
    for (const p of d.posts) {
      if (!p.contact) continue
      const s = this.world.front.sites.find((s) => s.id === p.id)!
      if (Math.hypot(d.heli.x - s.x, d.heli.z - s.z) > 300) continue
      for (let i = 0; i < 48; i++) {
        const a = ((s.out! + ((i % 6) - 3) * 12) * Math.PI) / 180,
          u = (d.t * 0.28 + i / 48) % 1
        const x = s.x + 74 * Math.sin(a),
          z = s.z + 74 * Math.cos(a)
        const obj = this.batches.dummy
        obj.position.set(x + u * 6, this.world.ground(x, z) + u * 22, z + u * 3)
        obj.scale.setScalar(1 + u * 3)
        obj.updateMatrix()
        cloud.setMatrixAt(cloud.count++, obj.matrix)
      }
    }
    cloud.instanceMatrix.needsUpdate = true
  }
  draw(f: Flight, t: number, walk: number, aboard: number, extra?: (view: Scene) => void) {
    const { x, y, z, view: h } = f,
      w = (h * innerWidth) / innerHeight
    this.stream(x, z, f.vx, f.vz)
    const b = this.batches,
      c = this.camera,
      l = this.sun
    const lead = ((VIEW.aheadShare - 0.5) * h) / 100,
      X = x + f.vx * lead,
      Z = z + f.vz * lead,
      Y = y - f.up * 0.35
    c.left = -w * 0.5
    c.right = w * 0.5
    c.top = h * 0.5
    c.bottom = -h * 0.5
    c.updateProjectionMatrix()
    c.position.set(X + 400, Y + 400, Z + 400)
    c.lookAt(X, Y, Z)
    c.updateMatrixWorld()
    l.target.position.set(Math.round(X), Math.round(Y), Math.round(Z))
    l.position.set(m.dir[0] * 260, m.dir[1] * 260, m.dir[2] * 260).add(l.target.position)
    U.uTime.value = t
    U.uFocus.value.set(x, 0, z)
    b.begin()
    for (const tile of this.tiles.values()) {
      for (const p of tile.props) {
        if (prefs.light && (p.name.startsWith('field_') || p.name === 'paddy_flooded')) continue
        const dx = p.x - X,
          dz = p.z - Z
        if (
          Math.abs((dx - dz) * 0.707) > w * 0.5 + 10 ||
          Math.abs((dx + dz - 2 * (p.y + 5 - Y)) * 0.408) > h * 0.5 + 14
        )
          continue
        b.prop(p.name, p.x, p.y, p.z, p.ry, p.s, prefs.light || f.up > 19 || dx * dx + dz * dz > 6400)
      }
    }
    const s = this.world.near(x, z, 260)
    this.landing.zone.visible = false
    if (
      s &&
      Math.abs((s.x - X - s.z + Z) * 0.707) < w * 0.5 + 40 &&
      Math.abs((s.x - X + s.z - Z - 2 * (s.height - Y)) * 0.408) < h * 0.5 + 40
    )
      this.site(s, t, walk, aboard)
    this.landing.update(x, z, y, Math.max(0, this.world.ground(x, z)), f.safe, t, this.world.cell(x, z, 2))
    const bird = this.bird
    bird.group.position.set(x, y + 0.25, z)
    bird.group.rotation.set(f.pitch, f.yaw, f.bank, 'YXZ')
    bird.group.scale.setScalar(SCALE + (SCALE_HIGH - SCALE) * clamp((f.up - 14) / 20))
    for (const d of bird.doors) d.position.z = d.userData.z - (f.landed ? 1.5 : 0)
    for (const g of bird.guns) g.visible = !!aboard
    extra?.(this)
    b.end()
    this.renderer.render(this.scene, c)
  }
}
