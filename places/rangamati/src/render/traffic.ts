import * as T from 'three'
import { scene, model, person, combined } from './scene'
import { propMat } from './look'
import type { Traffic } from '../sim/traffic'
const shells = new Map<string, T.Mesh>()
const pool = new Map<string, T.Object3D>()
function goat() {
  const group = new T.Group()
  const coat = new T.MeshLambertMaterial({ color: '#c8c3b0' })
  const box = (x: number, y: number, z: number, w: number, h: number, l: number) => {
    const o = new T.Mesh(new T.BoxGeometry(w, h, l), coat)
    o.position.set(x, y, z)
    group.add(o)
  }
  box(0, 0.62, 0, 0.45, 0.54, 1)
  box(0, 0.97, 0.55, 0.31, 0.38, 0.42)
  for (const x of [-0.16, 0.16]) for (const z of [-0.34, 0.34]) box(x, 0.23, z, 0.09, 0.46, 0.09)
  return group
}
export function drawTraffic(traffic: Traffic) {
  for (const o of pool.values()) o.visible = false
  let i = 0
  for (const actor of traffic.list) {
    const id = actor.name + i++
    let o = pool.get(id)
    if (!o) {
      if (!['student', 'goat'].includes(actor.name) && !shells.has(actor.name)) {
        const shell = new T.Mesh(combined(model(actor.name)), propMat)
        shell.castShadow = true
        shells.set(actor.name, shell)
      }
      o =
        actor.name === 'goat'
          ? goat()
          : actor.name === 'student'
            ? person('student', false)
            : shells.get(actor.name)!.clone()
      pool.set(id, o)
      scene.add(o)
    }
    o.visible = true
    o.position.set(actor.x, actor.y, actor.z)
    o.rotation.y = actor.a
    const arm = o.getObjectByName('arm_r')
    if (arm) arm.rotation.x = -2.6
  }
}
