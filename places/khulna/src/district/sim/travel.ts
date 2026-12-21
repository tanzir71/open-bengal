import type { Game } from '../game'
import type { Point, Place } from '../world/world'
import { act as jobs } from '../jobs/run'
import { CARE, LIMITS, PACE, RIDE } from '../tuning'
import { card, button, body, title } from '../ui/kit'
export function route(routes: Record<string, Point[]>, from: Place, to: Place) {
  const a = Math.min(from.id, to.id),
    b = Math.max(from.id, to.id)
  const pts = routes[a + '-' + b] || []
  return [from.board, ...(from.id === a ? pts : [...pts].reverse()), to.board]
}
export class Travel {
  routes!: Record<string, Point[]>
  parked = -1
  stop: Point = [0, 0]
  from = -1
  to = -1
  along = 0
  side = 0
  speed = 0
  bus = 0
  damage = 0
  auto = true
  last = -1
  bell = 0
  line: Point[] = []
  lengths: number[] = []
  traffic = 0
  other = [0, 0, 0]
  warn = ''
  total = 0
  constructor(public g: Game) {}
  get atVan() {
    return this.parked >= 0 && this.g.p.distance(this.stop) < 4
  }
  get riding() {
    return this.to >= 0
  }
  get motor() {
    return !!this.g.run.tools.van && this.g.host.needs.get().fuel > 0
  }
  save() {
    const { parked, stop, from, to, along, side, speed, bus, damage, auto, last } = this
    return { parked, stop, from, to, along, side, speed, bus, damage, auto, last }
  }
  load() {
    const places = this.g.world.places
    this.line = route(this.routes, places[this.from], places[this.to])
    this.lengths = [0]
    this.total = 0
    for (let i = 1; i < this.line.length; i++) {
      const a = this.line[i - 1],
        b = this.line[i]
      this.total += Math.hypot(a[0] - b[0], a[1] - b[1])
      this.lengths.push(this.total)
    }
  }
  start(id: number, bus = false) {
    const g = this.g
    if (g.place.id === id || this.riding) return
    if (bus) {
      const fare = Math.ceil(((g.place.links.find((l) => l[0] === id)?.[1] || 0) / 100) * CARE.busPer100M)
      if (!g.host.wallet.spend(fare, 'Bus fare') && !g.run.job) {
        g.note('Need Tk ' + fare)
        return
      }
    }
    this.parked = -1
    this.from = g.place.id
    this.to = id
    this.along = this.side = this.speed = 0
    this.last = -1
    this.auto = true
    this.bus = bus ? PACE.transferS : 0
    this.load()
    if (!this.total) {
      this.to = -1
      g.note('No route')
      return
    }
    g.panel = ''
    g.today = false
    g.target = undefined
    g.view.dirty = true
    g.host.events.emit('host:save')
  }
  at(d: number, side: number, out: Point) {
    let i = 1
    while (i < this.lengths.length - 1 && this.lengths[i] < d) i++
    const a = this.line[i - 1],
      b = this.line[i],
      l = this.lengths[i] - this.lengths[i - 1] || 1
    const dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l
    out[0] = a[0] + dx * (d - this.lengths[i - 1]) + dz * side
    out[1] = a[1] + dz * (d - this.lengths[i - 1]) - dx * side
    out[2] = Math.atan2(dx, dz)
  }
  position = [0, 0, 0]
  resume() {
    this.to = this.parked
    this.parked = -1
    this.load()
    this.g.target = undefined
    this.g.view.dirty = true
  }
  halt(arrived: boolean) {
    const g = this.g,
      to = g.world.places[this.to]
    if (arrived) {
      g.p.warp(to.board)
      g.place = to
      g.run.siteId = to.id
      g.note(to.en)
    }
    if (!arrived) {
      this.parked = this.to
      this.stop = [g.p.x, g.p.z]
      g.guide(this.stop, 'Van')
    }
    this.speed = this.bus = g.p.speed = 0
    this.to = -1
    this.warn = ''
    g.view.dirty = true
    if (arrived && ['drive', 'transfer'].includes(g.work.stage?.kind || '') && g.work.stage?.site === to.id)
      g.work.next()
  }
  tick(dt: number) {
    const { g } = this,
      { p, host } = g,
      inp = host.input
    const twists = g.run.job?.twists || []
    if (this.bus > 0) {
      this.bus -= dt
      if (this.bus <= 0) this.halt(true)
      return
    }
    const max =
      this.damage >= CARE.vanHits
        ? 1.6
        : (this.motor ? RIDE.motorMs : RIDE.pedalMs) * (twists.includes('rain') ? 0.67 : 1)
    const axis = inp.axis('moveZ'),
      target = axis > 0.2 ? -2 : axis < -0.2 ? max : this.auto ? max * 0.8 : 0
    this.speed += (target - this.speed) * dt * (this.motor ? 0.78 : 0.58)
    this.side = Math.min(1.35, Math.max(-1.35, this.side + inp.axis('moveX') * dt * 3))
    if (this.motor)
      host.needs.set({
        fuel: Math.max(0, host.needs.get().fuel - (Math.abs(this.speed) * dt * CARE.dieselPer100M) / 10000),
      })
    this.along = Math.min(this.total, Math.max(0, this.along + this.speed * dt))
    this.at(this.along, this.side, this.position)
    p.prevX = p.x
    p.prevZ = p.z
    p.x = this.position[0]
    p.z = this.position[1]
    p.wet = 0
    p.speed = Math.abs(this.speed)
    p.heading = this.position[2]
    p.phase += dt * p.speed
    const gap = twists.includes('traffic') ? RIDE.trafficM / 2 : RIDE.trafficM
    const next = (this.last + 2) * gap,
      delta = next - this.along
    this.warn = delta < max * 4 && next < this.total ? 'Van ahead · keep left' : ''
    this.traffic = delta < max * 6 && next < this.total ? 1 : 0
    this.at(Math.min(this.total, this.along + delta * 1.8), 0.75, this.other)
    this.bell -= dt
    if (delta <= 0) {
      this.last++
      if (this.side > 0.1 && this.speed > 2 && this.bell <= 0) {
        this.damage = Math.min(CARE.vanHits, this.damage + 1)
        this.speed = 0
        if (twists.includes('puncture') && this.damage >= 2) this.damage = CARE.vanHits
        g.note('Knock · ' + (CARE.vanHits - this.damage) + ' left')
      } else if (this.speed > 3 && this.side > -0.85)
        g.note('+' + jobs.near(g.run, 1 + this.side) + ' · Close pass')
    }
    if (this.along >= this.total) this.halt(true)
  }
  chart() {
    const { place, world, host } = this.g
    const routes = place.links
      .map(
        ([id]) =>
          '<polyline points="' +
          route(this.routes, place, world.places[id])
            .map((q) => q.join(','))
            .join(' ') +
          '"/>',
      )
      .join('')
    return card(
      'Khulna',
      '<div class="row g12"><div class="atlas"><img class="px" src="' +
        host.assets.url('khulna/img/chart_2x.png') +
        '"><svg viewBox="0 0 5120 8192" style="position:absolute;inset:0;width:100%;height:100%" fill="none" stroke="#176660" stroke-width="34">' +
        routes +
        '</svg><i style="left:' +
        this.g.p.x / 51.2 +
        '%;top:' +
        this.g.p.z / 81.92 +
        '%"></i></div><div class="col g6 stops">' +
        title(place.en) +
        place.links
          .map(([id, m]) => {
            const pl = world.places[id],
              ride = m <= LIMITS.maxDriveM
            return (
              button('trip/' + id, pl.en, ride ? 'line' : 'teal', ride ? 'van' : 'truck') +
              body(
                (ride ? 'Van' : 'Bus') +
                  (pl.haatDays
                    ? ' · ' +
                      pl.haatDays
                        .map((d: number) => ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d])
                        .join(' ')
                    : ''),
                'mutp',
              )
            )
          })
          .join('') +
        '</div></div>' +
        button('guide/album', 'Firefly corner', 'line') +
        (place.ghat ? button('guide/ghat', place.ghat.en, 'line', 'anchor') : '') +
        button('guide/home', 'Find home', 'line') +
        button('doors', 'District exits', 'line') +
        button('guide/local', 'Nearest board', 'teal'),
    )
  }
}
