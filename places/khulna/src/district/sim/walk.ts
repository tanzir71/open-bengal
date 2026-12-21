import type { Region, Point } from '../world/world'
import { WALK } from '../tuning'
import type { Host } from '../../district'
export const dist = (x: number, z: number, p: Point) => Math.hypot(p[0] - x, p[1] - z)
export class Walker {
  x = 0
  z = 0
  prevX = 0
  prevZ = 0
  heading = 0.8
  speed = 0
  phase = 0
  wet = 0
  pose = 0
  blocked = ''
  warp(p: Point) {
    this.x = this.prevX = p[0]
    this.z = this.prevZ = p[1]
    this.speed = this.wet = 0
    this.blocked = ''
  }
  distance(p: Point) {
    return dist(this.x, this.z, p)
  }
  move(
    dt: number,
    w: Region,
    input: Host['input'],
    creep: boolean,
    scale: number,
    buildings: { at: Point; w: number; d: number }[],
  ) {
    this.prevX = this.x
    this.prevZ = this.z
    this.pose = Math.max(0, this.pose - dt)
    const a = input.axis('moveX'),
      b = input.axis('moveZ'),
      l = Math.hypot(a, b)
    const deep = this.wet > 1,
      target =
        l === 0
          ? 0
          : scale *
            Math.min(l, 1) *
            (deep ? WALK.swimMs : input.held('run') ? WALK.runMs : creep ? WALK.creepMs : WALK.walkMs)
    this.speed += (target - this.speed) * Math.min(1, (dt * 2.3) / (deep ? 1 : WALK.accelS))
    if (l > 0) {
      const delta = Math.atan2(b + a, b - a) - this.heading,
        turn = dt * WALK.turnRadS * (deep ? 0.5 : 1)
      this.heading += Math.max(-turn, Math.min(turn, Math.atan2(Math.sin(delta), Math.cos(delta))))
    }
    if (this.speed < 0.01) return
    const dx = Math.sin(this.heading) * this.speed * dt,
      dz = Math.cos(this.heading) * this.speed * dt
    this.blocked = ''
    const ok = (x: number, z: number) => {
      if (w.out(x, z)) {
        this.blocked = 'District boundary'
        return false
      }
      if (buildings.some((o) => Math.abs(x - o.at[0]) < o.w / 2 && Math.abs(z - o.at[1]) < o.d / 2))
        return false
      if (w.road(x, z)[0] < 0) return true
      if (w.edge(x, z) > WALK.bankM) {
        this.blocked = 'Deep water · find a ghat'
        return false
      }
      const rise = w.height(x, z) - w.height(this.x, this.z)
      return (
        rise < WALK.stepM &&
        (rise <= dt * this.speed * Math.tan((WALK.slopeDeg * Math.PI) / 180) || w.edge(x, z) > -1)
      )
    }
    if (ok(this.x + dx, this.z + dz)) {
      this.x += dx
      this.z += dz
    } else if (ok(this.x + dx, this.z)) this.x += dx
    else if (ok(this.x, this.z + dz)) this.z += dz
    this.wet = w.road(this.x, this.z)[0] < 0 ? 0 : Math.max(0, -w.height(this.x, this.z))
    this.phase += this.speed * dt * 5
  }
}
