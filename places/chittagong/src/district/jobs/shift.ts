import { signalOffer } from './generator'
import { waterStart, waterside } from '../sim/waterside'
import { craneStart, dispatch, lift, sail } from '../sim/cranes'
import { Traffic } from '../sim/traffic'
import { prepare, work, shop, freeRide } from '../sim/industry'
import type { Host } from '../../district'
import { type Player, move, drive, warp, player } from '../sim/motion'
import { type Point, type World, type Region, nearest, metres } from '../world/types'
import { type Job, type Run, type Site, type Stage } from './types'
import { act, newRun, offersFor, toolAdds, clockOf } from './run'
import * as lash from '../sim/lash'
import { TITLE, STAGE } from '../ui/text.en'
import { MOVE, SHIFT, CARE, ROADWORK } from '../tuning'
import { tideLevel } from './clock'

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export type Result = { moves: number; people: number; tonnes: number; rehandles: number; result: number }
const clean = () => ({ moves: 0, people: 0, tonnes: 0, rehandles: 0, result: 1 })
export class Shift {
  traffic = new Traffic()
  deckHeight = new Map<string, number>()
  r = newRun({ seed: 'port', season: 'spring' })
  p = player()
  offers: Job[] = []
  page = ''
  note = ''
  till = 0
  tally = clean()
  aim: Point | null = null
  hint = ''
  target = ''
  dirty = true
  selected = 0
  action = ''
  nav = 0
  constructor(
    readonly h: Host,
    readonly w: World,
    readonly sites: Site[],
    readonly routes: any,
  ) {}
  get i() {
    return this.h.input
  }
  get s() {
    return this.r.job?.stages[this.r.stage]
  }
  get level() {
    return tideLevel(this.h.clock.now(), this.h.clock.tidePhase())
  }
  get slow() {
    return this.r.needs.energy <= 0 ? 1 - CARE.tiredSlow : 1
  }
  get berth() {
    return this.w.port.berths.find((b) => b.id === this.r.job?.p.berth)!
  }
  say(msg: string, seconds = 3) {
    this.note = msg
    this.till = this.r.min + seconds
    this.dirty = true
  }
  sync() {
    const { wallet, needs } = this.h,
      d = this.r.money - wallet.money()
    if (d > 0) wallet.add(d, this.note || 'Shift')
    if (d < 0) wallet.spend(-d, this.note || 'Port')
    needs.set(this.r.needs)
  }
  checkpoint() {
    this.sync()
    this.dirty = true
    this.h.events.emit('district:ready', { stage: this.r.stage })
  }
  command(k: string) {
    this.action = k
    this.dirty = true
  }
  pressed(k: string) {
    return this.action === k || this.i.pressed(k)
  }
  interrupted?: {
    p: Player
    tally: Result
    job: Pick<Run, 'job' | 'stage' | 'stageProgress' | 'jobClockS' | 'sim' | 'aboard' | 'siteId'>
  }
  alert?: Job
  signal(number: number, alert: number) {
    const r = this.r
    if (r.job?.type === 'signal') {
      const stage = r.job.stages.find((s) => s.kind === 'storm')!
      Object.assign(stage.p, { signal: number, alert })
      if (this.s === stage && alert >= 4) {
        r.sim.alert = 4
        r.sim.to4 = r.sim.t
      }
    } else {
      if (r.job) {
        const { job, stage, stageProgress, jobClockS, sim, aboard, siteId } = r
        this.interrupted = {
          p: { ...this.p },
          tally: this.tally,
          job: { job, stage, stageProgress, jobClockS, sim, aboard, siteId },
        }
        Object.assign(r, { job: null, sim: null, aboard: {}, stage: 0, stageProgress: 0, jobClockS: 0 })
      }
      warp(this.p, ...this.w.place('gate').road)
      this.p.cargo = false
      r.siteId = this.w.place('gate').id
      this.alert = signalOffer(this.sites, r, number, alert)
      this.board()
    }
    this.checkpoint()
  }
  board() {
    const r = this.r
    r.siteId = nearest(this.w, this.p).id
    this.offers = this.alert ? [this.alert] : offersFor(this.sites, r)
    for (const j of this.offers)
      if (j.type === 'deliver') {
        const a = this.w.place(j.p.term).id,
          b = j.stages.find((v) => v.kind === 'drive')!.site
        const path = this.routes.road[Math.min(a, b) + '-' + Math.max(a, b)]
        let length = 0
        for (let i = 1; i < path.length; i++)
          length += metres(this.w, { x: path[i - 1][0], z: path[i - 1][1] }, { x: path[i][0], z: path[i][1] })
        j.p.km = (length / 1000).toFixed(1)
      }
    this.page = 'board'
    this.selected = 0
    this.dirty = true
  }
  menu() {
    const r = this.r
    if (shop(this)) return
    if (this.alert && this.page === 'board' && !this.pressed('act') && !this.pressed('enter')) return
    if (this.pressed('close')) {
      this.page = ''
      return
    }
    if (this.page === 'board') {
      if (this.pressed('board')) {
        this.page = ''
        this.dirty = true
        return
      }
      if (this.pressed('down') || this.pressed('up')) {
        this.selected =
          (this.selected + this.offers.length + (this.pressed('down') ? 1 : -1)) % this.offers.length
        this.dirty = true
      }
      if (this.pressed('rest')) {
        act.reroll(r)
        this.board()
        return
      }
      for (let j = 0; j < this.offers.length; j++)
        if (this.pressed(String(j + 1))) {
          this.selected = j
          this.dirty = true
        }
      if (this.pressed('act') || this.pressed('enter')) {
        act.take(r, this.offers[this.selected])
        this.alert = undefined
        this.page = ''
        this.tally = clean()
        this.begin()
      }
    } else if (this.page === 'paid' && (this.pressed('act') || this.pressed('board'))) {
      if (r.job) this.page = ''
      else this.board()
    }
  }
  begin() {
    const s = this.s!,
      r = this.r,
      j = r.job!,
      p = this.p,
      b = this.berth
    this.aim = null
    this.hint = ''
    this.target = ''
    this.note = ''
    if (s.kind === 'go' && j.type === 'rail' && !s.p.onQuay) {
      const [ix, iz] = this.w.port.terminals[0].inland
      s.x += ix * 22
      s.z += iz * 22
      s.p.onQuay = true
    }
    if (s.kind === 'go') {
      this.aim = s
      this.target = STAGE.go(s)
    }
    prepare(this, s)
    craneStart(this)
    waterStart(this)
    if (s.kind === 'lash') {
      r.sim = lash.newDeck({
        seed: j.id,
        heat: j.heat,
        gang: r.aboard.gang,
        rain: j.twists.includes('rain'),
        night: clockOf(r).night,
        lamp: !!r.tools.headlamp,
        gloves: toolAdds(r, 'gloves'),
      })
      Object.assign(r.sim, { cursor: 0, auto: false })
      p.mode = 'deck'
      Object.assign(p, { berth: b.id })
      this.onDeck()
    }
    if (s.kind === 'haul') {
      const pt = this.pickup()
      warp(p, pt.x, pt.z, 'truck')
      p.angle = p.trailer = Math.atan2(...b.dir)
      p.cargo = false
      r.sim = { dwell: 0 }
      this.haulAim()
    }
    this.checkpoint()
  }
  pickup() {
    const b = this.berth
    return { x: (b.a[0] + b.b[0]) / 2 - b.out[0] * 17, z: (b.a[1] + b.b[1]) / 2 - b.out[1] * 17 }
  }
  drop() {
    const b = this.w.port.blocks.find((k) => k.id === this.r.job!.p.block)!
    return { x: b.a[0] + b.dir[0] * 8 - b.across[0] * 5, z: b.a[1] + b.dir[1] * 8 - b.across[1] * 5 }
  }
  haulAim() {
    this.aim = this.p.cargo ? this.drop() : this.pickup()
    this.target = this.p.cargo ? 'Block ' + this.s!.p.block : 'Quay crane'
  }
  next() {
    if (act.stageDone(this.r) === 'done') this.finish(true)
    else this.begin()
  }
  finish(ok: boolean, harm = false) {
    const r = this.r,
      j = r.job!,
      title = TITLE[j.type](j),
      p = this.p
    if (p.mode === 'lighter') {
      warp(p, ...this.w.place('banglabazar').road)
    }
    if (p.mode === 'deck' || p.mode === 'hook') {
      const a = this.pickup()
      warp(p, a.x, a.z)
    }
    p.mode = 'foot'
    p.cargo = false
    p.speed = 0
    this.aim = null
    this.hint = ''
    this.page = 'paid'
    this.target = ''
    const before = r.punches
    if (ok) {
      const { pay, score, ticket, late } = act.complete(r, this.tally)
      this.note = `${title} · ${pay} taka · +${score} points${late ? ' · Late, half pay' : ''}${ticket ? ' · Won ' + ticket + ' ticket' : ''}`
      try {
        this.h.storage.setItem('ctg-port.logbook', JSON.stringify(r.logbook))
      } catch {}
      this.sync()
      this.h.events.emit('job:done', { title, pay, score })
    } else {
      act.fail(r, { harm })
      this.note = `${title} · Shift stopped${r.punches > before ? ' · Pass punched' : ''}`
      this.h.events.emit('job:failed', { title, pay: 0, score: 0 })
    }
    if (this.interrupted) {
      const waiting = this.interrupted
      this.interrupted = undefined
      Object.assign(r, waiting.job)
      Object.assign(p, waiting.p)
      this.tally = waiting.tally
      this.hint = ''
      this.aim = null
      this.target = ''
    }
    this.checkpoint()
    if (r.punches > before) this.punch()
  }
  punch() {
    this.h.events.emit('pass:punched', this.r.punches)
    if (!this.r.over) this.say('Pass punched · ' + this.r.punches + ' / 3')
    if (this.r.over) this.h.events.emit('pass:taken')
  }
  onDeck() {
    const b = this.berth,
      d = this.r.sim,
      off = (b.kind === 'geared' ? 15 : 16.25) + (d.me.i - (d.across - 1) / 2) * 2.5,
      along = b.kind === 'geared' ? 47.75 - d.me.bay * 26.5 - 7.6 : 42.429 - d.me.bay * 15.714 - 7.6
    warp(
      this.p,
      (b.a[0] + b.b[0]) / 2 + b.dir[0] * along + b.out[0] * off,
      (b.a[1] + b.b[1]) / 2 + b.dir[1] * along + b.out[1] * off,
      'deck',
    )
  }
  deck(dt: number) {
    const d = this.r.sim,
      me = d.me,
      n = d.across * d.bays
    let k = d.cursor
    if (this.pressed('left')) k--
    if (this.pressed('right')) k++
    if (this.pressed('up')) k -= d.across
    if (this.pressed('down')) k += d.across
    if (this.action.startsWith('cell')) k = Number(this.action.slice(4))
    d.cursor = (k + n) % n
    if (this.pressed('second')) d.auto = !d.auto
    if (!me.on) {
      const closed = (i: number) => !d.stacks[Math.floor(i / d.across)][i % d.across].open
      if (d.auto) {
        const q = d.stacks.flat().findIndex((v: any) => !v.open)
        if (q >= 0) d.cursor = q
      }
      if (this.pressed('act') || this.action.startsWith('cell') || d.auto) {
        if (closed(d.cursor)) {
          lash.openAt(d, me, Math.floor(d.cursor / d.across), d.cursor % d.across)
          this.onDeck()
        } else if (me.i !== -1) {
          me.i = -1
          this.onDeck()
        }
      } else if (this.pressed('clear')) {
        me.i = -1
        this.onDeck()
      }
    }
    dispatch(this)
    lash.advance(d, dt)
    if (this.s?.p.first && d.stats.opened >= d.across) {
      this.tally.moves = d.stats.lifts
      this.next()
      return
    }
    if (d.over) {
      this.tally.moves += d.stats.lifts
      this.tally.result *= lash.result(d)
      this.next()
    }
  }
  transfer(dt: number, s: Stage) {
    this.r.stageProgress += dt
    if (this.r.stageProgress >= SHIFT.transferS) {
      const b = this.berth
      warp(this.p, s.x - (b?.out[0] ?? 0) * 9, s.z - (b?.out[1] ?? 0) * 9)
      this.next()
    }
  }
  step(dt: number, region: Region) {
    const { r, p, h } = this
    r.money = h.wallet.money()
    r.min = h.clock.now()
    r.phase = h.clock.tidePhase()
    Object.assign(r.needs, h.needs.get())
    p.px = p.x
    p.pz = p.z
    if (this.action || this.i.pressed('act')) this.dirty = true
    const due = act.time(r, dt, !!r.job || p.speed > 0)
    if (due) {
      this.say('Dues paid · ' + due.paid + ' taka')
      this.sync()
      if ('short' in due) {
        this.say('Dues short · Pass punched')
        this.punch()
        if (r.over) return
      }
    }
    this.play(dt, region)
    if (!this.page && ['truck', 'foot', 'bike'].includes(p.mode)) this.traffic.tick(this, region, dt)
    this.action = ''
    this.sync()
  }
  play(dt: number, region: Region) {
    const { r, p, h } = this,
      s = this.s
    if (this.pressed('quit') && r.job) {
      this.finish(false)
      return
    }
    if (this.alert) {
      this.menu()
      return
    }
    if (this.pressed('chart')) {
      this.page = this.page === 'chart' ? '' : 'chart'
      this.dirty = true
      return
    }
    if (this.page) {
      this.menu()
      return
    }
    if (!s && this.pressed('stall')) {
      this.page = 'stall'
      this.dirty = true
      return
    }
    if (waterside(this, dt)) return
    if (s?.kind === 'hook') {
      lift(this, dt)
      return
    }
    if (s?.kind === 'sail') {
      sail(this, dt)
      return
    }
    if (
      s?.kind === 'stack' ||
      s?.kind === 'reverse' ||
      s?.kind === 'drive' ||
      s?.kind === 'gate' ||
      s?.kind === 'board' ||
      s?.kind === 'cross'
    ) {
      work(this, region, dt, s)
      return
    }
    if (!s && p.mode === 'sampan' && (this.pressed('board') || this.pressed('act'))) {
      warp(p, ...this.w.place('sadarghat').road)
    }
    if (!s && freeRide(this, region, dt)) return
    if (!s && (this.pressed('board') || this.pressed('act'))) {
      this.board()
      return
    }
    if (!s || s.kind === 'go') {
      if (
        !(s && distance(p, s) < s.radiusM) &&
        region.edge(p.x, p.z, this.level) > 1 &&
        Number(region.road(p.x, p.z)[0]) > 0
      ) {
        let found = false
        for (let radius = 2; radius <= 128 && !found; radius += 2)
          for (let a = 0; a < 16; a++) {
            const x = p.x + Math.cos((a * Math.PI) / 8) * radius,
              z = p.z + Math.sin((a * Math.PI) / 8) * radius
            if (region.edge(x, z, this.level) < -2) {
              warp(p, x, z)
              found = true
              break
            }
          }
        if (found) {
          if (s) this.finish(false)
          else this.say('Tide rising · Back on dry ground')
          return
        }
      }
      if (this.pressed('bike')) {
        p.mode = p.mode === 'bike' ? 'foot' : 'bike'
        this.dirty = true
      }
      const motor = p.mode === 'bike' && r.tools.bike === 2
      if (motor)
        r.needs.fuel = Math.max(0, r.needs.fuel - (p.speed * dt) / (ROADWORK.tankL * ROADWORK.litreM))
      move(
        h,
        this.w,
        region,
        p,
        this.level,
        dt,
        this.slow * (p.mode === 'bike' ? (motor && !r.needs.fuel ? 0.27 : toolAdds(r, 'bike') || 1) : 1),
      )
      if (s) {
        this.aim = s
        this.target = STAGE.go(s)
        if (distance(p, s) < s.radiusM) {
          r.siteId = s.site
          this.next()
        } else if (this.pressed('bus')) {
          r.job!.stages.splice(r.stage, 0, { ...s, kind: 'transfer', p: { ...s.p, cut: 'bus' } })
          this.begin()
        }
      }
      return
    }
    if (s.kind === 'transfer') this.transfer(dt, s)
    if (s.kind === 'lash') this.deck(dt * this.slow)
    if (s.kind === 'haul') {
      this.haulAim()
      drive(h, this.w, region, p, this.level, dt, this.slow)
      const here = distance(p, this.aim!) < SHIFT.truckPickupM
      this.hint = here ? 'Brake to ' + (p.cargo ? 'unload' : 'load') : 'W / S throttle · A / D steer'
      if (here && Math.abs(p.speed) < 1) {
        this.hint = p.cargo ? 'Unloading…' : 'Loading…'
        r.sim.dwell += dt
        if (r.sim.dwell > SHIFT.loadS) {
          p.cargo = !p.cargo
          r.sim.dwell = 0
          if (!p.cargo) this.tally.moves++
          this.haulAim()
          if (this.tally.moves >= s.p.n) this.next()
          else this.checkpoint()
        }
      } else r.sim.dwell = 0
    }
  }
}
