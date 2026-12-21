import * as T from 'three'
import type { View } from './view'
import { propMat } from './look.js'
import { Storm } from './storm'
export class Props {
  pool = new Map<string, T.Group>()
  loading = new Set<string>()
  inst = new Map<string, T.InstancedMesh[]>()
  matrix = new T.Matrix4()
  d = new T.Object3D()
  storm: Storm
  constructor(public view: View) {
    this.storm = new Storm(this)
  }
  begin() {
    for (const o of this.pool.values()) o.visible = false
    for (const all of this.inst.values()) for (const m of all) m.count = 0
  }
  put(k: string, x: number, y: number, z: number, ry = 0, s = 1, id = k) {
    let o = this.pool.get(id)
    if (!o) {
      if (!this.loading.has(id)) {
        this.loading.add(id)
        this.view
          .load(k)
          .then((base: T.Group) => {
            const copy = base.clone()
            copy.traverse((m) => {
              if (['lower_sit', 'jar', 'hat_mathal', 'hat_gamcha'].includes(m.name)) m.visible = false
            })
            this.pool.set(id, copy)
            this.view.scene.add(copy)
          })
          .catch(() => this.loading.delete(id))
      }
      return
    }
    o.visible = true
    o.position.set(x, y, z)
    o.rotation.set(0, ry, 0)
    o.scale.setScalar(s)
    return o
  }
  repeat(k: string, x: number, y: number, z: number, ry = 0, s = 1) {
    const all = this.inst.get(k)
    if (!all) {
      if (!this.loading.has('batch' + k)) {
        this.loading.add('batch' + k)
        this.view
          .load(k)
          .then((base: T.Group) => {
            const list: T.InstancedMesh[] = []
            base.traverse((m) => {
              if (m instanceof T.Mesh) {
                const im = new T.InstancedMesh(m.geometry, propMat, 160)
                im.userData.basis = m.matrixWorld
                im.count = 0
                im.frustumCulled = false
                im.receiveShadow = im.castShadow = true
                list.push(im)
                this.view.scene.add(im)
              }
            })
            this.inst.set(k, list)
          })
          .catch(() => this.loading.delete('batch' + k))
      }
      return
    }
    const d = this.d
    d.position.set(x, y, z)
    d.scale.setScalar(s)
    d.rotation.y = ry
    d.updateMatrix()
    for (const im of all) {
      if (im.count >= 160) continue
      im.setMatrixAt(im.count++, this.matrix.copy(d.matrix).multiply(im.userData.basis))
      im.instanceMatrix.needsUpdate = true
    }
  }
  draw() {
    this.begin()
    this.storm.draw()
    this.view.g.work.round.draw(this)
    const { g, actor: a, w, joints: j } = this.view,
      t = g.travel,
      r = g.run,
      u = g.work,
      stage = u.stage,
      p = g.p
    const { x, z, y } = a.position
    const seat = (t.riding && !t.bus) || g.river.boat
    j.lower_sit.visible = !!seat
    j.lower_stand.visible = j.leg_l.visible = j.leg_r.visible = !seat
    g.river.draw(this)
    if (t.parked >= 0 && p.distance(t.stop) < 80)
      this.put(
        t.motor ? 'nosimon' : 'van',
        t.stop[0],
        Math.max(0.6, w.height(t.stop[0], t.stop[1])),
        t.stop[1],
        0,
        1.25,
      )
    if (seat && !g.river.boat) {
      this.put(t.motor ? 'nosimon' : 'van', x, Math.max(y, 0.6), z, p.heading, 1.25)
      a.position.y += 0.36
      a.position.x += Math.sin(p.heading) * 0.65
      a.position.z += Math.cos(p.heading) * 0.65
      j.arm_l.rotation.x = j.arm_r.rotation.x = -0.65
      if (t.traffic) {
        const [tx, tz, angle] = t.other
        this.put('easybike', tx, Math.max(w.height(tx, tz) + 0.3, 0.6), tz, angle + Math.PI, 1.2)
      }
    }
    if (u.busy || g.skills.climb) {
      const q = g.skills.climb ? g.skills.palm!.at : u.point,
        c = g.skills.climb || r.sim
      a.position.set(q[0] + 0.46, w.height(q[0], q[1]) + c.y, q[1] + 0.46)
      a.rotation.y = -2.35
      j.arm_l.rotation.x = c.hand === 'l' ? -2.7 : -2.2
      j.arm_r.rotation.x = c.hand === 'l' ? -2.2 : -2.7
    }
    if (stage?.kind === 'herd' && r.sim)
      for (const d of r.sim.ducks)
        if (!d.lost)
          this.repeat('duck', d.x, Math.max(0, w.height(d.x, d.z)), d.z, Math.atan2(x - d.x, z - d.z), 1.7)
    const pond = g.ghat ? g.home.pond : u.site.pond
    if (u.netTime > 0 && pond) {
      const q = pond.at,
        dx = q[0] - x,
        dz = q[1] - z,
        l = Math.hypot(dx, dz) || 1
      this.put('cast_net', x + (dx / l) * 6, 0.14, z + (dz / l) * 6, 0, Math.max(0.2, u.netSize * 0.3))
    }
    if (g.evening.flock)
      for (let i = 0; i < g.farm.ducks.n; i++) {
        const dx = x - Math.sin(p.heading) * (1 + i * 0.6) + Math.sin(i * 4),
          dz = z - Math.cos(p.heading) * (1 + i * 0.6)
        this.repeat('duck', dx, Math.max(0, w.height(dx, dz)), dz, p.heading, 1.5)
      }
  }
}
