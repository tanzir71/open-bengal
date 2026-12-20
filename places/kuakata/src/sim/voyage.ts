import { board, task, perform, contract, canWork, finishStage, twist } from './work'
import { WORK } from '../rules/tuning'
import { land, walk, sleep, prepare } from './walking'
import { survey } from '../rules/camp'
import { adrift, ADRIFT, rescueIn } from '../rules/adrift'
import { sailSpeed, rig, traffic, encounters, dead, obstacles } from './offshore'
import { SAIL, NEEDS } from '../rules/tuning'
import { weather, seaStep } from './weather'
import { act, newRun, holdKg, type Run } from '../rules/run'
import { BOAT, FISH, GEAR, NET, type Season } from '../rules/tuning'
import { makeFish, type Catch, type Shoal } from '../rules/fish'
import { makeWorld, type Home, type Point, type Located, type Place } from '../rules/world'
import { makeSky } from '../rules/sky'
import { cast, distance, lay, pull, falling, type Net } from './net'
import { drive, motion } from './boat'
export const startRun = (seed: string, season: Season, gentle = false, who = 'majhi') => ({
  ...newRun({ seed, season, gentle, who }),
  weather: weather(),
  rig: rig(),
  quiet: '',
  move: motion(),
  job: contract(),
  net: null as Net | null,
  sort: null as Catch | null,
  sets: 0,
  meals: 1,
  stock: {} as Record<string, number>,
  track: [] as Point[],
})
export type State = ReturnType<typeof startRun>
export type Input = {
  turn: number
  axis: number
  action: boolean
  wait: boolean
  bail: boolean
  row: boolean
  trim: number
}
export class Voyage {
  world
  sky
  fish
  obstacles: ReturnType<typeof traffic> = []
  boats: ReturnType<typeof traffic> = []
  flotsam: ReturnType<typeof adrift> = []
  homePort?: Place
  get landing() {
    return (
      this.port ||
      this.world.known.find((p) => p.id === 'kuakata' && distance(p, this.run.boat) <= WORK.mooring)
    )
  }
  get offers() {
    return board(this)
  }
  get job() {
    return task(this.run)
  }
  get ready() {
    return canWork(this)
  }
  get pickup() {
    return this.flotsam.find((a) => a.d <= ADRIFT[a.kind].r)
  }
  get stake() {
    return this.run.rig.stakes.find((s) => distance(s, this.run.boat) < 40)
  }
  get night() {
    return this.sky.light(this.run.t) === 'night'
  }
  get dead() {
    return dead(this.run.boat)
  }
  shoals: Shoal[] = []
  port?: Located
  near?: Located
  clock = 0
  protectedAt = -10
  cruise = false
  wait = 0
  limit = 0
  free = 0
  message = ''
  until = 0
  save = () => {}
  open = (page: string) => {}
  constructor(
    public run: State,
    home: Home,
    fresh = false,
  ) {
    const { seed, boat: b } = run
    this.world = makeWorld({ seed, home })
    this.sky = makeSky(run)
    this.fish = makeFish(this.world, this.sky, seed)
    if (fresh) {
      const p = this.world.known[0]
      b.x = p.x
      b.z = p.z
      b.ry = seed === 'jhau-1012' && run.season === 'winter' ? 0.245 : 0
    }
    this.scan()
  }
  get warning() {
    return this.sky.forecast(
      this.run.t,
      !!this.port || this.run.gear.radio > 0 || this.run.rig.news > this.run.t,
    )
  }
  checkpoint() {
    const r = this.run
    if (!r.weather.danger && this.clock - this.protectedAt >= 10) {
      this.protectedAt = this.clock
      r.quiet = JSON.stringify({ ...r, quiet: '' })
    }
  }
  lose() {
    const r = this.run,
      b = r.boat
    const shore = this.world.places(b.x, b.z, 4500)[0] || this.world.ports(b.x, b.z)[0]
    act.lose(r, shore)
    r.job = contract()
    r.rig = rig()
    this.anchor()
    r.net = null
    r.weather = weather()
    r.quiet = ''
    this.scan()
    this.save()
    this.open(r.over ? 'end' : 'lost')
  }
  scan() {
    const { boat: b, t, fished } = this.run
    this.shoals = this.fish.near(b.x, b.z, t, 1000, fished)
    this.flotsam = adrift(this.world, this.sky, this.run.seed, b.x, b.z, t, 340).filter(
      (q) => !this.run.taken.includes(q.id),
    )
    this.boats = traffic(this.world, this.sky, b.x, b.z, t, twist(this.run, 'crowd'))
    if (this.run.hold.length && (!this.homePort || distance(b, this.homePort) > 1800))
      this.homePort = this.world.ports(b.x, b.z)[0]
    this.obstacles = this.boats.concat(obstacles(this.world, this.run))
    const warned = this.run.rig.warned
    if (warned)
      for (const k of Object.keys(warned)) if (!this.obstacles.some((p) => p.id === k)) delete warned[k]
    const places = this.world.places(b.x, b.z, 75)
    this.port = places.find((p) => p.kind === 'port' && p.d < 58)
    this.near = places[0]
  }
  say(s: string, seconds = 4) {
    this.message = s
    this.until = this.clock + seconds
  }
  anchor(fast = true) {
    const m = this.run.move
    m.fast = fast
    m.v = 0
    m.slip = 0
    this.cruise = false
  }
  get cap() {
    return GEAR.hold.steps[this.run.gear.hold].kg
  }
  get depth() {
    const { boat: b, t } = this.run
    return this.world.depth(b.x, b.z, this.sky.tide(t))
  }
  get closed() {
    return this.sky.bans(this.sky.dayOf(this.run.t)).sea
  }
  get ashore() {
    const r = this.run
    return !r.net && this.world.edge(r.boat.x, r.boat.z, this.sky.tide(r.t)) < 26
  }
  get spot() {
    const r = this.run,
      c = r.camp!
    return survey(this.world, this.sky, c.x, c.z, r.t)
  }
  camp(action: string) {
    const r = this.run
    if (action === 'land') {
      this.anchor()
      r.rig.lamp = false
      r.rig.sail = false
      r.weather.drogue = false
      r.camp = land(this.world, r.boat)
      if (!r.camp) {
        this.say('Move closer to land')
        return
      }
      this.say('Walk inland · E to look at a spot')
      this.open('')
    } else if (action === 'return') {
      r.camp = null
      this.open('')
    } else if (action === 'sleep') {
      sleep(this.world, this.sky, r)
      if (this.job?.kind === 'camp' && (r.camp!.at === this.job.place || distance(r.camp!, this.job) < 350))
        finishStage(this)
      this.open('morning')
    } else {
      prepare(r, this.spot, action)
      this.open('spot')
    }
    this.save()
  }
  get prompt() {
    if (this.run.rig.foul) return 'Cut free'
    if (this.run.camp) return 'Look here'
    const { net: n, boat: b } = this.run
    if (n) return n.phase === 'shoot' ? 'Let go' : n.phase === 'soak' ? 'Haul' : falling(n) ? 'Pull' : 'Rest'
    if (this.ready)
      return this.job!.kind === 'load' || this.job!.kind === 'board'
        ? 'Hold to load'
        : 'Trip · ' + this.job!.kind
    if (this.port) return 'At the arot'
    if (this.pickup) return 'Alongside'
    if (this.stake) return 'Lift stakes'
    if (this.run.rig.lamp && this.night) return 'Dip net'
    if (this.dead) return 'Adrift'
    if (
      !this.closed &&
      this.depth > 2 &&
      this.shoals[0]?.d <= this.shoals[0]?.r + GEAR.net.steps[this.run.gear.net].m * 0.45
    )
      return 'Shoot net'
    return ''
  }
  begin() {
    if (this.run.camp) {
      this.open('spot')
      return
    }
    const r = this.run,
      b = r.boat,
      n = r.net
    if (n) {
      if (n.phase === 'shoot') {
        n.phase = 'soak'
        this.anchor()
        this.save()
      } else if (n.phase === 'soak') {
        n.phase = 'haul'
        this.save()
      }
      return
    }
    if (this.ready) {
      this.anchor()
      return
    }
    if (this.port) {
      this.anchor()
      this.open('port')
      return
    }
    if (this.pickup) {
      this.anchor()
      this.open('trade')
      return
    }
    if (this.stake) {
      this.gear('stake')
      return
    }
    if (r.rig.lamp && this.night) {
      this.gear('lamp')
      return
    }
    if (this.dead) {
      this.open('adrift')
      return
    }
    if (this.closed || this.depth <= 2) return
    if (holdKg(r) >= this.cap - 0.2) {
      this.say('Hold full · sell at a port')
      return
    }
    const s = this.shoals[0]
    if (!s || s.d > s.r + GEAR.net.steps[r.gear.net].m) {
      this.say('Follow the birds to a shoal')
      return
    }
    r.net = cast(b, s)
    this.cruise = false
    r.move.fast = false
    this.save()
  }
  finish(n: Net) {
    const r = this.run
    const catch_ = this.fish.haul(n.s, r.t, {
      gear: n.gear,
      net: r.gear.net,
      cover: n.cover,
      soak: n.soak,
      skill: n.good / (n.pulled || 1),
      lampGather: n.gear === 'lamp' ? this.fish.gather(n.soak, this.sky.moon(r.t), r.gear.lamp) : 1,
      n: r.sets++,
    })
    if (n.gear === 'lamp') {
      r.rig.lit = 0
      r.rig.lamp = false
    }
    if (this.closed) {
      catch_.back.push(...catch_.items)
      catch_.items.length = 0
      catch_.kg = 0
    }
    if (n.torn) {
      for (const q of catch_.items) q.kg = +(q.kg * 0.8).toFixed(1)
      catch_.kg = +catch_.items.reduce((a, v) => a + v.kg, 0).toFixed(1)
    }
    for (const q of catch_.items) q.gear = n.gear
    this.fish.mark(r.fished, n.s, r.t, catch_.kg / FISH.kgBase)
    r.sort = catch_
    r.net = null
    this.anchor()
    this.save()
    this.open('sort')
  }
  stow() {
    const r = this.run
    if (!r.sort || r.sort.turtle) return
    const empty = !r.sort.kg,
      full = act.stow(r, r.sort)
    r.sort = null
    this.say(empty ? 'No fish kept' : full ? 'Hold full · excess returned' : 'Catch aboard · sell at Alipur')
    this.save()
    this.open('')
  }
  toggleLamp() {
    const r = this.run,
      a = r.rig
    a.lamp = !a.lamp
    a.lit = 0
    if (a.lamp) this.anchor()
    this.say(a.lamp ? 'Lamp lit · wait over glow' : 'Lamp out')
  }
  signal() {
    const r = this.run,
      a = r.rig
    a.flag = true
    a.rescue = Math.min(
      a.rescue || Infinity,
      r.t +
        rescueIn(r.seed, r.t, {
          flag: true,
          lamp: a.lamp,
          vhf: r.gear.radio === 2,
          offKm: this.world.coast(r.boat.x, r.boat.z) / 100,
        }),
    )
    this.save()
  }
  gear(k: string) {
    const r = this.run,
      b = r.boat,
      a = r.rig
    this.open('')
    if (this.closed || r.net) {
      this.say('Nets stay in')
      return
    }
    if ((k === 'cast' && this.depth > 12) || (k === 'line' && this.depth < 8)) {
      this.say(k === 'line' ? 'Line · over 8 m' : 'Cast · under 12 m')
      return
    }
    const old = k === 'stake' ? this.stake : undefined
    const s = old?.s || this.shoals[0]
    if (!s || (!old && s.d > s.r + (k === 'lamp' ? GEAR.lamp.steps[r.gear.lamp].r : 24))) {
      this.say('Move closer to a shoal')
      return
    }
    if (k === 'stake' && !old) {
      if (this.sky.tide(r.t) < 0.25 || this.depth > 5) {
        this.say('Set in shallow water at high tide')
        return
      }
      a.stakes.push({ x: b.x, z: b.z, t: r.t, s })
      this.save()
      this.say('Return in one tide')
      return
    }
    if (k === 'lamp' && (!this.night || !a.lamp)) {
      this.say('Light the lamp after dark')
      return
    }
    const n = cast(b, s, k)
    n.cover = 0.8
    n.good = 0.8
    n.pulled = 1
    n.soak = k === 'lamp' ? (a.lit * FISH.soakFullMin) / FISH.lampFullMin : FISH.soakFullMin
    if (old) {
      if (r.t - old.t < SAIL.stakeWait) {
        this.say('Return at ' + this.sky.clock(old.t + SAIL.stakeWait))
        return
      }
      a.stakes.splice(a.stakes.indexOf(old), 1)
      n.cover = Math.max(0.2, 1 - (r.t - old.t - SAIL.stakeWait) / 720)
    }
    if (k === 'line') act.pass(r, 60)
    if (k === 'cast') act.pass(r, 5)
    this.finish(n)
  }
  trade(how: string) {
    const r = this.run,
      b = r.boat,
      a = r.rig,
      p = this.pickup
    if (!p) return
    let result = 'Aboard'
    if (how === 'buy') {
      const l = act.fuel(r, p.l, p.tkPerL)
      if (!l) return
      result = l.toFixed(1) + ' L aboard'
    } else if (how === 'swap' || how === 'ice') {
      if (holdKg(r) < 5) return
      let left = 5
      for (const lot of r.hold) {
        const share = Math.min(lot.kg, left)
        left -= share
        lot.kg -= share
      }
      r.hold = r.hold.filter((l) => l.kg > 0.01)
      if (how === 'swap') b.diesel = Math.min(BOAT.tankL, b.diesel + 8)
      else r.ice += 20
    } else
      switch (p.kind) {
        case 'jerrycan':
          b.diesel = Math.min(BOAT.tankL, b.diesel + p.l)
          break
        case 'driftwood':
          r.wood += 8
          break
        case 'broken':
          if (b.diesel < 5) return
          b.diesel -= 5
          a.help = true
          r.stats.people++
          result = 'Five litres shared · a tow in return'
          break
        case 'turtle':
          r.stats.released++
          result = 'Turtle released'
          break
        case 'dolphins':
          a.guide = r.t + 120
          result = 'Follow the dolphins'
          break
        case 'ghostnet':
          a.mesh = true
          result = 'Mesh aboard · mend at camp'
          break
        case 'teaboat':
          act.eat(r)
          break
        default:
          a.news = r.t + 1440
          result = 'Fleet report · storm watch for a day'
      }
    r.taken.push(p.id)
    this.scan()
    this.save()
    this.open('')
    this.say(result)
  }
  step(dt: number, i: Input) {
    const r = this.run,
      b = r.boat,
      m = r.move,
      n = r.net
    this.clock += dt
    if (this.clock >= this.until) this.message = ''
    if (r.camp) {
      act.pass(r, dt)
      walk(this.world, r.camp, dt, i.axis, i.turn)
      return
    }
    if (r.sort) {
      if (r.sort.turtle) {
        this.free = i.action ? this.free + dt : 0
        if (this.free >= 2) {
          r.sort.turtle = false
          r.stats.released++
          this.free = 0
          this.save()
          this.open('sort')
        }
      }
      return
    }
    if (Math.floor(this.clock * 3) !== Math.floor((this.clock - dt) * 3)) this.scan()
    if (!r.track.length || distance(r.track.at(-1)!, b) > 60) {
      r.track.push({ x: b.x, z: b.z })
      if (r.track.length > 1000) r.track.shift()
    }
    if (i.axis && (!n || n.phase === 'shoot')) m.fast = false
    const a = r.rig,
      wind = this.sky.wind(r.t)
    if (r.trip) perform(this, dt, i.action)
    const waiting = i.wait && (m.fast || this.dead) && (!n || n.phase === 'soak')
    if (!waiting) {
      this.wait = 0
      this.limit = 0
    } else if (!this.limit) {
      this.limit = this.sky.tideNext(r.t).at
      this.wait = 0
    }
    if (waiting) this.wait += dt
    const advance = this.wait > 0.4 && r.t < this.limit ? dt * 10 : dt
    const before = this.sky.light(r.t),
      warned = this.wait > 0 && this.warning
    act.pass(r, advance)
    if (a.lamp) {
      if (!this.night) {
        a.lamp = false
        a.lit = 0
      } else {
        a.lit += advance
        if (r.gear.lamp < 2) b.diesel = Math.max(0, b.diesel - (advance * BOAT.lampLperH) / 60)
        if (a.lit >= FISH.lampFullMin) this.limit = r.t
      }
    }
    if (this.pickup) this.limit = r.t
    if (this.wait && !warned && this.warning) this.limit = r.t
    if (this.wait && before === 'night' && this.sky.light(r.t) !== before) this.limit = r.t
    if (this.dead) {
      if (!a.rescue) a.rescue = r.t + rescueIn(r.seed, r.t, { offKm: this.world.coast(b.x, b.z) / 100 })
      if (a.drying > 0) {
        a.drying -= advance
        if (a.drying <= 0) b.engine = 'ok'
      }
      if (a.sail) {
        a.trim += i.trim * advance * 0.8
        if (wind.kmh > SAIL.tear) {
          a.torn = true
          a.sail = false
          this.say('Sail torn')
        }
      }
      if (r.t >= a.rescue && (!a.sail || waiting) && !i.row) {
        const port = this.world.ports(b.x, b.z)[0],
          money = r.money,
          debt = r.dadon
        const fee = act.towed(r, port)
        if (a.help) {
          r.money = money
          r.dadon = debt
          this.say('A tow returned')
          a.help = false
        } else this.say('Tow to ' + port.en + ' · Tk ' + fee)
        this.anchor()
        this.scan()
        this.save()
      }
    } else {
      a.sail = false
      a.flag = false
      a.rescue = 0
    }
    if (n) {
      if (n.phase === 'shoot') {
        lay(n, b)
        if (n.length >= GEAR.net.steps[r.gear.net].m + r.rig.bonus) this.begin()
      } else if (n.phase === 'soak') {
        n.soak += advance
        if (n.soak >= FISH.soakFullMin) this.limit = r.t
      } else if (pull(n, dt, i.action, r.strength, !!r.trip?.people)) {
        this.finish(n)
        return
      }
    }
    m.cruise = this.cruise && !r.rig.horn
    seaStep(r, this.world, this.sky, dt, i.bail)
    if (twist(r, 'swell') && r.weather.height > 0.6) r.move.v *= 1 - dt * 0.13
    this.checkpoint()
    if (r.weather.blocked && i.axis > 0) {
      this.anchor()
      this.say('Breakers · wait for the lull')
    }
    if (r.weather.drogue) {
      i.axis = 0
      this.cruise = false
      i.turn = 0
    }
    if (i.row && this.dead) m.fast = false
    const manual =
      this.dead && !r.weather.drogue
        ? i.row
          ? BOAT.row * (r.strength ? 1 : 0.5)
          : a.sail
            ? sailSpeed(wind, b.ry, a.trim)
            : 0
        : 0
    const power = b.diesel > 0 && b.engine === 'ok' ? GEAR.engine.steps[r.gear.engine].v : 0
    const distanceM = drive(
      b,
      m,
      this.world,
      this.sky,
      r.t,
      dt,
      i.turn * (r.job.towing ? WORK.towTurn : 1),
      (this.cruise || n?.phase === 'shoot') && i.axis >= 0 ? 1 : i.axis,
      holdKg(r) / this.cap,
      power * (r.job.towing ? WORK.towSpeed : 1) * (r.weather.slam > 0 ? 0.5 : 1),
      manual,
      this.dead || r.weather.drogue ? (wind.kmh / 0.6) * SAIL.drift * (r.weather.drogue ? 0.25 : 1) : 0,
    )
    act.move(r, distanceM, this.dead ? (i.row ? 'row' : 'sail') : 'engine', m.v > 10)
    const snagged = a.foul > 0
    encounters(r, this.obstacles, dt, i.action)
    if (snagged && !a.foul) {
      this.say('Net cut free · Tk 300 added to debt')
      this.save()
    }
    if (a.foul) {
      this.anchor()
      this.say('Fouled · hold to cut free', 0.3)
    }
    if (b.hull <= 0 || b.water >= 1) this.lose()
  }
}
