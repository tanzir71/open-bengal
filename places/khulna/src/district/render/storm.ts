import * as T from 'three'
import { hash } from '../world/world'
import type { Props } from './action'
import { tideAt } from '../sim/bandh'
export class Storm {
  rain: T.LineSegments
  water: T.Mesh
  constructor(public props: Props) {
    const scene = props.view.scene,
      xyz = []
    for (let i = 0; i < 320; i++) {
      const x = hash(i, 1) * 80 - 40,
        y = hash(i, 2) * 36,
        z = hash(i, 3) * 80 - 40
      xyz.push(x, y, z, x - 0.44, y - 2, z - 0.18)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    this.rain = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: '#dfe9ea', transparent: true, opacity: 0.46 }),
    )
    this.water = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshLambertMaterial({ color: '#8f9580', transparent: true, opacity: 0.85 }),
    )
    scene.add(this.rain, this.water)
  }
  draw() {
    const a = this.props,
      { g, w, elapsed } = a.view,
      b = g.work.breach
    this.water.visible = b.active
    this.rain.visible = !g.host.options?.reduced && (b.active || g.work.twists.includes('rain'))
    this.rain.position.set(
      g.p.x - 1.5 * (elapsed % 1),
      g.work.twists.includes('wind') ? -((elapsed * 24) % 12) : -((elapsed * 16) % 10),
      g.p.z,
    )
    if (g.run.job?.type !== 'bandh') return
    const D = b.data,
      [x, z] = D.breach,
      [u, v] = D.pit,
      [dx, dz] = D.river,
      ry = Math.atan2(dx, dz)
    a.put('borrow_pit', u, w.height(u, v), v, ry)
    if (!b.active) return
    const s = b.s,
      l = Math.hypot(x - u, z - v)
    this.water.visible = s.area > 0.02
    const reach = Math.min(26, 4 + s.inflow * 0.04)
    this.water.position.set(
      x - dx * reach * 0.34,
      Math.max(tideAt(s), w.height(x, z) + 0.12),
      z - dz * reach * 0.34,
    )
    this.water.rotation.y = ry
    this.water.scale.set(0.5 + s.area, 1, reach)
    for (let i = 0; i < s.crew; i++) {
      const t = (i + 0.5) / s.crew,
        px = u + t * (x - u),
        pz = v + t * (z - v)
      const o = a.put(
        i % 2 ? 'neighbour_man' : 'neighbour_woman',
        px,
        w.height(px, pz),
        pz,
        ry,
        1.2,
        'crew' + i,
      )
      if (o) {
        const arm = o.getObjectByName('arm_r')
        if (arm) arm.rotation.x = -1 + Math.sin(elapsed * 3 - i) * 0.5
      }
    }
    for (const d of s.chain) {
      const px = u + (d / l) * (x - u),
        pz = v + (d / l) * (z - v)
      a.repeat('mud_sack', px, w.height(px, pz) + 1.3, pz, ry)
    }
    for (let i = 0; i < Math.min(80, s.sacks); i++) {
      const h = ((i % 12) - 5.5) * 0.86
      a.repeat('mud_sack', x + dz * h, w.height(x, z) + 0.25 * Math.floor(i / 12), z - dx * h, ry)
    }
    for (let i = 0; i < s.ducks.left; i++) {
      const px = D.high[0] - i * 0.82,
        pz = D.high[1]
      a.repeat('duck', px, w.height(px, pz), pz, 1, 1.65)
    }
  }
}
