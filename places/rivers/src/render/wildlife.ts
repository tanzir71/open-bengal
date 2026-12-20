import { Batches } from './models'
import { World, hash } from '../world/world'
import { Boat } from '../sim/boat'
import { Run } from '../jobs/run'
import { stage } from '../jobs/stages'
import { FLEET } from '../tuning'
import { beat } from '../sim/race'
export function wildlife(pool: Batches, b: Boat, w: World, t: number, r: Run) {
  const s = stage(r)
  if (s?.kind === 'gates' && s.p.ready) {
    for (const sign of [-1, 1]) {
      pool.put(
        'buoy_green',
        s.x + sign * 8 * Math.cos(Number(s.p.course)),
        0,
        s.z - sign * 8 * Math.sin(Number(s.p.course)),
        0,
        1.8,
      )
    }
    const rivalCount = Number(r.job?.p.rivals ?? 2)
    const course = s.p.course as number
    const remaining = Math.hypot(s.x - b.x, s.z - b.z)
    const progress = (r.stageProgress + 1) * FLEET.gateGapM - remaining
    for (let lane = 0; lane < rivalCount; lane++) {
      const side = (lane % 2 ? 1 : -1) * FLEET.raceLaneM * (1 + Math.floor(lane / 2))
      const lead = r.jobClockS * (FLEET.racePaceMps + 0.12 * lane) - progress
      if (Math.abs(lead) > 96) continue
      const x = s.x + side * Math.cos(course) + (lead - remaining) * Math.sin(course)
      const z = s.z - side * Math.sin(course) + (lead - remaining) * Math.cos(course)
      if (w.shore(x, z) > 3 && Math.hypot(x - b.x, z - b.z) > 6) pool.put('baich_boat', x, 0, z, course)
    }
    for (let i = -7; i <= 7; i++) {
      pool.put(
        'fisherman',
        b.x + i * Math.sin(b.yaw),
        0.2,
        b.z + i * Math.cos(b.yaw),
        b.yaw,
        0.73,
        0.73,
        0.28 * beat(r),
      )
    }
  }
  for (let i = (b.x >> 6) - 2; i <= (b.x >> 6) + 2; i++)
    for (let j = (b.z >> 6) - 2; j <= (b.z >> 6) + 2; j++) {
      const roll = hash(i, j, 23)
      if (roll > 0.34) continue
      const x = i * 64 + 32 + Math.sin(t * 0.23 + i) * 9,
        z = j * 64 + 32 + Math.sin(t * 0.12 + j) * 7
      if (w.shore(x, z) > 6) {
        const forest = w.reg('waterType', x, z) === 5
        const key =
          forest && roll < 0.04 ? 'swimming_tiger' : forest && roll < 0.17 ? 'crocodile' : 'shushuk_dolphin'
        pool.put(
          key,
          x,
          key === 'shushuk_dolphin' ? Math.sin(t * 1.4 + j) * 0.65 - 0.34 : 0,
          z,
          Math.sin(t * 0.21) + i,
        )
      } else if (w.cell(x, z, 2) === 4 && w.shore(x, z) < -2) pool.put('spotted_deer', x, 1.4, z, i)
    }
}
