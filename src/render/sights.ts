// From roles.at(), stage.saved() and the existing model batches. Cache parked positions until the player returns to the road.
import { ROLES } from '../life/roles'
import type { Run } from '../life/seam'
import type { Scene } from './scene'
import models from '../../public/models/index.json'
const byIcon: Record<string, string> = {
  siren: 'ambulance',
  ship: 'engine_nouka',
  anchor: 'shampan',
  road: 'cng',
  heli: 'chil',
  food: 'cart',
  hourglass: 'loom_hut',
  tea: 'tea_bush',
}
const available = new Set(models.map((m) => m.name))
export function sights(scene: Scene) {
  const items: { x: number; z: number; yaw: number; model: string; air: number; open: boolean }[] = []
  function refresh(read: (id: string) => Run) {
    items.length = 0
    for (const c of ROLES) {
      const r = read(c.id)
      if (!r) continue
      const [x, z] = c.at(r),
        p = r.pose ?? r.run?.pose ?? r.boat ?? r.f
      const key = typeof r.boat === 'string' ? r.boat : r.vehicle
      items.push({
        x,
        z,
        yaw: Number(p?.yaw ?? p?.angle ?? 0),
        model: available.has(key) ? key : byIcon[c.icon] || 'trail_sign',
        air: r.f && !r.f.landed ? Math.max(2, r.f.alt ?? 0) : 0,
        open: !!r.open,
      })
    }
  }
  function draw(x: number, z: number) {
    for (const o of items) {
      if (Math.abs(x - o.x) > 90 || Math.abs(z - o.z) > 90) continue
      const h = Math.max(0, scene.world.ground(o.x, o.z)) + o.air
      scene.batches.put(o.model, o.x, h, o.z, o.yaw, 1.12)
      if (o.open) scene.batches.put('stall_keeper', o.x + 1, h, o.z, o.yaw)
    }
  }
  return { refresh, draw }
}
