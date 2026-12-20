import * as T from 'three'
import { Batches } from './models'
import { U } from './look'
import { Boat } from '../sim/boat'
import { Combat, rowZ, seats, boarding } from '../sim/combat'
import { Run } from '../jobs/run'
import { COMBAT } from '../tuning'
import { stage } from '../jobs/stages'

function block(batch: Batches, name: string, color: string) {
  const g = new T.BoxGeometry(1, 1, 1),
    c = new T.Color(color)
  const data = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
  g.setAttribute('color', new T.BufferAttribute(data, 3))
  batch.add(name, g)
}
export function drawCombat(pool: Batches, b: Boat, combat: Combat, r: Run, t: number) {
  if (!pool.groups.has('dash')) {
    block(pool, 'dash', '#E2502F')
    block(pool, 'friendly', '#F1EDDD')
    block(pool, 'orange', '#EA8552')
    block(pool, 'smoke', '#4F6966')
  }
  const s = stage(r),
    camp = combat.camp
  const waiting = boarding(r)
  const troops = r.aboard.soldiers
  const total = Math.min(troops + r.aboard.people + (s?.p.who !== 'soldiers' ? waiting : 0), 12)
  const sn = Math.sin(b.yaw),
    cs = Math.cos(b.yaw)
  for (let i = 0; i < total; i++) {
    const soldier = i < troops
    pool.put(
      soldier ? 'soldier' : 'fisherman',
      b.x + cs * seats(i) + sn * rowZ(i),
      0.23,
      b.z + cs * rowZ(i) - sn * seats(i),
      b.yaw,
      soldier && i === 0 && combat.ducks > 0 ? 0.6 : 0.9,
    )
  }
  if (camp && Math.hypot(camp.x - b.x, camp.z - b.z) < 180) {
    pool.put('gang_hideout', camp.x, 0.1, camp.z - COMBAT.jettyOffsetM - 10)
    if (s?.kind !== 'escape')
      for (let i = waiting; i < (camp.p.n || 0); i++)
        pool.put('fisherman', camp.x + i * 1.1 - 2, 0.7, camp.z - COMBAT.jettyOffsetM + 6)
  }
  for (const e of combat.enemies) {
    if (e.kind === 'lookout') {
      if (!e.gone) pool.put('river_gang', e.x, 0.6, e.z, e.yaw, e.pin > 0 ? 0.6 : 1)
    } else {
      pool.put(e.kind === 'gang' ? 'gang_trawler' : 'patrol_boat', e.x, 0, e.z, e.yaw)
      if (e.gone)
        for (let i = 0; i < 4; i++)
          pool.put('smoke', e.x + Math.sin(i + t), 1 + ((i + t) % 4), e.z, 0.6 * i, 0.65)
      if (e.kind === 'patrol' && e.pin <= 0 && combat.seen > 4) U.uSL.value.set(b.x, b.z, 0, 1)
    }
    if (e.aim > 0)
      for (let i = 0; i < Math.hypot(e.x - b.x, e.z - b.z) + 10; i += 3)
        pool.put('dash', e.x + Math.sin(e.dir) * i, 0.25, e.z + Math.cos(e.dir) * i, e.dir, 0.28, 1.7)
  }
  for (const p of combat.bullets) {
    if (p.left > 0)
      pool.put(p.friendly ? 'friendly' : 'orange', p.x, 0.8, p.z, Math.atan2(p.dx, p.dz), 0.32, 2.1)
    if (p.splash > 0) pool.put('friendly', p.x, 0.15 + Math.sin(p.splash * 10), p.z, t, p.splash * 2)
  }
}
