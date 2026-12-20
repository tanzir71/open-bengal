import { DRIVE } from '../tuning'
import * as T from 'three'
import * as W from '../world'
import { model, scene, load } from './scene'
import { hanging } from './bridge'
import { season } from '../jobs/calendar'
import { nearestRoad, project } from '../world/roads'
import type { Game } from '../game'

const scenery = new T.Group(),
  lane = nearestRoad()
scene.add(scenery)
export const townModels =
  'lake_cafe stilt_house bazar_stalls ghat_steps jar_stall godown_warehouse coconut_palm dam_block hanging_tower hanging_span vihara_spire tube_well fuel_pump fuel_barge waterfall waterfall_small road_bridge rain_tree jum_hut milestone'
export function placeSite(p: W.Place, lv: number, falls: number) {
  const [x, z] = p.land ?? p.stand ?? p.moor!
  const theta = p.moor ? Math.atan2(p.moor[0] - x, p.moor[1] - z) : W.hash(x, z) * 6
  const place = (name: string, X = x, Z = z, a = theta, y = Math.max(0.01, W.land(X, Z, lv))) => {
    const o = model(name)
    o.position.set(X, y, Z)
    o.rotation.y = a
    scenery.add(o)
    return o
  }
  if (p.stand) {
    const r = project(...p.stand, lane)
    const X = r.x + Math.cos(r.angle) * 5,
      Z = r.z - Math.sin(r.angle) * 5
    if (W.shore(X, Z, lv) < -1) place(p.sell.includes('o') ? 'fuel_pump' : 'milestone', X, Z, r.angle)
  }
  if (p.moor) {
    const [u, v] = p.moor

    // Pick a berth with space for the hull and the pontoon. Never span the carriageway.
    let dockAngle = theta,
      best = -1
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        dx = u + Math.sin(a) * 14,
        dz = v + Math.cos(a) * 14
      const score = Math.min(15, W.road(dx, dz), W.shore(dx, dz, lv)) - 0.08 * (dx + dz - u - v)
      if (score > best) {
        best = score
        dockAngle = a
      }
    }
    if (best > 6) {
      const o = place(
        p.sell.includes('d') ? 'fuel_barge' : 'terminal_pontoon',
        u + Math.sin(dockAngle) * 14,
        v + Math.cos(dockAngle) * 14,
        dockAngle,
        0.05,
      )
      o.scale.setScalar(0.65)
    }
    if (p.spot === 'fall') {
      let d = 10
      while (d < 24 && W.shore(u - Math.sin(theta) * d, v - Math.cos(theta) * d, lv) > 0) d++
      const X = u - Math.sin(theta) * d,
        Z = v - Math.cos(theta) * d
      const cliff = place(p.key === 'shuvolong_fall' ? 'waterfall' : 'waterfall_small', X, Z, theta, 0.05)
      cliff.traverse((m) => {
        if (/^(water|spray|sheet)$/.test(m.name) && m !== cliff) m.visible = falls > 0
      })
      cliff.scale.y = 0.65 + falls * 0.6
    }
  }
  if (p.sell.includes('j')) place('jar_stall', x + 5, z - 4)
  if (p.spot === 'quiet') {
    place('vihara_spire')
    place('rain_tree', x - 10, z - 5)
    return
  }
  if (p.spot === 'cafe' || p.spot === 'valley' || p.spot === 'resort' || p.spot === 'island') {
    place(p.spot === 'cafe' ? 'lake_cafe' : 'lake_cottage')
    place('lake_cottage', x - 12, z + 3)
    place('coconut_palm', x + 8, z + 4)
    place('stilt_house', x + 14, z - 6)
  } else if (p.kind === 'bazar' || p.kind === 'town') {
    place('bazar_stalls')
    place('godown_warehouse', x - 11, z)
    place('tube_well', x + 6, z + 4)
  } else if (p.kind === 'ghat') {
    place('ghat_steps')
    place('bazar_stalls', x - 7, z - 8)
  } else if (p.spot === 'park' || p.spot === 'forest' || p.spot === 'lookout' || p.spot === 'peak') {
    place('jum_hut')
    place('rain_tree', x - 7, z)
    place('coconut_palm', x + 6, z - 4)
  } else if (!p.spot || p.spot !== 'fall') {
    place('house_thatch')
    place('banana_clump', x + 6, z)
  }
  if (p.key === 'kaptai_jetty') for (let i = -3; i <= 3; i++) place('dam_block', x + i * 7, z + 14, 0)
}
export function buildSites(g: Game) {
  const level = g.level
  for (const o of scenery.children)
    if (o instanceof T.Mesh) {
      o.geometry.dispose()
      o.material.dispose()
    }
  scenery.clear()
  for (const p of W.places) placeSite(p, level, season(g.run.day).falls)
  for (const b of W.roads.bridges)
    for (let i = 1; i < b.pts.length; i += 2) {
      const a = b.pts[i - 1],
        e = b.pts[Math.min(i + 1, b.pts.length - 1)],
        o = model('road_bridge')
      o.position.set((a[0] + e[0]) / 2, 2 + W.lift(level), (a[1] + e[1]) / 2)
      o.rotation.y = Math.atan2(e[0] - a[0], e[1] - a[1])
      scenery.add(o)
    }
  hanging({
    scene: scenery,
    level,
    thing: (name: string, x: number, z: number, deg: number, _: number, y: number) => {
      const o = model(name)
      o.position.set(x, y, z)
      o.rotation.y = (deg * Math.PI) / 180
      scenery.add(o)
      return o
    },
  })
}
const ring = new T.Mesh(
  new T.RingGeometry(0.965, 1, 48).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({ color: '#f0b840', side: T.DoubleSide, transparent: true, opacity: 0.8 }),
)
scene.add(ring)
export function target(g: Game) {
  const s = g.stage
  ring.visible = !!s
  if (s) {
    const road = g.by === 'road',
      stand = road && s.kind === 'swap' ? g.atlas.site(s.site).stand : undefined
    const x = stand?.[0] ?? s.x,
      z = stand?.[1] ?? s.z
    ring.position.set(x, road ? project(x, z, lane).y + 0.15 : 0.2, z)
    ring.scale.setScalar(s.kind === 'find' ? DRIVE.findM : stand ? DRIVE.stopM : s.radiusM)
  }
}
