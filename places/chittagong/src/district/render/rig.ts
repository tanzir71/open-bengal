import * as T from 'three'
import { propMat, BOX } from './look.js'
import type { Kit } from './kit'
import type { Shift } from '../jobs/shift'
import { hookInfo } from '../sim/rig'
import { HOOK } from '../tuning'
import { QUAY_Y } from '../world/world.js'
const beam = (x: number, y: number, z: number, color: string) => {
  const geo = new T.BoxGeometry(x, y, z),
    c = new T.Color(color),
    v = geo.attributes.position.count,
    attr = new T.BufferAttribute(new Float32Array(v * 3), 3)
  for (let i = 0; i < v; i++) attr.setXYZ(i, c.r, c.g, c.b)
  geo.setAttribute('color', attr)
  return new T.Mesh(geo, propMat)
}
export class Rig {
  group = new T.Group()
  head = beam(2.4, 0.6, 12, '#cfb45a')
  wire = beam(0.14, 1, 0.14, '#474840')
  load = beam(2.42, 2.6, 12, BOX[0])
  aim = beam(2.5, 0.16, 12, '#e6e3d8')
  bedA = beam(2.44, 1.35, 12.4, '#474840')
  bedB = beam(2.44, 1.35, 12.4, '#474840')
  ghost = beam(2.5, 2.6, 12, '#86C5AE')
  pilot = new T.Group()
  tugs = new T.Group()
  constructor(
    readonly scene: T.Scene,
    readonly kit: Kit,
  ) {
    this.ghost.material = new T.MeshBasicMaterial({
      color: '#86C5AE',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
    this.group.add(this.bedA, this.bedB, this.head, this.wire, this.load, this.aim, this.ghost)
    this.head.castShadow = this.load.castShadow = true
    scene.add(this.group, this.pilot, this.tugs)
  }
  async boats() {
    const [tug, launch] = await Promise.all([this.kit.get('tug'), this.kit.get('pilot_launch')])
    this.pilot.add(launch.clone())
    this.tugs.add(tug.clone(), tug.clone())
    this.tugs.children[0].position.z = 42
    this.tugs.children[1].position.z = -42
  }
  update(g: Shift, sea: T.Group) {
    const s = g.s,
      d = g.r.sim,
      b = g.berth
    this.group.visible = s?.kind === 'hook'
    this.pilot.visible = this.tugs.visible = s?.kind === 'sail'
    if (!s || !b || !(this.group.visible || this.pilot.visible)) return
    const cx = (b.a[0] + b.b[0]) / 2,
      cz = (b.a[1] + b.b[1]) / 2,
      yaw = Math.atan2(...b.dir)
    if (this.pilot.visible) {
      if (!this.pilot.children.length && !this.pilot.userData.pending) {
        this.pilot.userData.pending = true
        void this.boats()
      }
      const travel = g.r.stageProgress / HOOK.departS,
        away = travel * 42,
        forward = travel * travel * 76
      const x = cx + b.out[0] * away + b.dir[0] * forward,
        z = cz + b.out[1] * away + b.dir[1] * forward
      this.tugs.rotation.y = this.pilot.rotation.y = yaw
      this.tugs.position.set(x + b.out[0] * 40, sea.position.y, z + b.out[1] * 40)
      this.pilot.position.set(
        x + b.out[0] * 49 + b.dir[0] * 55,
        sea.position.y,
        z + b.out[1] * 49 + b.dir[1] * 55,
      )
      const hull = sea.getObjectByName('ship-' + b.id)
      if (hull) hull.position.set(x - cx, 0, z - cz)
      return
    }
    const v = hookInfo(d)
    if (!v) return
    const { q, t } = v
    this.group.position.set(cx, QUAY_Y, cz)
    this.group.rotation.y = Math.atan2(-b.out[1], b.out[0])
    this.bedA.visible = !!d.lanes.A
    this.bedB.visible = !!d.lanes.B
    this.bedA.position.set(d.X.laneA, 0.675, 0)
    this.bedB.position.set(d.X.laneB, 0.675, 0)
    this.head.position.set(q.x, q.y, 0)
    this.load.position.set(q.x, q.y - 1.6, 0)
    this.load.visible = d.carry
    this.wire.position.set((q.x + d.x) / 2, (q.y + d.H) / 2, 0)
    this.wire.scale.y = d.L
    this.wire.rotation.z = d.th
    this.aim.position.set(t.x, t.y, 0)
    this.ghost.visible = d.signaller
    this.ghost.position.set(t.x, t.y - 1.3, 0)
  }
  dispose() {
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.ghost.material.dispose()
  }
}
