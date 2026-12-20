import * as T from 'three'
import type { Walker } from '../sim/walk'
import { ground } from '../world/world.js'
import { THREAD } from '../tuning'
export class Thread extends T.Group {
  strips = ['#704423', '#f6c24a', '#9ca1ac'].map((color) => {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 0.065, 1), new T.MeshBasicMaterial({ color }), 1800)
    mesh.frustumCulled = false
    this.add(mesh)
    return mesh
  })
  knots = new T.InstancedMesh(new T.OctahedronGeometry(0.42), this.strips[1].material, 520)
  transform = new T.Object3D()
  constructor() {
    super()
    this.add(this.knots)
    this.knots.frustumCulled = false
  }
  draw(p: Walker, scale: number) {
    const m = this.transform
    for (const strip of this.strips) strip.count = 0
    this.knots.count = 0
    const gap = p.pins[p.cut]?.m ?? Infinity
    for (let i = 0; i < p.pins.length; i++) {
      const a = p.pins[i],
        b = p.pins[i + 1] || p
      if ((a.m >= gap && a.m < gap + THREAD.gapM) || Math.abs(a.x - p.x) > 145 || Math.abs(a.z - p.z) > 145)
        continue
      const y1 = ground(a.x, a.z),
        y2 = ground(b.x, b.z)
      const x = b.x - a.x,
        z = b.z - a.z,
        len = Math.hypot(x, z)
      if (len < 0.01) continue
      m.position.set((a.x + b.x) / 2, (y1 + y2) / 2 + 0.1, (a.z + b.z) / 2)
      m.rotation.set(-Math.atan2(y2 - y1, len), Math.atan2(x, z), 0, 'YXZ')
      for (let j = 0; j < 2; j++) {
        const strip = this.strips[j === 1 && gap !== Infinity && a.m < gap ? 2 : j]
        m.scale.set((j ? 0.34 : 0.58) * scale, 1, len + 0.13)
        m.updateMatrix()
        strip.setMatrixAt(strip.count++, m.matrix)
        m.position.y += 0.06
      }
      if (a.m % 7 < len && (a.m > gap || gap === Infinity)) {
        m.position.set(a.x, y1 + 0.24, a.z)
        m.scale.set(scale, 0.6, scale)
        m.updateMatrix()
        this.knots.setMatrixAt(this.knots.count++, m.matrix)
      }
    }
    for (const mesh of [...this.strips, this.knots]) mesh.instanceMatrix.needsUpdate = true
  }
}
