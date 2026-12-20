import { weather } from '../jobs/calendar'
import { makeRng } from '../jobs/rng'
import { meet } from '../jobs/encounters'
import { act } from '../jobs/run'
import { project, nearestRoad } from '../world/roads'
import { shore } from '../world'
import { dt, position } from './motion'
import { WEATHER } from '../tuning'
import type { Game } from '../game'
import type { Run } from '../jobs/types'
export type Hazard = {
  key: string
  kind: string
  x: number
  z: number
  a: number
  age: number
  wait: number
  n: number
  progress: number
  heard: boolean
}
const lane = nearestRoad()
export function forecast(r: Run) {
  return weather(makeRng(r.seed + ':sky:' + r.day), r.day)
}
export function herdStep(h: Hazard, quiet: boolean) {
  h.wait -= dt * (h.heard ? 30 : quiet ? 1 : 0.4)
  h.progress = Math.max(0, Math.min(1, 1 - h.wait / WEATHER.herdS))
  return h.wait <= 0
}
export class Conditions {
  key = ''
  sky = 'clear'
  since = 0
  hazard?: Hazard
  warning = ''
  wind = 0
  bail = 0
  blocked = false
  cooldown = 0
  forecast?: ReturnType<typeof forecast>
  day = -1
  reset() {
    this.day = -1
    this.key = ''
    this.hazard = undefined
    this.sky = 'clear'
    this.since = 0
    this.blocked = false
  }
  get unsafe() {
    return this.sky === 'squall' || this.hazard?.kind === 'elephants'
  }
  spawn(g: Game) {
    const { run: r, b } = g,
      x = Math.floor(b.x / 600),
      z = Math.floor(b.z / 600),
      h = Math.floor(r.hour / 3)
    const key = x + '-' + z + '-' + h + '-' + g.by + '-' + r.day + '-' + r.jobIndex
    if (key === this.key || this.hazard) return
    this.key = key
    const car = g.by === 'road',
      area = g.atlas.site(r.siteId).area
    const event = meet(r.seed, r.day, r.hour, b.x, b.z, g.by, area)
    const twist = r.job?.twists.find((t) =>
      (car ? ['mudslip', 'market', 'elephants'] : ['hyacinth', 'shoals', 'nets']).includes(t),
    )
    let kind = twist ?? event?.kind
    if (!kind && g.level < 0.22 && !car) kind = 'stumps'
    if (
      !kind ||
      ![
        'elephants',
        'mudslip',
        'market',
        'hyacinth',
        'shoals',
        'nets',
        'stumps',
        'raft',
        'drum',
        'busStop',
        'launchWash',
        'adrift',
      ].includes(kind)
    )
      return
    if (kind === 'elephants' && !['link road', 'kaptai'].includes(area)) return
    const path = g.path.find(
      (p) => Math.hypot(p[0] - b.x, p[1] - b.z) > 110 && Math.hypot(p[0] - b.x, p[1] - b.z) < 150,
    )
    let X = path?.[0] ?? b.x + Math.sin(b.a) * 124,
      Z = path?.[1] ?? b.z + Math.cos(b.a) * 124,
      a = b.a
    if (car) {
      const p = project(X, Z, lane)
      if (p.d > 30) return
      X = p.x
      Z = p.z
      a = p.angle
    } else if (shore(X, Z, g.level) < 5) return
    if (Math.hypot(b.x - X, b.z - Z) < (kind === 'elephants' ? WEATHER.warningM : 100)) return
    this.hazard = {
      key,
      x: X,
      z: Z,
      a,
      age: 0,
      kind,
      wait: WEATHER.herdS,
      n: event?.n ?? 3,
      progress: 0,
      heard: !!g.settings.forest,
    }
  }
  update(g: Game, brake: boolean, gas: number) {
    const { run: r, b } = g,
      hour = r.hour % 24
    if (r.day !== this.day) {
      this.forecast = forecast(r)
      this.day = r.day
    }
    const w = this.forecast!
    const next =
      r.job?.twists.includes('squall') && r.jobClockS > 15 && r.jobClockS < 95
        ? 'squall'
        : r.job?.twists.includes('fog') && hour < 9
          ? 'fog'
          : hour >= w.from && hour < w.from + w.hours
            ? (w.sky ?? 'clear')
            : 'clear'
    if (next !== this.sky) {
      this.since = 0
      this.sky = next
    }
    this.since += dt
    this.cooldown -= dt
    this.warning = ''
    this.blocked = false
    const car = g.by === 'road'
    let speed = this.sky === 'fog' ? 0.6 : 1
    if (this.sky === 'squall' && !car && !r.camp) {
      if (this.since < WEATHER.warningS) this.warning = 'Squall coming · Face the wind'
      else {
        this.wind = 2.35
        const side = Math.abs(Math.sin(b.a - this.wind))
        b.slip += Math.sin(this.wind - b.a) * dt * 5
        r.flood = Math.min(
          1,
          Math.max(
            0,
            (r.flood ?? 0) +
              dt *
                ((side > 0.5 ? WEATHER.floodPerS : 0) - (brake || g.age < this.bail ? WEATHER.bailPerS : 0)),
          ),
        )
        this.warning = 'Squall · Turn toward the northeast · Bail ' + Math.round(r.flood * 100) + '%'
        speed = 0.65
      }
    }
    if (r.flood && brake && this.sky !== 'squall') r.flood = Math.max(0, r.flood - dt * WEATHER.bailPerS)
    if ((r.flood ?? 0) >= 1 || r.hull <= 0) {
      const p = g.atlas.site(r.siteId)
      if (r.job) act.fail(r, r.siteId)
      r.hull = 0.35
      r.flood = 0
      delete r.cast
      g.jump(position(p, r.owns.water, g.level))
      g.notice('Towed to the jetty · Repairs due')
      return 1
    }
    if (r.job?.type === 'fry' && r.stage > 0) {
      r.heat = Math.min(
        1,
        Math.max(0, (r.heat ?? 0) + dt * (Math.abs(b.v) < 0.5 && b.engine ? 0.015 : -0.02)),
      )
      if (r.heat > 0.65) this.warning = 'Tanks warming · Move or stop the engine'
      if (r.heat === 1) r.comfort = 0.35
    }
    this.spawn(g)
    const hazard = this.hazard
    if (!hazard) return speed
    hazard.age += dt
    const d = Math.hypot(hazard.x - b.x, hazard.z - b.z)
    if (d > 240 || (!car && hazard.age > 120)) {
      this.hazard = undefined
      return speed
    }
    if (d > WEATHER.warningM) return speed
    const k = hazard.kind
    b.cruise = false
    if (k === 'elephants') {
      this.warning = hazard.heard ? 'Boughs nearby · Wait' : 'Herd ahead · Stop, lamp down and engine off'
      if (d < WEATHER.herdStopM) {
        const forward = (hazard.x - b.x) * Math.sin(b.a) + (hazard.z - b.z) * Math.cos(b.a)
        if (b.v * forward > 0) b.v = 0
        this.blocked = gas * forward >= 0
      }
      if (d < 85 && herdStep(hazard, !b.engine && !b.light && Math.abs(b.v) < 0.2)) {
        this.hazard = undefined
        this.blocked = false
        g.notice('The road is clear')
      }
      return speed
    }
    this.warning = (
      {
        hyacinth: 'Water hyacinth',
        mudslip: 'Mud · Keep to the clear lane',
        stumps: 'Drowned trees',
        shoals: 'Shoal · Slow down',
        nets: 'Nets · Steer around',
        market: 'Market day',
        drum: 'Fuel can',
        raft: 'Raft crossing',
        busStop: 'Bus ahead',
        launchWash: 'Launch wash',
        adrift: 'Boat adrift',
      } as Record<string, string>
    )[k]
    if (hazard.age < WEATHER.reactS) return speed
    if (k === 'raft') {
      hazard.x += Math.cos(hazard.a) * dt
      hazard.z -= Math.sin(hazard.a) * dt
    }
    if (d < 14) {
      if (k === 'drum') {
        r.fuel.diesel += Math.min(3, Math.max(0, g.capacity - r.fuel.diesel))
        this.hazard = undefined
      }
      if (k === 'hyacinth' || k === 'mudslip' || k === 'market' || k === 'busStop') speed *= 0.5
      if (k === 'nets' && d < 5) {
        this.blocked = true
        hazard.wait -= dt
        this.warning = 'Clearing the propeller'
        if (hazard.wait <= WEATHER.herdS - 4) {
          r.money = Math.max(0, r.money - 100)
          this.hazard = undefined
        }
      }
      if (k === 'shoals' && b.v > 4) b.grounded = true
      if (['stumps', 'raft', 'launchWash'].includes(k) && d < 5 && this.cooldown <= 0) {
        r.hull = Math.max(0, r.hull - (b.v > 6 ? 0.18 : 0.03))
        r.comfort = Math.max(0, r.comfort - 0.14)
        this.cooldown = 1
        b.v *= 0.3
      }
    }
    return speed
  }
}
