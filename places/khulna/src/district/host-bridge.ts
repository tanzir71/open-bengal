import { WALK } from './tuning'
import type { Game } from './game'
import type { Door, LonLat } from '../district'
import { passTime } from './farm/farm'
import { START, YEAR, CLOCK, CYCLE } from './tuning'
import { button, card, body, title } from './ui/kit'
import { seasonOn } from './jobs/generator'
export class Bridge {
  mask!: Uint8Array
  leftAt: number | null = null
  barredUntil = 0
  lastDoor = ''
  report = ''
  constructor(public g: Game) {}
  async init() {
    const g = this.g,
      read = (name: string) => fetch(g.host.assets.url('khulna/world/' + name))
    const [doors, bits] = await Promise.all([read('doors.json'), read('district.bin')])
    g.doors = await doors.json()
    this.mask = new Uint8Array(await bits.arrayBuffer())
  }
  contains(at: LonLat) {
    const { geo, man } = this.g.world,
      [x, z] = geo.toGame(at.lon, at.lat)
    if (!geo.inMap(x, z)) return false
    const i = (Math.floor(z / man.cellM) * man.worldM[0]) / man.cellM + Math.floor(x / man.cellM)
    return !!(this.mask[i >> 3] & (1 << (i & 7)))
  }
  get near() {
    return this.g.doors.find((d) => this.g.p.distance(d.game) < WALK.doorM)
  }
  get barred() {
    return this.barredUntil > this.g.host.clock.now()
  }
  tick() {
    if (this.barredUntil && !this.barred) {
      this.g.run.lives = START.lives
      this.barredUntil = 0
      this.g.note('The board is open again')
    }
  }
  lost() {
    const g = this.g
    if (!g.host.flags?.barJobs) return false
    this.barredUntil = g.host.clock.now() + 3 * CYCLE.dayMin
    g.run.over = null
    g.host.events.emit('name:lost', { until: this.barredUntil })
    g.note('No jobs for three days')
    return true
  }
  leave() {
    this.leftAt = this.g.host.clock.now()
    this.g.host.outfit?.(null)
    const [lon, lat] = this.g.world.geo.toLonLat(this.g.p.x, this.g.p.z)
    return { lon, lat }
  }
  enter(at: LonLat, from: string) {
    const g = this.g,
      host = g.host,
      now = Math.floor(host.clock.now())
    const door = g.doors.find((d) => d.id === from)
    if (door) g.p.warp(door.game)
    else if (from !== 'start') g.p.warp(g.world.geo.toGame(at.lon, at.lat))
    if (this.leftAt !== null) {
      const n = Math.max(0, now - Math.floor(this.leftAt))
      let left = n,
        water = 0
      while (left > 0) {
        const m = Math.min(left, CYCLE.dayMin)
        const events = passTime(g.farm, m, {
          away: true,
          safe: true,
          nearCoop: true,
          season: seasonOn(g.run.season, g.farm.day),
        })
        for (const e of events) water += e.k === 'neighbour' ? e.kolshi || 0 : 0
        left -= m
      }
      g.run.day = g.run.stats.days = g.farm.day
      g.run.minute = g.farm.minute
      this.report = Math.floor(n / CYCLE.dayMin) + ' days away · ' + water + ' kolshi used'
      host.events.emit('farm:report', {
        minutes: n,
        water,
        eggs: g.farm.store.egg_hen + g.farm.store.egg_duck,
      })
      this.leftAt = null
    }
    g.clock = now
    g.find()
    g.view.dirty = true
    host.outfit?.(g.evening.dark ? 'khulna-night' : 'khulna-farmer')
    this.tick()
  }
  action(k: string, id: string) {
    const g = this.g
    if (k === 'doors') {
      g.panel = k
      return true
    }
    if (k === 'door') {
      const d = g.doors.find((d) => d.id === id)
      if (d) {
        g.guide(d.game, d.to.split(':')[0])
        g.today = false
      }
      return true
    }
    if (k === 'exit' || (k === 'act' && this.near && !g.panel && !g.travel.riding)) {
      const d = this.near
      if (d) {
        this.lastDoor = d.id
        g.host.events.emit('district:leave', { door: d, at: d.at })
      }
      return true
    }
    if (k === 'jobs' && this.barred) {
      g.note('No jobs for ' + Math.ceil((this.barredUntil - g.host.clock.now()) / 1440) + ' days')
      return true
    }
    return false
  }
  menu() {
    if (this.g.panel !== 'doors') return ''
    return card(
      'Beyond Khulna',
      body('Walk or row to a crossing.') +
        this.g.doors
          .map((d) =>
            button(
              'door/' + d.id,
              d.id.replaceAll('-', ' '),
              'line',
              d.kind === 'water' ? 'anchor' : 'truck',
            ),
          )
          .join(''),
    )
  }
}
