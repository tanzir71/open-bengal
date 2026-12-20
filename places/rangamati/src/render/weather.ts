import * as T from 'three'
import { model, scene } from './scene'
import type { Game } from '../game'
import { hash, land } from '../world'
import { project, nearestRoad } from '../world/roads'
import type { Hazard } from '../sim/environment'
export const weatherModels =
  'mud_slip elephant_calf hyacinth_mat net_floats bamboo_timber_raft drowned_stumps drift_log pickup_fuel passenger_launch speedboat'
const names: Record<string, string> = {
  mudslip: 'mud_slip',
  market: 'bazar_stalls',
  stumps: 'drowned_stumps',
  hyacinth: 'hyacinth_mat',
  nets: 'net_floats',
  raft: 'bamboo_timber_raft',
  drum: 'pickup_fuel',
  busStop: 'hill_bus',
  launchWash: 'passenger_launch',
  adrift: 'dingi',
  shoals: 'drift_log',
}
const drops = []
for (let i = 0; i < 600; i++) {
  const x = hash(i, 5) * 120 - 60,
    z = hash(i, 6) * 120 - 60,
    y = hash(i, 7) * 35
  drops.push(x, y, z, x + 0.5, y + 2.6, z - 0.9)
}
const geo = new T.BufferGeometry()
geo.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
const rain = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: '#dfe9ea', transparent: true, opacity: 0.48 }),
  ),
  group = new T.Group()
scene.add(group, rain)
const lane = nearestRoad()
let last: Hazard | undefined
export function weatherScene(g: Game) {
  if (!g.populated) return
  const h = g.conditions.hazard
  rain.visible = g.sky === 'squall' || g.sky === 'rain'
  rain.position.set(g.b.x, -((g.age * 18) % 12), g.b.z)
  if (last !== h) {
    group.clear()
    last = h
    if (h) {
      if (h.kind === 'elephants') {
        if (!h.heard)
          for (let i = 0; i < h.n; i++) {
            const o = model(i === 1 ? 'elephant_calf' : 'elephant')
            o.rotation.y = Math.PI / 2
            group.add(o)
          }
      } else group.add(model(names[h.kind]))
    }
  }
  if (!h) return
  group.position.set(h.x, g.by === 'road' ? project(h.x, h.z, lane).y : 0.15, h.z)
  group.rotation.y = h.a
  if (h.kind === 'elephants')
    for (let i = 0; i < group.children.length; i++) {
      const x = Math.max(-11, Math.min(11, (h.progress - 0.45) * 28 - (i % 2) * 4))
      group.children[i].position.set(x, 0, (i - h.n / 2) * 4)
    }
}
