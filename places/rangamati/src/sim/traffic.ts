import { DRIVE, WEATHER } from '../tuning'
import { meet } from '../jobs/encounters'
import { shore, hash } from '../world'
import { nearestRoad, project, paths } from '../world/roads'
import type { Game } from '../game'
import { dt } from './motion'
export type Actor = {
  name: string
  x: number
  z: number
  y: number
  a: number
  road: boolean
  speed: number
  born: number
}
const lane = nearestRoad()
export class Traffic {
  list: Actor[] = []
  tile = ''
  reset() {
    this.tile = ''
    this.list.length = 0
  }
  update(g: Game) {
    const { b, run: r } = g,
      car = g.by === 'road',
      u = Math.floor(b.x / 200),
      v = Math.floor(b.z / 200),
      cell = u + ':' + v + ':' + car + ':' + Math.floor(r.hour / 3)
    if (this.tile !== cell) {
      this.tile = cell
      this.list.length = 0
      const area = g.atlas.site(r.siteId).area
      const event = meet(r.seed, r.day, r.hour, b.x, b.z, g.by, area)
      const count = car ? (area === 'town' ? 10 : 3) : area === 'town' ? 12 : 4
      for (let i = 0; i < count; i++) {
        const a = hash(u, v, i) * Math.PI * 2,
          rad = 95 + hash(v, u, 20 + i) * 55
        let x = b.x + Math.sin(a) * rad,
          z = b.z + Math.cos(a) * rad
        let name = (car ? ['hill_jeep', 'hill_bus', 'cng'] : ['engine_nouka', 'dingi', 'tour_boat'])[i % 3],
          speed = car ? 6 : 3,
          angle = a + Math.PI,
          y = 0
        if (car) {
          const q = project(x, z, lane)
          if (q.d > 26) {
            const path = paths.find((p) => p.some((t) => Math.hypot(t[0] - b.x, t[1] - b.z) < 12))
            const t = path?.find((t) => Math.abs(Math.hypot(t[0] - b.x, t[1] - b.z) - rad) < 4)
            if (!t) continue
            project(t[0], t[1], q)
          }
          angle = q.angle + (Math.cos(q.angle - angle) < 0 ? Math.PI : 0)
          x = q.x + Math.cos(angle) * 2
          z = q.z - Math.sin(angle) * 2
          y = q.y
          if (event?.kind === 'goats' && i === 0) {
            name = 'goat'
            speed = 0
          }
          if (event?.kind === 'waver' && i === 0) {
            name = 'student'
            speed = 0
            x += Math.cos(angle) * 2
            z -= Math.sin(angle) * 2
          }
        } else if (shore(x, z, g.level) < 8) continue
        if (
          Math.hypot(b.x - x, b.z - z) < (car ? 80 : 110) ||
          this.list.some((o) => Math.hypot(x - o.x, z - o.z) < DRIVE.trafficSpacingM)
        )
          continue
        this.list.push({ name, x, z, y, a: angle, speed, road: car, born: g.age })
      }
    }
    let slow = false
    for (const o of this.list) {
      const d = Math.hypot(b.x - o.x, b.z - o.z)
      if (g.age - o.born > WEATHER.reactS && d < 18 && Math.cos(b.a - Math.atan2(o.x - b.x, o.z - b.z)) > 0.5)
        slow = true
      if (!o.speed) {
        if (d < 22) {
          o.x += Math.cos(o.a) * dt * 2
          o.z -= Math.sin(o.a) * dt * 2
        }
        continue
      }
      const herd = g.conditions.hazard
      if (herd?.kind === 'elephants' && Math.hypot(o.x - herd.x, o.z - herd.z) < 26) continue
      const x = o.x + Math.sin(o.a) * o.speed * dt,
        z = o.z + Math.cos(o.a) * o.speed * dt
      if (car) {
        const q = project(x, z, lane)
        o.a = q.angle + (Math.cos(q.angle - o.a) < 0 ? Math.PI : 0)
        const side = d < 10 ? 3.5 : 2
        o.x = q.x + Math.cos(o.a) * side
        o.z = q.z - Math.sin(o.a) * side
        o.y = q.y
      } else if (shore(x, z, g.level) > 4) {
        o.x = x
        o.z = z
        if (d < 18) o.a += dt * 0.65
      } else o.a += Math.PI
    }
    if (slow) b.cruise = false
    return slow ? 0.55 : 1
  }
}
