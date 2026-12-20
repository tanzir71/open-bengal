import * as T from 'three'
import { ring } from './air'
import { scatterTile } from '../world/props'
import { distance, clamp, type World } from '../world/world'
import { postOf } from '../dispatch/front'
import { type Scene } from './scene'
import { type Run } from '../sim/run'
import { GUN } from '../tuning'

export function registerHomes(w: World) {
  w.homes = []
  for (const s of w.front.sites)
    if (s.kind === 'post') {
      for (let x = (s.x - 435) & ~63; x <= s.x + 435; x += 64)
        for (let z = (s.z - 435) & ~63; z <= s.z + 435; z += 64)
          for (const p of scatterTile(w, x, z)) if (/house|town_block/.test(p.name)) w.homes.push(p)
    }
}
const pool = (s: T.Scene, g: T.BufferGeometry, color: string, n: number) => {
  const a = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color }), n)
  a.frustumCulled = false
  s.add(a)
  return a
}
export class Effects {
  wire: T.InstancedMesh
  balls: T.InstancedMesh
  aim: T.InstancedMesh
  smoke: T.InstancedMesh
  tracer: T.InstancedMesh
  sight = ring(6, 12, '#F0B32E')
  from = new T.Vector3()
  to = new T.Vector3()
  obj = new T.Object3D()
  constructor(scene: T.Scene) {
    this.wire = pool(scene, new T.BoxGeometry(0.16, 0.16, 1), '#2b3a3c', 4096)
    this.balls = pool(scene, new T.IcosahedronGeometry(0.72, 1), '#E2502F', 512)
    this.aim = pool(scene, new T.BoxGeometry(0.56, 0.25, 1), '#E2502F', 200)
    this.smoke = pool(scene, new T.IcosahedronGeometry(0.86, 0), '#58b0d0', 96)
    this.tracer = pool(scene, new T.BoxGeometry(0.3, 0.3, 1), '#ffd9a0', 20)
    scene.add(this.sight)
  }
  line(m: T.InstancedMesh, x: number, y: number, z: number, u: number, v: number, w: number) {
    const o = this.obj
    this.from.set(x, y, z)
    this.to.set(u, v, w)
    o.position.lerpVectors(this.from, this.to, 0.5)
    o.lookAt(this.to)
    o.scale.set(1, 1, this.from.distanceTo(this.to))
    o.updateMatrix()
    if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, o.matrix)
  }
  point(m: T.InstancedMesh, x: number, y: number, z: number, size = 1) {
    const o = this.obj
    o.position.set(x, y, z)
    o.scale.setScalar(size)
    o.updateMatrix()
    if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, o.matrix)
  }
  draw(v: Scene, r: Run) {
    const { f, haz: h, D, T: t } = r,
      w = v.world,
      b = v.batches
    const pools = [this.wire, this.balls, this.aim, this.smoke, this.tracer]
    for (const p of pools) p.count = 0
    this.sight.visible = false
    for (const o of h.obstacles) {
      if (distance(o, f) > 315) continue
      const y = Math.max(0, w.ground(o.x, o.z))
      if (o.kind !== 'Power line') {
        if (o.kind === 'Brick kiln' && w.season === 'monsoon') continue
        b.put(o.kind === 'Phone mast' ? 'phone_mast' : 'brick_kiln', o.x, y, o.z)
        this.point(this.balls, o.x, y + o.top, o.z)
        continue
      }
      const dx = o.b.x - o.x,
        dz = o.b.z - o.z,
        angle = Math.atan2(dx, dz),
        dy = Math.max(0, w.ground(o.b.x, o.b.z)) - y
      b.put('power_tower', o.x, y, o.z, angle)
      for (const side of [-4, 4])
        for (let level = 0; level < 3; level++) {
          const x = o.x + side * Math.cos(angle),
            z = o.z - side * Math.sin(angle),
            base = y + 23 - level * 4
          let prev = base
          for (let i = 1; i <= 6; i++) {
            const a = i / 6,
              next = base + dy * a - 10 * a * (1 - a)
            this.line(
              this.wire,
              x + dx * (a - 1 / 6),
              prev,
              z + dz * (a - 1 / 6),
              x + dx * a,
              next,
              z + dz * a,
            )
            if (!level && (i === 2 || i === 4)) this.point(this.balls, x + dx * a, next, z + dz * a)
            prev = next
          }
        }
    }
    const attack = (x: number, y: number, z: number, X: number, Y: number, Z: number) => {
      if (t.guns === 'smoke')
        for (let i = 0; i < 12; i++) {
          const u = i / 12
          this.point(this.smoke, x + (X - x) * u, y + (Y - y) * u, z + (Z - z) * u)
        }
      else this.line(this.tracer, x, y, z, X, Y, Z)
    }
    for (const n of h.nests) {
      if (distance(n, f) > 260) continue
      const p = postOf(D, n.post),
        y = w.ground(n.x, n.z)
      b.put('gang_nest', n.x, y, n.z)
      const fall = clamp((n.retreat || 3 - n.age) / 3)
      for (let i = 0; i < 4; i++) {
        const x = n.x + i * 2 - 3,
          z = n.z + 2 + fall * 16
        b.put(
          'smuggler',
          x,
          w.ground(x, z) - ((p.contact?.pinnedS ?? 0) > 0 ? 0.9 : 0),
          z,
          Math.atan2(f.x - x, f.z - z),
          1.35,
        )
      }
      if (h.lock === n.post && h.lockX === n.x && h.lockZ === n.z) {
        this.sight.visible = true
        this.sight.position.set(n.x, y + 0.8, n.z)
        this.sight.material.color.set(h.aim > 0 ? '#F0B32E' : '#F1EDDD')
        if (h.door && D.t % GUN.everyS < GUN.everyS * 0.5) attack(f.x, f.y + 2, f.z, n.x, y + 5, n.z)
      }
    }
    for (const q of h.shots)
      if (q.active) {
        const a = q.a,
          c = q.b,
          L = distance(a, c)
        if (q.left <= 0) attack(a.x, w.ground(a.x, a.z) + 1.6, a.z, c.x, w.ground(c.x, c.z) + 14, c.z)
        else
          for (let i = 0; i < L; i += 4) {
            const x = a.x + ((c.x - a.x) * i) / L,
              z = a.z + ((c.z - a.z) * i) / L,
              Y = w.ground(x, z) + 0.7
            this.line(this.aim, x, Y, z, x + ((c.x - a.x) * 2.3) / L, Y, z + ((c.z - a.z) * 2.3) / L)
          }
      }
    for (const p of pools) {
      p.visible = p.count > 0
      p.instanceMatrix.needsUpdate = true
    }
  }
}
