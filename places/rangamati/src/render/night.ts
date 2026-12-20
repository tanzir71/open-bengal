import * as T from 'three'
import { model, scene } from './scene'
import type { Game } from '../game'
import { tight } from '../jobs/fishing'
const group = new T.Group(),
  lamp = new T.PointLight('#ffd28a', 0, 13, 1)
const shoal = new T.InstancedMesh(
  new T.ConeGeometry(0.13, 0.62, 4).rotateX(Math.PI / 2),
  new T.MeshBasicMaterial({ color: '#d4d8d0' }),
  80,
)
const dummy = new T.Object3D()
const ring = new T.Mesh(
  new T.RingGeometry(5.9, 6, 60).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({ color: '#f4f7f2' }),
)
scene.add(group, lamp, shoal, ring)
let fire: T.Group, herd: T.Group
export function nightScene(g: Game) {
  if (!g.populated) {
    shoal.visible = ring.visible = false
    return
  }
  const { camp: c, cast } = g.run,
    b = g.b
  group.visible = !!c
  shoal.visible = ring.visible = !!cast
  lamp.intensity = 0
  if (c) {
    if (!group.children.length) {
      herd = model('elephant')
      herd.position.set(10, 0, -8)
      herd.rotation.y = -1
      group.add(herd)
      fire = model('campfire')
      const tent = model('tent')
      tent.position.set(-3, 0, -2)
      group.add(fire, tent)
    }
    group.position.set(c.x, c.y, c.z)
    herd.visible = c.near && c.fire < 3 && !g.settings.forest
    fire.visible = c.fire > 0
    lamp.position.set(c.x, c.y + 1, c.z)
    lamp.intensity = fire.visible ? 12 + Math.sin(g.age * 10) : 0
  }
  if (cast) {
    const x = b.x + Math.cos(b.a) * 6,
      z = b.z - Math.sin(b.a) * 6
    lamp.position.set(x, 1, z)
    lamp.intensity = b.light ? 14 : 0
    ring.position.set(x, 0.18, z)
    shoal.count = Math.round(cast.crowd * 80)
    const r = 5 - 3.6 * tight(cast)
    for (let i = 0; i < shoal.count; i++) {
      const a = i * 2.4 + g.age * 0.9,
        q = r * (1 + (i % 5) * 0.06)
      dummy.position.set(x + Math.sin(a) * q, 0.17, z + Math.cos(a) * q)
      dummy.rotation.y = a + Math.PI / 2
      dummy.updateMatrix()
      shoal.setMatrixAt(i, dummy.matrix)
    }
    shoal.instanceMatrix.needsUpdate = true
    shoal.frustumCulled = false
  }
}
