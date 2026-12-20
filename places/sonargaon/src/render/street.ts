import * as T from 'three'
import { ground } from '../world/world.js'
import { propMat } from './look.js'
import { shape, put } from './models'
import type { Life } from '../sim/street'
import { dist } from '../world/map'
export class StreetArt extends T.Group {
  pools = new Map<string, T.InstancedMesh | null>()
  addOne(name: string, x: number, z: number, ry: number, scale = 1, dy = 0, tilt = 0) {
    const mesh = this.pools.get(name)
    if (mesh === undefined) {
      this.pools.set(name, null)
      shape(name).then((g) => {
        const m = new T.InstancedMesh(g, propMat, 50)
        m.frustumCulled = false
        m.castShadow = m.receiveShadow = true
        m.count = 0
        this.pools.set(name, m)
        this.add(m)
      })
    }
    if (mesh && mesh.count < 50) put(mesh, mesh.count++, x, ground(x, z) + dy, z, ry, scale, tilt)
  }
  draw(life: Life) {
    for (const m of this.pools.values()) if (m) m.count = 0
    const { p } = life
    for (const a of life.actors)
      if (dist(p, a) < 74)
        this.addOne(
          a.name,
          a.x,
          a.z,
          a.ry,
          a.large ? 1.15 : a.cart ? 1.3 : 1.55,
          a.cart ? 0 : Math.abs(Math.sin(a.age * 5)) * 0.12,
        )
    for (const m of life.menders)
      if (m.state !== 'away')
        this.addOne('mender', m.x, m.z, m.ry, 1.55, 0, Math.sin((life.farewell * Math.PI) / 2) * 0.85)
    const { x, z } = p.cart ? { x: p.x + 2.4 * Math.sin(p.ry), z: p.z + 2.4 * Math.cos(p.ry) } : p.park
    this.addOne(p.ride || 'hand_cart', x, z, p.ry, 1.3)
    const n = life.run.aboard.witnesses + life.run.aboard.people
    for (let i = 0; i < n; i++)
      this.addOne(
        ['merchant', 'weaver_woman', 'porter', 'farmer'][i],
        x + ((i % 2) - 0.5),
        z + (i < 2 ? -0.6 : 0.6),
        p.ry,
        1.1,
        1,
      )
    const s = life.run.job?.stages[life.run.stage]
    if (s?.p.gavel && dist(s, p) < 60) {
      for (let i = 0; i < 10; i++)
        this.addOne(
          ['merchant', 'weaver_woman', 'porter', 'farmer'][i % 4],
          s.x + Math.cos(i * 0.58) * 12,
          s.z + Math.sin(i * 0.58) * 12,
          -Math.PI / 2 - i * 0.58,
          1.55,
        )
    }
    if (!n && p.load) this.addOne('cargo_crate', x, z, p.ry, 1, 1.05)
    for (const d of life.drops) this.addOne('cargo_crate', d.x, d.z, 0)
    for (const m of this.pools.values()) if (m) m.instanceMatrix.needsUpdate = true
  }
}
