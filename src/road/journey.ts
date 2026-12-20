// From reference/journey/rides.js and src/sim/ride.ts. Keep tickets and stopovers on the one life.
import type { Life } from '../life/life'
import { makeNet } from './net'
import { entrances, crossingState, center, crossingTick } from './crossings'
import { workState, deliver } from './work'
import { tripState, drive, nightWait, spill } from './truck'
import { events, departures, plan, schedule, fare, type Plan, type Call, type Ticket } from './rides'
import { CROSS, RIDES, TRUST, DRIVE, TRAVEL as T } from './tuning'
import { board, whereOn, step, type Ride } from '../sim/ride'
import { feet, walk } from '../sim/walk'
import { station, type Roads } from '../world/roads'
import { clamp } from '../world/world'
import { ROAD, type Note } from '../life/notes'

const seasons = ['winter', 'summer', 'monsoon', 'autumn'] as const
export function roadState() {
  return {
    ...crossingState(),
    ...workState(),
    ...tripState(),
    t: 400,
    stop: 'mohakhali',
    ride: null as Pick<Ride, 'from' | 'to' | 'model' | 'd' | 'flow'> | null,
    feet: feet(),
    needs: [1, 1, 1],
    tickets: [] as Ticket[],
    dwell: 0,
    sleep: false,
    down: false,
  }
}
export class Journey {
  net
  ride!: Ride
  site!: ReturnType<typeof station>
  keys = new Set<string>()
  look = false
  panX = 0
  panY = 0
  slow = false
  announce = (_key: string) => {}
  horn = (_ok: boolean) => {}
  onChange = () => {}
  doors: ReturnType<typeof entrances> = []
  get near() {
    return this.doors.find((d) => Math.hypot(d.a - this.s.feet.a, this.s.feet.b - CROSS.doorOffsetM) < CROSS.reachM)
  }
  get s() {
    return this.life.road
  }
  get here() {
    return this.net.by[this.s.stop]
  }
  get ticket(): Ticket | undefined {
    return this.s.tickets[0]
  }
  get leg() {
    return this.ticket?.legs[0]
  }
  get moving() {
    return !this.s.roadside && !!this.ticket && !this.s.dwell && !this.s.crossing
  }
  get dest() {
    return this.s.tickets.at(-1)?.to || this.s.stop
  }
  get where() {
    return this.s.roadside
      ? 'Roadside near ' + this.here.en
      : this.ticket
        ? 'To ' + this.net.by[this.dest].en
        : this.here.en
  }
  get goal() {
    const key = this.s.roadside
      ? 'roadside'
      : this.s.crossing ||
        (this.s.receipt
          ? 'delivered'
          : this.s.tea
            ? 'tea'
            : this.s.event?.kind ||
              (this.s.cargo && !this.ticket
                ? 'cargo'
                : this.s.dwell
                  ? 'call'
                  : this.s.sleep
                    ? 'sleep'
                    : this.s.truck
                      ? this.s.event?.kind || this.s.truck.mode
                      : this.s.down
                        ? 'down'
                        : this.ticket
                          ? 'coach'
                          : 'stop'))
    const at = this.moving ? this.net.by[this.ride.to] : this.here
    const local = this.doors[0]?.c
    const note = ROAD[key]
    return {
      kind: 'arrive',
      stayS: T.noticeS,
      bn: at.bn,
      place: (this.moving ? 'To ' : '') + at.en,
      ...note,
      ...(key === 'stop' && local
        ? {
            icon: local.icon,
            job: local.job,
            goal: `Choose ${local.job} under Take a job`,
            primaryKey: 'J',
            keys: [
              ['J', 'Take a job'],
              ['E', this.near?.c.job || 'Departures'],
              ['K', 'Map and trades'],
            ],
          }
        : {}),
    } satisfies Note
  }
  private readonly walking = { x: 0, z: 0, yaw: 0 }
  get point() {
    if (this.s.crossing === 'walk' || this.s.crossing === 'ferry') return center(this)
    if (this.s.roadside) {
      const p = this.ride.pose,
        f = this.s.feet,
        dx = Math.sin(p.yaw),
        dz = Math.cos(p.yaw)
      this.walking.x = p.x + dx * f.a + dz * (f.b + 4)
      this.walking.z = p.z + dz * f.a - dx * (f.b + 4)
      this.walking.yaw = p.yaw
      return this.walking
    }
    if (this.moving) return this.ride.pose
    const f = this.s.feet
    return this.site.spot(f.a, this.site.half + 4 + f.b, this.walking)
  }
  get hour() {
    return (this.s.t / 60) % 24
  }
  get season() {
    return seasons[Math.floor(this.s.t / 1440) % seasons.length]
  }
  get mood() {
    if (this.s.event?.kind === 'fog') return 'fogm'
    if (this.s.event?.kind === 'rain') return 'storm'
    const h = this.hour
    return h < T.dawnHour || h >= T.nightHour
      ? 'night'
      : h < T.fogHour && this.season === 'winter'
        ? 'fogm'
        : h < T.morningHour || h >= T.duskHour
          ? 'dawn'
          : 'day'
  }
  constructor(
    readonly roads: Roads,
    readonly life: Life,
  ) {
    this.net = makeNet(roads.stops)
    this.reset()
  }
  reset() {
    this.panX = this.panY = 0
    this.look = false
    this.keys.clear()
    this.life.road = { ...roadState(), ...this.life.road }
    const s = this.s,
      r = s.ride
    if (r && !this.ticket) s.stop = r.from
    this.site = station(this.roads, this.here)
    this.doors = entrances(this.s.stop)
    if (r) {
      this.ride = board(this.roads, r.from, r.to, r.model)
      Object.assign(this.ride, r)
      step(this.roads, this.ride, 0, false)
      if (!this.ticket) {
        const call = this.direct(r.to)
        this.s.tickets = this.quote(call).legs
        this.ticket!.legs = [
          {
            from: r.from,
            to: r.to,
            kind: 'road',
            km: this.ride.km,
            stop: 0,
            note: '',
            leave: s.t,
            arrive: s.t + this.ride.km,
          },
        ]
      }
    } else {
      const feet = s.feet
      this.idle()
      s.feet = feet
    }
  }
  idle() {
    this.ride = board(this.roads, this.s.stop, String(this.here.links[0][0]))
    this.s.ride = null
    this.s.feet = feet()
  }
  snapshot() {
    const { from, to, model, d, flow } = this.ride
    this.s.ride = this.moving || this.s.roadside ? { from, to, model, d, flow } : null
  }
  direct(to: string): Call {
    return {
      key: this.s.stop + ':through:' + this.s.t,
      kind: 'coach',
      model: 'bus_red',
      to,
      leave: Math.ceil(this.s.t) + T.changeMin,
      way: this.net.way(this.s.stop, to)!,
      via: [],
    }
  }
  quote(ride: Call): Plan {
    const s = schedule(this.net, ride.kind, ride.way, ride.leave),
      km = ride.way.reduce((k, w) => k + w.km, 0),
      tk = fare(ride.kind, km)
    return {
      legs: [{ ...s, from: this.s.stop, to: ride.to, km, tk, ride }],
      tk,
      arrive: s.arrive,
      min: s.arrive - this.s.t,
    }
  }
  routes(to?: string) {
    const { stop, t } = this.s
    if (!to)
      return departures(this.net, this.life.seed, stop, t, 720)
        .filter((c) => c.kind !== 'truck')
        .slice(0, T.boardRows)
        .map((c) => this.quote(c))
    if (stop === to) return []
    const options = plan(this.net, this.life.seed, stop, to, t).filter((o) =>
      o.legs.every((l) => l.ride.kind !== 'truck'),
    )
    // Keep a through booking possible even at a small stand with no bus in the planner window.
    if (!options.length) options.push(this.quote(this.direct(to)))
    return options
  }
  pay(tk: number) {
    if (tk > this.life.purse.Tk) return false
    this.life.purse.Tk -= tk
    return true
  }
  buy(p: Plan) {
    if (this.ticket || this.s.cargo?.job.size === 'load' || !this.pay(p.tk)) return false
    if (this.s.cargo) this.s.cargo.fares += p.tk
    this.s.tickets = structuredClone(p.legs)
    this.depart()
    return true
  }
  advance(min: number) {
    const s = this.s
    s.t += min
    for (let i = 0; i < 3; i++)
      s.needs[i] = clamp(s.needs[i] + (s.sleep && i === 2 ? min / T.sleepMin : -min / T.needsMin[i]))
  }
  depart() {
    const s = this.s,
      l = this.leg!,
      t = this.ticket!
    s.tea = false
    s.dwell = 0
    this.advance(Math.max(0, l.leave - s.t))
    if (s.truck) this.advance(nightWait(this))
    s.elapsed = 0
    s.event = null
    s.events = events(this.life.seed, t.ride, l, this.season).filter(
      (e) =>
        s.truck?.mode !== 'sacks' &&
        !(s.cargo && e.kind === 'seatmate') &&
        !(s.truck?.mode === 'driver' && e.kind === 'gap'),
    )
    if (l.note === 'ferry' || l.note === 'border') {
      s.crossing = l.note === 'ferry' ? 'ghat' : 'border'
      s.sleep = false
      s.crossedMin = 0
      s.stamp = false
      this.idle()
      this.onChange()
      return
    }
    this.ride = board(this.roads, l.from, l.to, t.ride.model)
    this.onChange()
  }
  roadside() {
    if (!this.s.truck || this.s.dwell || this.s.crossing) return
    this.s.roadside = !this.s.roadside
    this.s.sleep = false
    this.s.feet = feet()
    this.ride.v = 0
    this.s.truck.throttle = 0
    this.onChange()
  }
  leave() {
    const s = this.s
    s.event = null
    s.crossing = ''
    s.roadside = false
    s.truck = null
    s.tea = false
    s.tickets = []
    s.dwell = 0
    s.sleep = s.down = false
    this.idle()
    this.onChange()
  }
  arrive() {
    const s = this.s,
      t = this.ticket!,
      l = t.legs.shift()!
    s.stop = l.to
    s.km += l.km
    deliver(this)
    this.site = station(this.roads, this.here)
    this.doors = entrances(this.s.stop)
    if (!t.legs.length) {
      s.tickets.shift()
      if (s.truck && s.truck.mode !== 'sacks') s.trust[s.truck.id] += TRUST.perTrip
    }
    s.event = null
    if (s.truck && t.ride.kind === 'truck' && l.note === 'food') s.truck.ropes = 1
    s.tea = l.note === 'food' && !!this.ticket
    if (s.tea) s.sleep = false
    const call =
      s.tea ||
      !!s.down ||
      (t.ride.kind !== 'truck' && (t.ride.kind === 'local' || this.here.kind !== 'food' || !!l.note || !t.legs.length))
    if (!this.ticket || (s.down && call) || s.receipt) return this.leave()
    if (!call) return this.depart()
    s.dwell = Math.max(l.stop, this.leg!.leave - s.t, 1)
    this.idle()
    this.onChange()
  }
  canWalk = (_x: number, _z: number) => true
  private walk(yaw: number, dt: number) {
    const f = this.s.feet,
      a = f.a,
      b = f.b
    walk(f, yaw, this.keys, dt, this.s.needs.includes(0))
    if (a === f.a && b === f.b) return
    const p = this.point
    if (!this.canWalk(p.x, p.z)) {
      f.a = a
      f.b = b
      f.speed = 0
    }
  }
  tick(dt: number) {
    const s = this.s
    if (s.roadside) {
      this.walk(this.ride.pose.yaw, dt)
      this.advance(dt)
      return
    }
    if (s.crossing) return crossingTick(this, dt)
    if (!this.moving) {
      this.walk(this.site.yaw, dt)
      this.advance(dt)
      this.ride.flow += dt * 26
      if (s.dwell) {
        s.dwell = Math.max(0, s.dwell - dt)
        if (!s.dwell) this.depart()
      }
      return
    }
    const r = this.ride,
      d = r.d
    const truck = s.truck
    if (s.events.length && !s.event && d / (r.km * 100) >= s.events[0].at) {
      s.event = s.events.shift()!
      s.elapsed = 0
      s.sleep = false
      this.onChange()
    }
    const halted = s.event?.kind === 'puncture' || s.event?.kind === 'crossing'
    if (s.event && (s.elapsed += dt) >= s.event.secs) {
      if (truck && ['rain', 'shift'].includes(s.event.kind)) spill(this)
      s.event = null
      this.onChange()
    }
    if (halted) {
      r.v = 0
      this.advance(dt)
      return
    }
    if (truck && truck.mode !== 'sacks') {
      truck.ropes = clamp(truck.ropes - dt * DRIVE.loosenPerS)
      if (!truck.ropes) {
        spill(this)
        truck.ropes = 0.5
      }
    }
    const cruise = truck?.mode === 'driver' ? drive(truck, r, this.keys, dt) : RIDES[this.ticket!.ride.kind].kmh / 0.6
    const more = step(
      this.roads,
      r,
      dt,
      this.slow || this.look || !!s.event,
      cruise,
      truck?.offset || 0,
      truck?.turn || 0,
    )
    this.advance(
      ((((r.d - d) * this.leg!.km) / Math.max(0.1, r.km * 100 - 24)) * 60) / RIDES[this.ticket!.ride.kind].kmh,
    )
    if (!s.padma) {
      const q = whereOn(r)
      if (q.r.ref === 'N8' && q.r.bridges.some(([a, b]) => b - a > CROSS.bridgeM && q.s >= a && q.s <= b)) {
        s.padma = true
        this.announce('padma')
      }
    }
    if (!more) this.arrive()
  }
}
