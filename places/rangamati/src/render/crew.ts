import { DRIVE } from '../tuning'
import { shore } from '../world'
import {
  Group,
  Mesh,
  Line,
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  PointLight,
} from 'three'
import { propMat } from './look'
import type { Game } from '../game'
import { person, rides, scene, model, combined } from './scene'
import { nearestRoad, project } from '../world/roads'
import { hash } from '../jobs/rng'
const company = new Group(),
  waiting = new Group(),
  lane = nearestRoad()
scene.add(waiting)
const seated = new Map<string, Mesh>()
function passenger(name: string) {
  if (!seated.has(name)) {
    const mesh = new Mesh(combined(person(name, true)), propMat)
    mesh.castShadow = true
    seated.set(name, mesh)
  }
  return seated.get(name)!.clone()
}
const adrift = new Group(),
  rope = new Line(new BufferGeometry(), new LineBasicMaterial({ color: 0xb6a179 })),
  torch = new PointLight(0xffda89, 0, 9)
rope.geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(6), 3))
rope.frustumCulled = false
adrift.visible = rope.visible = false
scene.add(adrift, rope)
function tow(g: Game) {
  const b = g.b,
    s = g.stage
  const towing = s?.kind === 'deliver'
  adrift.visible = g.run.job?.type === 'tow'
  rope.visible = adrift.visible && towing
  if (!adrift.visible || !s) return
  if (!adrift.children.length) {
    const o = person('net_man', false)
    o.position.y = 0.35
    torch.position.set(0.25, 1.9, 0)
    adrift.add(model('dingi'), o, torch)
  }
  const arm = adrift.children[1].getObjectByName('arm_r')
  if (arm) {
    arm.rotation.x = towing ? 0 : -2.7
    arm.rotation.z = towing ? 0 : 0.4 * Math.sin(g.age * 5)
  }
  torch.intensity = !towing && g.mood === 'night' ? 8 : 0
  if (!towing) {
    adrift.position.set(s.x, 0.05, s.z)
    adrift.rotation.y = 0
    return
  }
  const x = Math.sin(b.a),
    z = Math.cos(b.a)
  let distance = DRIVE.towM
  while (distance > 5 && shore(b.x - x * distance, b.z - z * distance, g.level) < 1) distance--
  adrift.position.set(b.x - x * distance, 0.05, b.z - z * distance)
  adrift.rotation.y = b.a
  const pos = rope.geometry.attributes.position
  pos.setXYZ(0, b.x - x * 4, 0.65, b.z - z * 4)
  pos.setXYZ(1, adrift.position.x, 0.52, adrift.position.z)
  pos.needsUpdate = true
}
let last = '',
  exit = 0
export function rider(g: Game, i = 0) {
  const j = g.run.job
  if (j?.type === 'tour' || j?.type === 'overnight') return i % 2 ? 'tourist' : 'tourist_2'
  if (j?.type === 'haul') return 'net_man'
  return ['student', 'hill_woman', 'hill_man'][(hash(j?.id ?? '') + i) % 3]
}
export function crew(g: Game, refresh = false) {
  const { run: r, b, stage: s } = g
  if (!g.populated) return
  tow(g)
  const key = (r.job?.id ?? '-') + ':' + r.stage + ':' + b.ride
  if (refresh || key !== last) {
    last = key
    waiting.clear()
    if (!refresh && !r.job && company.children.length) {
      exit = g.age + 2
      for (let i = 0; i < r.stats.people && i < company.children.length; i++) {
        const o = person(rider(g, i), false)
        o.position.set(b.x - 3, b.ride === 'cng' ? project(b.x, b.z, lane).y : 0.4, b.z + i)
        waiting.add(o)
      }
    }
    company.clear()
    const v = rides[b.ride]!
    v.add(company)
    for (let i = 0; i < r.aboard.people + Number(r.aboard.guide); i++) {
      const o = passenger(rider(g, i)),
        seat = v.getObjectByName('pass_' + i)
      if (seat) {
        o.position.copy(seat.position)
        o.position.y -= b.ride === 'cng' ? 0.62 : 0.74
      } else
        o.position.set(i % 2 ? 0.44 : -0.44, -0.1, b.ride === 'cng' ? -0.65 : 2.7 - Math.floor(i / 2) * 1.5)
      if (b.ride === 'cng') o.scale.setScalar(0.82)
      else o.rotation.y = i % 2 ? 1 : -1
      company.add(o)
    }
    if (r.job && r.stage && r.job.stages[0].kind === 'load') {
      const box = model('cargo_crate')
      box.position.y = 0.45
      company.add(box)
    }
    if (s?.kind === 'board') {
      const o = person(rider(g, r.aboard.people), false)
      o.position.set(s.x - 4, s.by === 'road' ? project(s.x, s.z, lane).y : 0.6, s.z)
      waiting.add(o)
    }
  }
  if (!r.job && exit < g.age) waiting.clear()
  const arm = waiting.children[0]?.getObjectByName('arm_r')
  if (arm) {
    arm.rotation.x = -2.7
    arm.rotation.z = 0.35 * Math.sin(g.age * 6)
  }
  if (s?.kind === 'board' && waiting.children[0])
    waiting.children[0].position.x = s.x - 4 + (4 * (r.waitS ?? 0)) / g.stageTime
}
