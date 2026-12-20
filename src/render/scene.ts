// The country on screen. From places/sky/src/render/scene.ts: the same tiles, queue, batches and culling, at the height of a road.
// Changed: no helicopter, landing or signals. ROAD meshes, moods from places/rivers, and a view height the caller picks.
import * as T from 'three'
import { C, MOOD, U } from './look'
import { Batches } from './models'
import { terrain, makeWater } from './terrain'
import { RoadMeshes } from './roads'
import { tileM } from '../world/props'
import { prefs } from '../ui/preferences'
import { laneOff, type Road } from '../world/roads'
import type { World } from '../world/world'

const QUEUE_MS = 2.5,
  FAR_M = 80
export interface Focus {
  x: number
  y: number
  z: number
  vx: number
  vz: number
  /** Metres from the top of the frame to the bottom */
  view: number
}
export class Scene {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1600)
  sun = new T.DirectionalLight()
  sky = new T.HemisphereLight()
  batches = new Batches(this.scene)
  phone = matchMedia('(max-width:900px),(pointer:coarse)').matches
  water = makeWater(this.phone)
  roads: RoadMeshes
  tiles = new Map<number, ReturnType<typeof terrain>>()
  private queue: { x: number; z: number; d: number; key: number }[] = []
  private last = -1
  private wet = -1
  private dir = MOOD.day.dir
  private readonly sample = { x: 0, z: 0, yaw: 0 }
  private readonly visible = (x: number, z: number, y = this.focus.y, pad = 12) => {
    const f = this.focus,
      dx = x - f.x,
      dz = z - f.z
    return (
      Math.abs((dx - dz) * 0.707) < this.camera.right + pad &&
      Math.abs((dx + dz - 2 * (y - f.y)) * 0.408) < this.camera.top + pad
    )
  }
  private focus!: Focus
  constructor(
    readonly world: World,
    box: HTMLElement,
  ) {
    const { renderer: r, scene: s, sun: l } = this
    box.prepend(r.domElement)
    r.shadowMap.enabled = !this.phone
    r.shadowMap.type = T.PCFShadowMap
    l.castShadow = true
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.25
    Object.assign(l.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 10, far: 620 })
    l.shadow.mapSize.setScalar(this.phone ? 1024 : 2048)
    s.add(l, l.target, this.sky, this.water.mesh)
    this.roads = new RoadMeshes(s, world.roads)
    this.mood('day')
    const resize = () => {
      r.setPixelRatio(Math.min(this.phone ? 1 : 1.25, devicePixelRatio))
      r.setSize(innerWidth, innerHeight)
      this.last = -1
    }
    resize()
    addEventListener('resize', resize)
  }
  season(value: World['season']) {
    if (this.world.season === value) return
    this.world.season = value
    for (const t of this.tiles.values()) {
      this.scene.remove(t.terr)
      t.terr.geometry.dispose()
    }
    this.tiles.clear()
    this.last = this.wet = -1
  }
  mood(name: keyof typeof MOOD) {
    const M = MOOD[name],
      u = this.water.mesh.material.uniforms
    this.dir = M.dir
    this.sky.color.set(M.sky)
    this.sky.groundColor.set(M.ground)
    this.sky.intensity = M.hemiI
    this.sun.color.set(M.sun)
    this.sun.intensity = M.sunI
    u.uSun.value.fromArray(M.dir).normalize()
    u.uSunC.value.set(M.sun).multiplyScalar(M.sunI / 2.7)
    u.uHemi.value.set(M.sky).multiplyScalar(M.hemiI / 1.75)
    U.uTint.value.fromArray(M.tint)
    U.uFogC.value.set(M.fog)
    this.scene.background = C(M.fog)
  }
  stream(f: Focus, initial = false) {
    const { x, z } = f,
      a = Math.floor(x / tileM),
      b = Math.floor(z / tileM),
      k = a + b * 2048,
      wide = f.view * Math.max(1.8, innerWidth / innerHeight)
    this.roads.stream(x + f.vx * 0.6, z + f.vz * 0.6, wide * 0.62 + 90)
    if (this.last !== k) {
      this.last = k
      const radius = Math.ceil((wide * 0.62 + 90) / tileM) + 1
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
            v = j * tileM,
            d = Math.hypot(u + 32 - x - f.vx * 0.6, v + 32 - z - f.vz * 0.6)
          if (d < (radius + 0.4) * tileM) this.queue.push({ x: u, z: v, d, key })
        }
      this.queue.sort((p, q) => q.d - p.d)
    }
    const until = performance.now() + QUEUE_MS
    while (this.queue.length && (initial || performance.now() < until)) {
      const job = this.queue.pop()!,
        t = terrain(this.world, job.x, job.z, prefs.light)
      this.tiles.set(job.key, t)
      if (t.terr.visible) this.scene.add(t.terr)
      if (t.water && !this.water.mesh.visible) this.wet = -1
    }
    const wx = Math.round(x / 128),
      wz = Math.round(z / 128),
      wid = wx + wz * 1024
    if (wid !== this.wet || initial) {
      this.water.mesh.visible = [...this.tiles.values()].some((t) => t.water)
      if (this.water.mesh.visible) this.water.center(this.world, wx * 128, wz * 128)
      this.wet = wid
    }
  }
  /** A vehicle on a road */
  drive(name: string, r: Road, s: number, g: number, lane: number) {
    const R = this.world.roads,
      p = R.point(r, s, laneOff(r, g, lane), this.sample),
      rise = R.deck(r, s + 3 * g) - R.deck(r, s - 3 * g)
    this.batches.put(
      name,
      p.x,
      1.53 + R.deck(r, s),
      p.z,
      p.yaw + (g < 0 ? Math.PI : 0),
      1.12,
      1.12,
      -Math.atan2(rise, 6),
    )
  }
  draw(f: Focus, t: number, actors: (s: Scene) => void) {
    const h = f.view,
      w = (h * innerWidth) / innerHeight,
      { x: X, y: Y, z: Z } = f,
      { batches: b, camera: c, sun: l } = this
    this.stream(f)
    c.left = -w / 2
    c.right = w / 2
    c.top = h / 2
    c.bottom = -h / 2
    c.updateProjectionMatrix()
    c.position.set(X + 400, Y + 400, Z + 400)
    c.lookAt(X, Y, Z)
    c.updateMatrixWorld()
    l.target.position.set(Math.round(X), Math.round(Y), Math.round(Z))
    l.position.set(this.dir[0] * 260, this.dir[1] * 260, this.dir[2] * 260).add(l.target.position)
    U.uTime.value = t
    U.uFocus.value.set(X, 0, Z)
    U.uFog.value.set(h * 1.7, h * 3.2)
    this.focus = f
    const seen = this.visible
    b.begin()
    for (const tile of this.tiles.values()) {
      // Cull whole tiles horizontally. Elevation only affects the vertical projection.
      if (Math.abs((tile.x - X - tile.z + Z) * 0.707) > c.right + tileM + 14) continue
      for (const p of tile.props) {
        if (prefs.light && p.name.startsWith('field_')) continue
        if (!seen(p.x, p.z, p.y + 5, 14)) continue
        b.prop(p.name, p.x, p.y, p.z, p.ry, p.s, prefs.light || (p.x - X) ** 2 + (p.z - Z) ** 2 > FAR_M ** 2)
      }
    }
    this.roads.put(b, seen)
    actors(this)
    b.end()
    this.renderer.render(this.scene, c)
  }
}
