import type { Game } from '../game'
import type { Props } from '../render/action'
import { RIDE } from '../tuning'
import type { Point } from '../world/world'
export class River {
  boat = false
  origin = 0
  routes: { en: string; lines: number[][][] }[] = []
  constructor(public g: Game) {}
  get ghat() {
    const { p, world } = this.g
    return world.places.find((a) => a.ghat && p.distance(a.ghat.at) < (this.boat ? 18 : 9))
  }
  hire() {
    const { p, view, host } = this.g,
      q = this.ghat
    if (!q) {
      this.g.note('Row to a ghat to land')
      return
    }
    if (this.boat) {
      this.boat = false
      p.warp(q.ghat.at)
      return
    }
    const w = view.w
    for (let d = 2; d < 17; d++)
      for (let i = 0; i < 24; i++) {
        const x = q.ghat.at[0] + d * Math.sin((i * Math.PI) / 12),
          z = q.ghat.at[1] + d * Math.cos((i * Math.PI) / 12)
        if (w.edge(x, z) > 2 && !w.out(x, z)) {
          if (!host.wallet.spend(RIDE.hireTk, 'Dingi hire')) {
            this.g.note('Need Tk ' + RIDE.hireTk)
            return
          }
          this.boat = true
          this.origin = q.id
          p.warp([x, z])
          p.wet = 0
          this.g.note('Row · E to land at a ghat')
          return
        }
      }
    this.g.note('Water too low here')
  }
  tick(dt: number) {
    const { p, view, host } = this.g,
      i = host.input,
      w = view.w
    const a = i.axis('moveX'),
      b = i.axis('moveZ'),
      go = a || b
    if (go) {
      const d = Math.atan2(a + b, b - a) - p.heading
      p.heading += Math.max(-dt, Math.min(dt, Math.atan2(Math.sin(d), Math.cos(d))))
    }
    p.speed += ((go ? RIDE.boatMs : 0) - p.speed) * dt * 0.78
    p.phase += p.speed * dt
    const drift =
      w.edge(p.x, p.z) > 20
        ? 0.6 * Math.sin((host.clock.now() / 745 + host.clock.tidePhase()) * Math.PI * 2)
        : 0
    p.prevX = p.x
    p.prevZ = p.z
    const x = p.x + Math.sin(p.heading) * dt * p.speed,
      z = p.z + Math.cos(p.heading) * dt * p.speed + dt * drift
    if (w.edge(x, z) > 1.5 && !w.out(x, z)) {
      p.x = x
      p.z = z
      p.blocked = ''
    } else {
      p.blocked = 'Shallows'
      p.speed *= 0.75
    }
  }
  draw(a: Props) {
    const { p, view, place, host } = this.g,
      w = view.w
    if (this.boat) {
      const o = a.put('dingi', p.x, Math.sin(view.elapsed * 2) * 0.04, p.z, p.heading)
      if (o) {
        const arm = o.getObjectByName('oar')
        if (arm) arm.rotation.y = Math.sin(p.phase) * 0.5
      }
      view.actor.position.y = 0.04
      view.actor.rotation.y = p.heading
    } else if (place.ghat && p.distance(place.ghat.at) < 90) a.put('dingi', ...this.berth(place.ghat.at))
    if (place.exits)
      for (const e of place.exits)
        if (p.distance(e.at) < 110)
          a.put(
            e.by === 'launch' ? 'terminal_pontoon' : 'bus_counter',
            e.at[0] - 5,
            Math.max(0, w.height(e.at[0] - 5, e.at[1] - 4)),
            e.at[1] - 4,
            0,
            1.1,
            e.by,
          )
    if (!this.boat && !place.ghat) return
    for (const river of this.routes) {
      if (!['Rupsha', 'Pasur', 'Shibsa'].includes(river.en)) continue
      for (const line of river.lines) {
        let d = (host.clock.now() * 3) % 1000
        for (let i = 1; i < line.length; i++) {
          const [x, z] = line[i - 1],
            dx = line[i][0] - x,
            dz = line[i][1] - z,
            l = Math.hypot(dx, dz)
          for (; d < l; d += 1000) {
            const tx = x + (dx * d) / l,
              tz = z + (dz * d) / l
            if (Math.hypot(tx - p.x, tz - p.z) < 140 && w.edge(tx, tz) > 3)
              a.repeat(i % 2 ? 'passenger_launch' : 'sea_trawler', tx, 0, tz, Math.atan2(dx, dz))
          }
          d -= l
        }
      }
    }
  }
  berth(at: Point): [number, number, number, number] {
    for (let i = 0; i < 12; i++) {
      const x = at[0] + Math.sin(i) * 5,
        z = at[1] + Math.cos(i) * 5
      if (this.g.view.w.edge(x, z) > 2) return [x, 0, z, i + 1.57]
    }
    return [at[0], 0, at[1], 0]
  }
}
