// Cutaway and stove assembly from the lookdev room. All positions come from named sockets.
import * as T from 'three'
import { Run } from '../jobs/types'
import { Night } from '../sim/night'
import { NIGHT } from '../tuning'
import { C, MOOD, U, grade, setLamps } from './look.js'
import { Models } from './models'
import { pose } from './pose.js'
const socket = (o: T.Object3D, name: string) => o.getObjectByName(name)!.getWorldPosition(new T.Vector3())
export class Room {
  scene = new T.Scene()
  kit: Models
  objects = new Map<string, T.Group>()
  pans: T.Group[] = []
  fires: T.Group[] = []
  milk: T.MeshLambertMaterial[] = []
  cook: T.Vector3[] = []
  steam: T.Sprite[] = []
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 300)
  built?: Promise<void>
  lamp = new T.DirectionalLight(0xfff1de, 1.4)
  constructor(kit: Models) {
    this.kit = new Models(this.scene)
    this.kit.info = kit.info
    this.kit.geometry = kit.geometry
    this.kit.pending = kit.pending
    this.kit.roots = kit.roots
  }
  async build() {
    const kit = this.kit,
      sc = this.scene
    await Promise.all(
      [
        'karkhana',
        'chula',
        'karai',
        'pot_rack',
        'pot_rack_empty',
        'sora_stack',
        'firewood',
        'milk_can',
        'sugar_sack',
        'bulb',
        'chhati',
        'dome_wrapped',
        'beej_bowl',
        'hand_fan',
        'dabu',
        'sora_lal',
        'sora_shada',
        'sora_tok',
        'helper',
      ].map((x) => kit.load(x)),
    )
    const put = (name: string, x = 0, z = 0, ry = 0, y = 0) => {
      const g = kit.roots.get(name)!.clone(true)
      g.position.set(x, y, z)
      g.rotation.y = ry
      sc.add(g)
      return g
    }
    const house = put('karkhana'),
      at = (name: string) => socket(house, name)
    const yard = new T.Mesh(
      new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      grade(new T.MeshLambertMaterial({ color: '#6f6556' })),
    )
    yard.receiveShadow = true
    sc.add(yard)
    for (let i = 0; i < 2; i++) {
      const p = at('chula_' + i),
        fire = put('chula', p.x, p.z),
        pos = socket(fire, 'pan_0'),
        pan = put('karai', pos.x, pos.z, i * 0.6, pos.y)
      const mat = grade(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
      pan.getObjectByName('milk')!.traverse((o) => {
        if (o instanceof T.Mesh) o.material = mat
      })
      this.pans.push(pan)
      this.fires.push(fire)
      this.milk.push(mat)
      this.cook.push(at('cook_' + i))
    }
    for (let i = 0; i < 4; i++) {
      const p = at('rack_' + i)
      put(i < 2 ? 'pot_rack' : i === 2 ? 'pot_rack_empty' : 'sora_stack', p.x, p.z, i < 2 ? Math.PI / 2 : 0)
    }
    for (const [name, key] of [
      ['sora_stack', 'stack'],
      ['firewood', 'wood'],
      ['sugar_sack', 'sugar'],
      ['beej_bowl', 'beej'],
    ]) {
      const p = at(key)
      put(name, p.x, p.z, name === 'firewood' ? Math.PI / 2 : 0)
    }
    const cans = at('cans')
    for (let i = 0; i < 3; i++) put('milk_can', cans.x + i * 0.38, cans.z)
    put('bulb', 0, 0.2)
    put('hand_fan', -0.3, 1)
    put('dabu', -1.4, 2.2)
    const L = this.lamp
    L.position.set(6, 12, 4)
    L.castShadow = true
    L.shadow.mapSize.set(1024, 1024)
    L.shadow.bias = -0.0006
    sc.add(L, new T.HemisphereLight(C(MOOD.night.sky), C(MOOD.night.ground), 1.55))
    const alpha = new Uint8Array(32 * 32 * 4)
    for (let i = 0; i < 1024; i++) {
      alpha.fill(255, i * 4, i * 4 + 3)
      alpha[i * 4 + 3] = Math.max(0, 1 - Math.hypot((i % 32) - 16, (i >> 5) - 16) / 16) * 90
    }
    const map = new T.DataTexture(alpha, 32, 32)
    map.needsUpdate = true
    const mat = new T.SpriteMaterial({ map, transparent: true, depthWrite: false })
    for (let i = 0; i < 16; i++) {
      const o = new T.Sprite(mat)
      sc.add(o)
      this.steam.push(o)
    }
  }
  async init(r: Run) {
    await (this.built ??= this.build())
    const name = r.who === 'm' ? 'doiwala' : 'doiwali'
    if (!this.objects.has(name)) {
      const maker = (await this.kit.load(name)).clone(true)
      this.objects.set(name, maker)
      this.scene.add(maker)
    }
  }
  draw(renderer: T.WebGLRenderer, r: Run, n: Night, page: string) {
    const dawn = page === 'dawn' || page === 'load',
      h = NIGHT.viewM / 2,
      c = this.camera
    c.top = h
    c.bottom = -h
    c.right = (h * innerWidth) / innerHeight
    c.left = -c.right
    c.position.set(49.4, 50, 50.6)
    c.lookAt(-0.6, 0, 0.6)
    c.updateProjectionMatrix()
    U.uFogA.value = 0
    U.uNight.value = dawn ? 0 : 1
    U.uTint.value.fromArray((dawn ? MOOD.dawn : MOOD.night).tint)
    setLamps([
      [0, 0.2, 7, dawn ? 0.35 : 1],
      ...this.fires.map((q) => [q.position.x, q.position.z, 3.5, page === 'night' ? 1 : 0]),
    ])
    this.lamp.intensity = dawn ? 2.5 : 1.4
    const kit = this.kit
    kit.begin()
    for (const [name, o] of this.objects) {
      o.visible = name === (r.who === 'm' ? 'doiwala' : 'doiwali')
      o.position.copy(this.cook[n.sel])
      o.rotation.y = Math.PI
      const p = n.pans[n.sel]?.phase
      pose(o, dawn ? 'lift' : p === 'cool' ? 'fan' : p === 'pour' ? 'pour' : 'stir', n.clock * 0.45)
    }
    for (let i = 0; i < 2; i++) {
      const pan = this.pans[i],
        fire = this.fires[i],
        p = n.pans[i],
        milk = pan.getObjectByName('milk')!
      pan.visible = fire.visible = i === 0 || r.own.includes('chula')
      const flame = fire.getObjectByName('fire_0')
      if (flame) {
        flame.visible = !!p && ['heat', 'reduce', 'shade'].includes(p.phase)
        flame.scale.y = 0.6 + (p?.heat || 0) * 0.4
      }
      milk.visible = !!p && p.phase !== 'done'
      if (p) {
        milk.position.y = 0.1 + 0.17 * p.left * (1 - p.poured / (p.pots || 1))
        this.milk[i].color.setHex(0xfff7ea).lerp(this.brown, Math.min(1, p.colour))
      }
      for (let j = 0; j < 8; j++) {
        const o = this.steam[i * 8 + j],
          f = (n.clock * 0.42 + j / 8) % 1
        o.visible = !!p && p.temp > 72 && p.phase !== 'done'
        o.position.set(
          pan.position.x + Math.cos(j) * 0.28,
          pan.position.y + 0.32 + f,
          pan.position.z + Math.sin(j) * 0.28,
        )
        o.scale.setScalar(0.15 + 0.45 * Math.sin(Math.PI * f))
      }
    }
    if (r.helper || r.next?.lend) kit.add('helper', this.cook[1 - n.sel].x, this.cook[1 - n.sel].z, Math.PI)
    if (r.own.includes('potter')) kit.add('sora_stack', 1.4, 1.6)
    if (r.own.includes('lactometer')) kit.add('lactometer', -0.7, 1)
    if (r.own.includes('sacks')) kit.add('jute_sack', 1.4, -1.5)
    if (page === 'cover' || page === 'dawn' || page === 'lift')
      for (let i = 0; i < 4; i++)
        kit.add(
          n.wrap > 1 ? 'dome_wrapped' : 'chhati',
          -1 + (i % 2) * 1.5,
          -0.55 - (i >> 1),
          0,
          1,
          1,
          dawn ? 0.48 : 0,
        )
    if (dawn || n.pans.some((p) => p.phase === 'pour'))
      for (let i = 0; i < 18; i++)
        kit.add('sora_' + n.kinds[0], -0.6 + (i % 6) * 0.25, -0.9 + Math.floor(i / 6) * 0.25)
    kit.finish()
    renderer.render(this.scene, c)
  }
  brown = C('#bf7643')
}
