import type { Region, XY } from '../world/types'
import type { Shift } from '../jobs/shift'
import { ROADWORK as K, LIMITS } from '../tuning'
import { act } from '../jobs/run'
export type Vehicle = {
  kind: string
  x: number
  z: number
  y: number
  angle: number
  a: XY
  b: XY
  t: number
  speed: number
  length: number
  age: number
  blocked: number
  warning: number
  near: number
}
const fleet = ['bus', 'prime_mover', 'covered_van', 'rickshaw', 'cng', 'reach_stacker']
export class Traffic {
  cars: Vehicle[] = []
  centre = { x: -1000, z: -1000 }
  tick(g: Shift, r: Region, dt: number) {
    const { p } = g
    if (Math.hypot(p.x - this.centre.x, p.z - this.centre.z) > 80) {
      this.centre.x = p.x
      this.centre.z = p.z
      this.cars = this.cars.filter((c) => Math.hypot(p.x - c.x, p.z - c.z) < 220)
      for (const l of r.lines) {
        if (!['yard', 'main', 'quay', 'gate', 'road'].includes(l.c)) continue
        for (let k = 1; k < l.p.length && this.cars.length < 40; k++) {
          const a = l.p[k - 1],
            b = l.p[k],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            length = Math.hypot(dx, dz)
          if (length < 25) continue
          const gap = l.c === 'quay' ? K.spacingM / 2 : K.spacingM
          for (let t = 18; t < length; t += gap) {
            const x = a[0] + (dx * t) / length,
              z = a[1] + (dz * t) / length,
              d = Math.hypot(x - p.x, z - p.z)
            if (d > K.spawnM || d < 65 || this.cars.some((c) => Math.hypot(x - c.x, z - c.z) < gap * 0.65))
              continue
            const idx = this.cars.length
            this.cars.push({
              kind:
                l.c === 'yard' || l.c === 'quay'
                  ? ['prime_mover', 'reach_stacker', 'bus'][idx % 3]
                  : fleet[idx % 5],
              x,
              z,
              y: 2.4,
              a,
              b,
              t,
              length,
              angle: Math.atan2(dx, dz),
              speed: K.trafficMps,
              age: 0,
              blocked: 0,
              warning: 0,
              near: Infinity,
            })
          }
        }
      }
    }
    for (let j = this.cars.length - 1; j >= 0; j--) {
      const c = this.cars[j],
        dx = p.x - c.x,
        dz = p.z - c.z,
        d = Math.hypot(dx, dz)
      if (d > 260 || c.t >= c.length) {
        this.cars.splice(j, 1)
        continue
      }
      c.age += dt
      const ahead = dx * Math.sin(c.angle) + dz * Math.cos(c.angle)
      c.blocked =
        ahead > 0 && ahead < 24 && Math.abs(dx * Math.cos(c.angle) - dz * Math.sin(c.angle)) < 3
          ? c.blocked + dt
          : 0
      if (c.blocked < K.stopS) c.t += dt * c.speed
      c.x = c.a[0] + Math.sin(c.angle) * c.t
      c.z = c.a[1] + Math.cos(c.angle) * c.t
      c.y = Math.max(2.4, r.height(c.x, c.z)) + 0.2
      if (c.age < LIMITS.warnS || !g.r.job || !['drive', 'gate', 'haul', 'go'].includes(g.s?.kind || ''))
        continue
      if (d < K.warningM && p.mode === 'truck') {
        if (!c.warning) g.say('Traffic ahead · Brake', LIMITS.warnS)
        c.warning += dt
      } else c.warning = 0
      if (c.warning >= LIMITS.warnS && d < K.contactM && Math.abs(p.speed) > 3 && p.mode === 'truck') {
        g.finish(false)
        return
      }
      if (d < 7) c.near = Math.min(c.near, d)
      else if (c.near < K.closeM && c.near > K.contactM && Math.abs(p.speed) > 1) {
        g.say('+' + act.near(g.r, 1 - c.near / K.closeM) + ' Close pass', 1)
        c.near = Infinity
      }
    }
  }
}
