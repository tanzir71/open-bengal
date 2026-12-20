import * as T from 'three'
import { follow } from '../world/framing'
import { World, hash } from '../world/world'
import { CAMERA } from '../tuning'
import { Combat } from '../sim/combat'
import { drawCombat } from './combat'
import { prefs } from '../ui/preferences'
import { wildlife } from './wildlife'
import { Sea } from '../sim/sea'
import { heightAt } from '../sim/waves'
import { drawSea } from './sea'
import { Run } from '../jobs/run'
import { Site } from '../jobs/world'
import { stage } from '../jobs/stages'
import { Traffic } from '../sim/traffic'
import { drawScale } from '../tuning'
import { beat } from '../sim/race'
import { Boat } from '../sim/boat'
import { Batches, playerBoat, wakeMat } from './models'
import { terrain, tileM, makeWater } from './terrain'
import { U, MOOD, C } from './look'

export class View {
  renderer = new T.WebGLRenderer({ antialias: true })
  scene = new T.Scene()
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1000)
  sun = new T.DirectionalLight()
  sky = new T.HemisphereLight()
  batch = new Batches(this.scene)
  water = makeWater()
  tiles = new Map<number, ReturnType<typeof terrain>>()
  player = new T.Group()
  wake = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wakeMat)
  view = CAMERA.viewM
  cx = 0
  cz = 0
  tile = -1
  tileRange = 0
  aspect = 1
  mood: keyof typeof MOOD = 'day'
  constructor(readonly w: World) {
    const { renderer, sun, scene } = this
    document.body.prepend(renderer.domElement)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const size = innerWidth < 900 ? CAMERA.phoneShadowPx : CAMERA.shadowPx
    sun.castShadow = true
    sun.shadow.mapSize.set(size, size)
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.25
    Object.assign(sun.shadow.camera, { left: -88, right: 88, top: 88, bottom: -88, near: 10, far: 420 })
    this.wake.renderOrder = 3
    scene.add(this.sky, sun, sun.target, this.water.mesh, this.player, this.wake)
    this.setMood('day')
    this.resize()
    addEventListener('resize', () => this.resize())
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-1, 0.3, -0.2, 0, 0, 0.2, 0, 0.06, -0.3, 0, 0.06, -0.3, 0, 0, 0.2, 1, 0.3, -0.2],
        3,
      ),
    )
    g.setAttribute('color', new T.Float32BufferAttribute(new Array(18).fill(0.83), 3))
    g.computeVertexNormals()
    this.batch.add('bird', g)
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight)
    this.aspect = innerWidth / innerHeight
  }
  setMood(m: keyof typeof MOOD) {
    this.mood = m
    const M = MOOD[m]
    this.sky.color.set(M.sky)
    this.sky.groundColor.set(M.ground)
    this.sky.intensity = M.hemiI
    this.sun.color.set(M.sun)
    this.sun.intensity = M.sunI
    const u = this.water.mesh.material.uniforms
    u.uSun.value.fromArray(M.dir).normalize()
    u.uSunC.value.set(M.sun).multiplyScalar(M.sunI / 2.7)
    u.uHemi.value.set(M.sky).multiplyScalar(M.hemiI / 1.75)
    U.uTint.value.fromArray(M.tint)
    U.uFogC.value.set(M.fog)
    this.scene.background = C(M.fog)
  }
  async reset(b: Boat, person = 'majhi') {
    const hull = await playerBoat(b.key, person)
    this.player.clear()
    this.player.add(hull)
    this.cx = b.x
    this.cz = b.z
    this.tile = -1
    this.view = CAMERA.viewM
    for (const t of this.tiles.values()) {
      this.scene.remove(t.terr)
      t.terr.geometry.dispose()
    }
    this.tiles.clear()
  }
  ground(x: number, z: number) {
    const tx = Math.floor(x / tileM),
      tz = Math.floor(z / tileM),
      key = tx + tz * 1024
    const range = Math.ceil((this.view * Math.hypot(Math.min(this.aspect, 2.7), 1.74) * 0.5 + 26) / tileM)
    if (key === this.tile && range === this.tileRange) return
    this.tile = key
    this.tileRange = range
    const X = tx * tileM,
      Z = tz * tileM
    this.water.center(this.w, X + 32, Z + 32)
    for (const [k, t] of this.tiles)
      if (Math.abs((k & 1023) - tx) > range || Math.abs((k >> 10) - tz) > range) {
        this.scene.remove(t.terr)
        t.terr.geometry.dispose()
        this.tiles.delete(k)
      }
    for (let i = tx - range; i <= tx + range; i++)
      for (let j = tz - range; j <= tz + range; j++) {
        const k = i + j * 1024
        if (i < 0 || j < 0 || this.tiles.has(k)) continue
        const t = terrain(this.w, i * tileM, j * tileM)
        this.tiles.set(k, t)
        this.scene.add(t.terr)
      }
  }
  camera(x: number, z: number, b: Boat, dt: number) {
    follow(this, this.w, x, z, b, dt)
    const { cam, cx, cz, view, aspect } = this
    cam.left = -(cam.right = (view * aspect) / 2)
    cam.bottom = -(cam.top = view / 2)
    cam.updateProjectionMatrix()
    cam.position.set(cx + 200, 200, cz + 200)
    cam.lookAt(cx, 0, cz)
    cam.updateMatrixWorld()
    const tex = 176 / this.sun.shadow.mapSize.x,
      fx = Math.round(cx / tex) * tex,
      fz = Math.round(cz / tex) * tex,
      M = MOOD[this.mood]
    this.sun.target.position.set(fx, 0, fz)
    this.sun.position.set(fx + M.dir[0] * 160, M.dir[1] * 160, fz + M.dir[2] * 160)
    U.uFocus.value.set(x, 0, z)
    if (this.mood === 'fogm') U.uFog.value.set(38, 102)
    else U.uFog.value.set(view * 1.45, view * 2.9)
  }
  visible(x: number, z: number, pad = 10) {
    const a = x - this.cx,
      b = z - this.cz
    return (
      Math.abs(a - b) * 0.707 < (this.view * this.aspect) / 2 + pad &&
      Math.abs(a + b) * 0.408 < this.view / 2 + pad
    )
  }
  draw(
    b: Boat,
    traffic: Traffic,
    fight: Combat,
    sea: Sea,
    run: Run,
    dock: Site,
    alpha: number,
    t: number,
    dt: number,
  ) {
    const x = b.px + (b.x - b.px) * alpha,
      z = b.pz + (b.z - b.pz) * alpha,
      yaw = b.prevYaw + (b.yaw - b.prevYaw) * alpha
    U.uTime.value = t
    this.camera(x, z, b, dt)
    this.ground(x, z)
    const batch = this.batch
    batch.begin()
    for (const tile of this.tiles.values())
      for (const p of tile.props) {
        if (this.visible(p.x, p.z)) batch.prop(p.name, p.x, p.y, p.z, p.ry, p.s, Math.hypot(p.x - x, p.z - z))
      }
    const steps = traffic.steps
    if (steps && this.visible(steps.x, steps.z)) {
      batch.put('ghat_steps', steps.x, 0.1, steps.z, steps.yaw)
      if (dock.water)
        batch.put(
          'tube_well',
          steps.x - 6 * Math.sin(steps.yaw),
          1,
          steps.z - 6 * Math.cos(steps.yaw),
          steps.yaw,
        )
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + t * 0.085,
        r = 16 + hash(i, 0) * 18
      batch.put(
        'bird',
        x + r * Math.sin(a),
        6 + Math.sin(t + i),
        z + r * Math.cos(a),
        a + Math.PI / 2,
        0.68,
        0.68,
        0,
        Math.sin(t * 3 + i) * 0.17,
      )
    }
    for (const h of traffic.items.values()) {
      if (h.key === 'rescue_raft' || !this.visible(h.x, h.z, 32)) continue
      batch.put(h.key, h.x, 0, h.z, h.yaw, drawScale[h.key] || 1)
      if (h.key === 'dingi' || h.key === 'tea_boat' || h.key === 'guava_boat')
        batch.put('fisherman', h.x - 2 * Math.sin(h.yaw), 0.24, h.z - 2 * Math.cos(h.yaw), h.yaw)
      if (h.span)
        batch.put(
          h.span,
          h.x + (Math.sin(h.yaw) * h.len) / 2,
          12.9,
          h.z + (Math.cos(h.yaw) * h.len) / 2,
          h.yaw,
          1,
          h.len / 32,
        )
    }
    const s = stage(run)
    if (run.job?.type === 'tow' && s) {
      if (s.kind === 'deliver') batch.put('dingi', x - 12 * Math.sin(yaw), 0, z - 12 * Math.cos(yaw), yaw)
    }
    if (run.job && run.stage > 0 && ['cargo', 'fish_run', 'relief'].includes(run.job.type))
      batch.put('cargo_crate', x, 0.38, z, yaw)
    U.uSL.value.set(x + Math.sin(yaw) * 9, z + Math.cos(yaw) * 9, 0, run.lamp ? 1 : 0)
    this.water.mesh.material.uniforms.uAmp.value = sea.amp
    this.water.mesh.material.uniforms.uRain.value = sea.rain ? 1 : 0
    const y = prefs.reduced ? 0 : sea.signal ? heightAt(x, z, t, sea.amp) : Math.sin(t * 2) * 0.04
    this.player.position.set(x, y, z)
    if (b.key === 'baich_boat') {
      const hull = this.player.children[0],
        pull = 0.32 * beat(run)
      const left = hull.getObjectByName('oars_l'),
        right = hull.getObjectByName('oars_r')
      if (left) left.rotation.y = pull
      if (right) right.rotation.y = -pull
    }
    this.player.rotation.set(
      prefs.reduced ? 0 : sea.pitch,
      yaw,
      prefs.reduced ? 0 : sea.heel - b.slip * 0.018,
      'YXZ',
    )
    const speed = Math.abs(b.speed),
      len = speed * 3.6
    this.wake.visible = speed > 0.3
    this.wake.scale.set(3 + speed * 0.65, 1, len)
    this.wake.rotation.y = yaw + Math.atan2(b.slip, speed) * 0.35
    this.wake.position.set(x - Math.sin(yaw) * (len / 2 + 3), 0.12, z - Math.cos(yaw) * (len / 2 + 3))
    drawCombat(batch, b, fight, run, t)
    drawSea(batch, b, run, sea, t)
    wildlife(batch, b, this.w, t, run)
    batch.end()
    this.renderer.render(this.scene, this.cam)
  }
}
