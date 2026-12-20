import { detailLevels } from './detail'
import { twist } from '../sim/work'
import type { Voyage } from '../sim/voyage'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { U, MOOD, propMat, heightAt, WAVES, WAKE, terrainMaterial, waterMaterial } from './look'
import { step, type World, type Home } from '../rules/world'
import type { Sky } from '../rules/sky'
import type { Tile } from './tiles.worker'
import type { Helm, Motion } from '../sim/boat'
const loader = new GLTFLoader()
type Chunk = Tile & { mesh: T.Mesh; ground: T.Mesh }
const dummy = new T.Object3D(),
  color = new T.Color(),
  vec = new T.Vector3()
export class Sea {
  rain = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xd4dcda, transparent: true, opacity: 0.4, depthWrite: false }),
  )
  renderer = new T.WebGLRenderer({ canvas: document.querySelector('#sea')!, antialias: true })
  scene = new T.Scene()
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900)
  light = new T.DirectionalLight()
  hemi = new T.HemisphereLight()
  water = waterMaterial()
  terrain = terrainMaterial()
  boat = new T.Group()
  walker = new T.Group()
  captain = new T.Object3D()
  wake = new T.Mesh(new T.PlaneGeometry(11, 23).rotateX(-Math.PI / 2), WAKE)
  worker = new Worker(new URL('./tiles.worker.ts', import.meta.url), { type: 'module' })
  chunks = new Map<string, Chunk>()
  pool: Chunk[] = []
  pending = new Set<string>()
  batches = new Map<string, T.InstancedMesh[]>()
  files: Record<string, string> = {}
  loading = new Set<string>()
  people = new Map<string, T.Object3D>()
  slow = 0
  ratio = 1
  steady = false
  ox = 0
  oz = 0
  view = 56
  cx = NaN
  cz = 0
  tick = 0
  wave = 0
  time = 0
  constructor(
    public world: World,
    home: Home,
    public sky: Sky,
  ) {
    const { scene, light: l, renderer: r } = this
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    l.castShadow = true
    Object.assign(l.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 420 })
    l.shadow.mapSize.setScalar(innerWidth < 900 ? 1024 : 2048)
    l.shadow.bias = -0.0006
    l.shadow.normalBias = 0.25
    const drops = new Float32Array(1300 * 6)
    for (let j = 0; j < 1300; j++) {
      const X = ((j * 71.3) % 190) - 95,
        Y = (j * 19.47) % 48,
        Z = ((j * 117.71) % 190) - 95
      drops.set([X, Y, Z, X + 0.5, Y + 2.3, Z + 0.3], j * 6)
    }
    this.rain.geometry.setAttribute('position', new T.BufferAttribute(drops, 3))
    this.rain.renderOrder = 7
    scene.add(this.rain, l, l.target, this.hemi, this.boat, this.wake)
    this.wake.renderOrder = 3
    this.worker.onmessage = (e) => this.add(e.data)
    this.worker.postMessage({ seed: world.seed, home })
    this.resize()
  }
  resize() {
    this.renderer.setPixelRatio((this.ratio = Math.min(devicePixelRatio, innerWidth < 950 ? 1 : 1.25)))
    this.renderer.setSize(innerWidth, innerHeight)
  }
  async model(name: string) {
    const root = (await loader.loadAsync('models/' + this.files[name])).scene.children[0]
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = propMat
        o.receiveShadow = o.castShadow = true
      }
    })
    return root
  }
  async switchCaptain(name: string) {
    if (!this.people.has(name)) this.people.set(name, await this.model(name))
    const p = this.people.get(name)!
    for (const k of ['lower_sit', 'hat_mathal']) {
      const part = p.getObjectByName(k)
      if (part) part.visible = false
    }
    this.captain.removeFromParent()
    this.walker.clear()
    p.scale.setScalar(1.12)
    this.boat.getObjectByName('seat')!.add(p)
    this.walker.add(p.clone())
    this.captain = p
  }
  reset(world: World, home: Home, sky: Sky) {
    this.world = world
    this.sky = sky
    this.cx = NaN
    this.tick = 0
    this.worker.terminate()
    this.worker = new Worker(new URL('./tiles.worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (e) => this.add(e.data)
    this.worker.postMessage({ seed: world.seed, home })
    this.pending.clear()
    for (const c of this.chunks.values()) {
      c.mesh.visible = c.ground.visible = false
      this.pool.push(c)
    }
    this.chunks.clear()
  }
  async init(x: number, z: number, who = 'majhi') {
    this.tiles(x, z)
    const kit: { name: string; file: string }[] = await (await fetch('models/manifest.json')).json()
    for (const f of kit) this.files[f.name] = f.file
    const [ship, master, mate] = await Promise.all(['shampan', who, 'fisherman'].map((k) => this.model(k)))
    for (const k of ['sail', 'lamp_pole']) ship.getObjectByName(k)!.visible = false
    for (const p of [master, mate]) {
      for (const k of ['lower_sit', 'hat_mathal', ...(p === mate ? ['hat_gamcha'] : [])]) {
        const part = p.getObjectByName(k)
        if (part) part.visible = false
      }
      p.scale.setScalar(1.12)
      ship.getObjectByName(p === master ? 'seat' : 'mid')!.add(p)
    }
    mate.rotation.y = Math.PI
    this.people.set(who, master)
    this.captain = master
    this.walker.add(master.clone())
    this.scene.add(this.walker)
    this.boat.add(ship)
    this.boat.scale.setScalar(1.35)
    await Promise.all(['gull', 'dingi', 'foam', 'float', 'cork'].map((k) => this.batch(k)))
  }
  async batch(k: string) {
    this.loading.add(k)
    let g: T.BufferGeometry
    if (k === 'foam' || k === 'cork' || k === 'float') {
      g = new T.IcosahedronGeometry(1, 0).scale(
        k === 'foam' ? 1.25 : 0.28,
        k === 'foam' ? 0.045 : 0.23,
        k === 'foam' ? 0.07 : 0.28,
      )
      const c = new T.Color(k === 'float' ? '#d8703a' : '#eef0ea')
      const data = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
      g.setAttribute('color', new T.BufferAttribute(data, 3))
    } else {
      const o = await this.model(k),
        gs: T.BufferGeometry[] = []
      if (k === 'fisherman')
        for (const part of ['lower_sit', 'hat_gamcha', 'hat_mathal']) {
          const e = o.getObjectByName(part)
          if (e) e.visible = false
        }
      o.updateMatrixWorld(true)
      o.traverseVisible((m) => {
        if (m instanceof T.Mesh) {
          const geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
          geom.applyMatrix4(m.matrixWorld)
          for (const a of Object.keys(geom.attributes))
            if (!['position', 'color', 'normal'].includes(a)) geom.deleteAttribute(a)
          gs.push(geom)
        }
      })
      g = gs.length === 1 ? gs[0] : mergeGeometries(gs)
    }
    const levels = detailLevels(g).map((geometry, i) => {
      const mesh = new T.InstancedMesh(geometry, propMat, 512)
      mesh.frustumCulled = false
      mesh.castShadow = i === 0 && k !== 'foam'
      mesh.receiveShadow = i !== 2
      mesh.count = 0
      this.scene.add(mesh)
      return mesh
    })
    this.batches.set(k, levels)
  }
  put(k: string, x: number, z: number, y: number, ry: number, s = 1) {
    const levels = this.batches.get(k)
    if (!levels) {
      if (!this.loading.has(k) && this.files[k]) void this.batch(k)
      return
    }
    const d = (x - this.cx) ** 2 + (z - this.cz) ** 2
    const m = levels[Math.min(levels.length - 1, d > 5000 ? 2 : d > 1600 ? 1 : 0)]
    if (m.count === 512) return
    dummy.position.set(x - this.ox, y, z - this.oz)
    dummy.rotation.y = ry
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    m.setMatrixAt(m.count++, dummy.matrix)
  }
  add(t: Tile) {
    const key = t.ox + ',' + t.oz
    this.pending.delete(key)
    let chunk = this.pool.pop()
    if (!chunk) {
      const g = new T.PlaneGeometry(128, 128, 64, 64).rotateX(-Math.PI / 2)
      const mesh = new T.Mesh(g, this.water),
        ground = new T.Mesh(g, this.terrain)
      ground.receiveShadow = true
      this.scene.add(mesh, ground)
      chunk = { ...t, mesh, ground }
    }
    Object.assign(chunk, t)
    const geom = chunk.mesh.geometry,
      attr = geom.getAttribute('field')
    if (attr) {
      attr.array.set(t.field)
      attr.needsUpdate = true
    } else geom.setAttribute('field', new T.BufferAttribute(t.field, 4))
    this.chunks.set(key, chunk)
  }
  tiles(x: number, z: number) {
    const r = Math.ceil(this.view * 1.5 * Math.max(1, innerWidth / innerHeight / 1.9))
    for (const [key, c] of this.chunks)
      if (Math.max(Math.abs(c.ox + 64 - x), Math.abs(c.oz + 64 - z)) > r + 160) {
        c.mesh.visible = c.ground.visible = false
        this.chunks.delete(key)
        this.pool.push(c)
      }
    for (let i = Math.floor((x - r) / 128); i <= Math.floor((x + r) / 128); i++)
      for (let j = Math.floor((z - r) / 128); j <= Math.floor((z + r) / 128); j++) {
        const key = i * 128 + ',' + j * 128
        if (!this.chunks.has(key) && !this.pending.has(key)) {
          this.pending.add(key)
          this.worker.postMessage({ x: i * 128, z: j * 128 })
        }
      }
  }
  height(x: number, z: number) {
    return heightAt(x, z, this.time, this.wave)
  }
  atmosphere(t: number, x: number, z: number) {
    const h = this.sky.minute(t),
      fog = this.sky.fog(t),
      f = this.sky.force(t)
    const a = h < 325 ? 'night' : h < 365 ? 'dawn' : h < 1060 ? 'day' : h < 1100 ? 'dusk' : 'night'
    const b = h < 325 ? 'dawn' : h < 365 ? 'day' : h < 1060 ? 'dusk' : 'night'
    const A = MOOD[a],
      B = MOOD[b],
      m = step(
        a === 'night' ? 285 : a === 'dawn' ? 325 : a === 'day' ? 1020 : 1060,
        a === 'night' ? 325 : a === 'dawn' ? 365 : a === 'day' ? 1060 : 1100,
        h,
      )
    const D = f > 0.4 ? MOOD.storm : f ? MOOD.grey : MOOD.fogm,
      F = Math.max(fog, Math.min(1, f * 2))
    const mix = (k: 'sunI' | 'hemiI' | 'night') => (A[k] + (B[k] - A[k]) * m) * (1 - F) + F * D[k]
    const blend = (c: T.Color, k: 'sky' | 'ground' | 'sun' | 'fog') =>
      c.set(A[k]).lerp(color.set(B[k]), m).lerp(color.set(D[k]), F)
    const {
      light: l,
      hemi,
      water: { uniforms: u },
    } = this
    blend(l.color, 'sun')
    l.intensity = mix('sunI')
    blend(hemi.color, 'sky')
    blend(hemi.groundColor, 'ground')
    hemi.intensity = mix('hemiI')
    u.uSun.value.fromArray(A.dir).lerp(vec.fromArray(B.dir), m).lerp(vec.fromArray(D.dir), F).normalize()
    const quantum = 160 / l.shadow.mapSize.x
    l.target.position.set(Math.round(x / quantum) * quantum, 0, Math.round(z / quantum) * quantum)
    l.position.copy(l.target.position).addScaledVector(u.uSun.value, 160)
    u.uSunC.value.copy(l.color).multiplyScalar(l.intensity / 2.7)
    u.uHemi.value.copy(hemi.color).multiplyScalar(hemi.intensity / 1.75)
    U.uTint.value.fromArray(A.tint).lerp(vec.fromArray(B.tint), m).lerp(vec.fromArray(D.tint), F)
    U.uDark.value = 1 - 0.58 * mix('night')
    U.uFog.value.set(100 - 80 * fog, 190 - 130 * fog)
    this.scene.background = blend(U.uFogC.value, 'fog')
  }
  draw(b: Helm, m: Motion, t: number, dt: number, game: Voyage) {
    const { x, z, ry } = b,
      { world: w, sky: s, cam } = this
    if (dt > 0.024 && dt < 0.25) this.slow++
    else this.slow = Math.max(0, this.slow - 1)
    if (this.slow > 22 && this.ratio > 0.66) {
      this.ratio = Math.max(0.66, this.ratio - 0.15)
      this.renderer.setPixelRatio(this.ratio)
      this.slow = 0
    }
    this.time += dt
    U.uTime.value = this.time
    const tide = (U.uTide.value = s.tide(t)),
      e = w.edge(x, z, tide)
    const follow = 1 - Math.exp(-dt * 4)
    const camp = game.run.camp
    this.view +=
      ((camp
        ? camp.pitched
          ? 37
          : 46
        : game.run.weather.danger
          ? 50
          : game.warning
            ? 92
            : game.run.net?.phase === 'haul'
              ? 34
              : game.run.net
                ? 66
                : m.v > 10
                  ? 92
                  : e < 46
                    ? 50
                    : 56) -
        this.view) *
      follow
    const lean = Math.max(0, 19 - e * 0.48)
    const px = camp?.x ?? x + (lean * (w.edge(x + 14, z, tide) - w.edge(x - 14, z, tide))) / 28,
      pz = camp?.z ?? z + (lean * (w.edge(x, z + 14, tide) - w.edge(x, z - 14, tide))) / 28
    if (!isFinite(this.cx) || Math.hypot(x - this.cx, z - this.cz) > 80) {
      this.cx = px
      this.cz = pz
    }
    this.cx += (px - this.cx) * follow
    this.cz += (pz - this.cz) * follow
    if (this.tick++ % 12 === 0) this.tiles(this.cx, this.cz)
    const ox = (this.ox = Math.round(x / 2048) * 2048),
      oz = (this.oz = Math.round(z / 2048) * 2048)
    U.uShift.value.set(ox % 4096, oz % 4096)
    for (let i = 0; i < 4; i++) {
      const d = WAVES[i]
      U.uPhase.value.setComponent(i, 2 * Math.PI * (((d[0] * ox + d[1] * oz) / d[2]) % 1))
    }
    const cx = this.cx - ox,
      cz = this.cz - oz,
      r = this.view * 0.5,
      ar = innerWidth / innerHeight
    cam.left = -r * ar
    cam.right = r * ar
    cam.top = r
    cam.bottom = -r
    cam.position.set(cx + 185, 185, cz + 185)
    cam.lookAt(cx, 0, cz)
    cam.updateProjectionMatrix()
    U.uFocus.value.set(x - ox, 0, z - oz)
    U.uSurf.value = s.surf(t)
    this.atmosphere(t, x - ox, z - oz)
    const force = s.force(t)
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = this.tick % 2 === 1 || this.tick === 0
    this.rain.visible = force > 0.05
    this.rain.geometry.setDrawRange(0, Math.floor(force * 1300) * 2)
    this.rain.position.set(cx, -((this.time * 21) % 18), cz)
    for (let j = 0; j < 4; j++)
      if (force > 0.1)
        this.put('gull', x - 14 + j * 7, z + 24 - ((this.time * 9 + j * 4) % 58), 7, Math.PI, 1.6)
    this.wave = this.water.uniforms.uAmp.value = s.waveAt(w, x, z, t) * 1.3
    for (const levels of this.batches.values()) for (const batch of levels) batch.count = 0
    for (const c of this.chunks.values()) {
      c.mesh.position.set(c.ox + 64 - ox, 0, c.oz + 64 - oz)
      c.ground.position.copy(c.mesh.position)
      const nearTile =
        Math.abs(c.ox + 64 - this.cx) < r * (ar + 1.74) * 0.708 + 68 &&
        Math.abs(c.oz + 64 - this.cz) < r * (ar + 1.74) * 0.708 + 68
      c.mesh.visible = nearTile
      c.ground.visible = c.land && nearTile
      if (!nearTile) continue
      for (const p of c.props) {
        const dx = p[1] - this.cx,
          dz = p[2] - this.cz
        if (Math.abs(dx - dz) > r * ar * 1.42 + 18 || Math.abs(dx + dz) > r * 2.45 + 26) continue
        if (p[0] === 'foam') {
          const Y = this.height(p[1], p[2]) + 0.08
          this.put('foam', p[1], p[2], Y, 0.6 + p[3] * 0.08, 0.75)
          this.put('foam', p[1] + 1, p[2] - 0.6, Y + 0.02, 0.72, 0.34)
          continue
        }
        if (p[0] === 'gull') {
          const a = this.time * 0.42 + p[3]
          this.put(
            'gull',
            p[1] + Math.sin(a) * 6,
            p[2] + Math.cos(a) * 6,
            p[5] + Math.sin(a * 3),
            a + 1.57,
            1.4,
          )
        } else this.put(p[0], p[1], p[2], p[5] || this.height(p[1], p[2]) + 0.1, p[3], p[4])
      }
    }
    for (let j = 0; j < U.uGlow.value.length; j++) {
      const s = game.shoals[j],
        v = U.uGlow.value[j]
      if (!s || s.d > 180) {
        v.w = 0
        continue
      }
      v.set(s.x - ox, s.z - oz, s.r * 0.7, s.sign === 'glow' ? 1 : -1)
      if (s.sign === 'glow') continue
      for (let i = 0; i < (s.sign === 'birds' ? 12 : 5); i++) {
        const a = i * 2.4 + this.time * 0.55,
          q = s.r * (0.17 + i * 0.032)
        const X = s.x + q * Math.cos(a),
          Z = s.z + q * Math.sin(a)
        this.put('foam', X, Z, this.height(X, Z) + 0.18, a, 0.6)
        if (s.sign === 'birds') this.put('gull', X, Z, 4 + (i % 4) + Math.sin(a), -a, 1.7)
      }
    }
    this.walker.visible = !!camp
    this.captain.visible = !camp
    U.uFire.value.w = 0
    U.uHigh.value = -1000
    if (camp) {
      const H = camp.x,
        J = camp.z,
        y = 1.2 * step(1.6, 14, -w.edge(H, J, tide)) + 0.5 * step(16, 40, -w.edge(H, J, tide))
      this.walker.position.set(H - ox, y, J - oz)
      this.walker.rotation.y = camp.ry
      const left = this.walker.getObjectByName('leg_l'),
        right = this.walker.getObjectByName('leg_r')
      if (left && right) {
        left.rotation.x = Math.sin(camp.walk * 4) * 0.48
        right.rotation.x = -left.rotation.x
      }
      const turn = s.tideNext(t)
      U.uHigh.value = ((turn.rising ? turn : s.tideNext(turn.at + 10)).height * 8) / 0.55
      if (camp.tarp) this.put('tarp_tent', H - 3, J - 1, y, 1.3)
      if (camp.fire) {
        this.put('campfire', H + 2, J + 1, y, 0)
        U.uFire.value.set(H + 2 - ox, J + 1 - oz, 9, game.night ? 1 : 0.35)
      }
      if (w.ground(H, J) === 'sand') {
        this.put('red_crabs', H + 5, J - 4, y, 0.4)
        if (s.seasonOf(s.dayOf(t)) === 'winter') this.put('olive_turtle', H - 6, J - 3, y, -0.8)
      }
    }
    const rig = game.run.rig,
      job = game.job
    if (twist(game.run, 'fog') && s.minute(t) < 540) U.uFog.value.set(20, 60)
    if (job && job.place === 'sea' && job.kind !== 'catch' && Math.hypot(job.x - x, job.z - z) < 155)
      this.put(
        job.kind === 'meet'
          ? 'sea_trawler'
          : game.run.trip?.type === 'lostnet'
            ? 'net_floats'
            : 'engine_nouka',
        job.x,
        job.z,
        this.height(job.x, job.z),
        1.8,
        1.3,
      )
    if (game.run.job.towing)
      this.put('engine_nouka', x - 21 * Math.sin(ry), z - 21 * Math.cos(ry), this.height(x, z), ry, 1.2)
    const count = game.run.trip?.people || 0
    if (game.run.stage > 0 && !game.run.job.towing)
      for (let i = 0; i < count; i++) {
        const a = ((i % 2) - 0.5) * 1.6,
          d = 1 + Math.floor(i / 2)
        this.put(
          'fisherman',
          x + a * Math.cos(ry) + d * Math.sin(ry),
          z - a * Math.sin(ry) + d * Math.cos(ry),
          this.height(x, z) + 0.9,
          ry,
        )
      }
    this.boat.getObjectByName('net_pile')!.scale.setScalar(1 + 0.12 * game.run.gear.net)
    if (game.run.gear.radio) this.put('item_radio', x + 1, z, this.height(x, z) + 1.7, ry)
    if (game.run.gear.lamp === 2) this.put('item_led', x, z, this.height(x, z) + 3, ry)

    this.boat.getObjectByName('sail')!.visible = rig.sail
    this.boat.getObjectByName('lamp_pole')!.visible = rig.lamp
    if (rig.sail) this.boat.getObjectByName('sail')!.rotation.y = rig.trim
    U.uSL.value.set(x - ox, z - oz, 0, rig.lamp ? 1 : 0)
    U.uSLr.value = [18, 26, 36][game.run.gear.lamp]
    if (rig.lamp) for (const v of U.uGlow.value) v.w = 0
    for (const p of game.flotsam)
      if (p.d < 130) this.put(pickupModels[p.kind], p.x, p.z, this.height(p.x, p.z), 0.74, 1.25)
    for (const p of game.boats) {
      this.put(p.k, p.x, p.z, this.height(p.x, p.z), p.ry, 1.3)
      if (game.night) this.put('cork', p.x, p.z, 5, p.ry, 1.45)
    }
    for (const p of rig.stakes) if (Math.hypot(x - p.x, z - p.z) < 150) this.put('stake_net', p.x, p.z, 0, 0)
    const target = game.shoals[0]
    if (rig.guide > t && target) {
      const a = Math.atan2(target.x - x, target.z - z)
      this.put(
        'shushuk_dolphin',
        x + Math.sin(a) * 14,
        z + Math.cos(a) * 14,
        Math.sin(this.time * 2) * 0.45,
        a,
      )
    }
    const net = game.run.net
    if (net)
      for (let j = Math.floor(net.pulled * net.points.length); j < net.points.length; j++) {
        const p = net.points[j]
        this.put(j % 5 ? 'float' : 'cork', p.x, p.z, this.height(p.x, p.z) + 0.25, 0, 1.4)
      }
    for (const levels of this.batches.values())
      for (const mesh of levels) {
        mesh.visible = mesh.count > 0
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
      }
    const fx = Math.sin(ry),
      fz = Math.cos(ry),
      d = step(0, 40, e),
      h = this.height(x, z) * d
    this.boat.position.set(x - ox, h, z - oz)
    this.boat.rotation.set(
      0.9 * Math.atan2(d * (this.height(x - fx * 4, z - fz * 4) - this.height(x + fx * 4, z + fz * 4)), 8),
      ry,
      0.7 * Math.atan2(d * (this.height(x + fz * 2, z - fx * 2) - this.height(x - fz * 2, z + fx * 2)), 4),
      'YXZ',
    )
    if (this.steady) this.boat.rotation.set(0, ry, 0)
    this.wake.position.set(x - ox - fx * 15, h + 0.18, z - oz - fz * 15)
    this.wake.rotation.y = ry
    this.wake.visible = m.v > 2
    this.renderer.render(this.scene, cam)
  }
}
const pickupModels: Record<string, string> = {
  trawler: 'sea_trawler',
  jerrycan: 'pickup_fuel',
  fuelboat: 'fuel_barge',
  ghostnet: 'net_floats',
  broken: 'engine_nouka',
  teaboat: 'tea_boat',
  driftwood: 'drift_log',
  dolphins: 'shushuk_dolphin',
  turtle: 'olive_turtle',
}
