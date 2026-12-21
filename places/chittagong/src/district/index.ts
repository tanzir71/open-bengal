import type { Host, DistrictModule, Door, LonLat } from '../district'
import doors from '../doors.json'
import { View } from './render/view'
import { openWorld } from './world/world.js'
import type { World } from './world/types'
import { Shift } from './jobs/shift'
import { sitesFrom } from './jobs/sites'
import { SHIFT } from './tuning'
import { player, warp } from './sim/motion'
import { tideLevel } from './jobs/clock'
import { paint } from './ui/update'
import { hud } from './ui/hud'
export class Port implements DistrictModule {
  readonly id = 'ctg-port'
  readonly name = { en: 'Chittagong Port', bn: 'চট্টগ্রাম বন্দর' } as const
  readonly bounds = { west: 91.68, east: 91.948, north: 22.413, south: 22.136 }
  readonly doors = doors as Door[]
  stopSignal?: () => void
  host!: Host
  world!: World
  view!: View
  game!: Shift
  get p() {
    return this.game.p
  }
  dirty = true
  next = 0
  get level() {
    return tideLevel(this.host.clock.now(), this.host.clock.tidePhase())
  }
  async load(h: Host) {
    this.host = h
    this.world = (await openWorld(h.assets)) as World
    this.view = new View(h, this.world)
    const routes = await fetch(h.assets.url('ctg-port/world/routes.json')).then((r) => r.json())
    this.game = new Shift(h, this.world, sitesFrom(this.world.places, this.world.port, routes), routes)
    this.game.deckHeight = this.view.deckHeight
    this.stopSignal = h.events.on('storm:signal', (v) => {
      const data = v as { signal: number; alert: number }
      if (data?.signal >= 3 && data.signal <= 10 && data.alert >= 1 && data.alert <= 4)
        this.game.signal(data.signal, data.alert)
    })
    h.uiRoot.onclick = (e) => {
      const a = (e.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key
      if (a) this.game.command(a)
    }
    await this.view.start(this.p, this.level)
    h.events.emit('district:ready')
  }
  contains(at: LonLat) {
    const [x, z] = this.world.geo.toGame(at.lon, at.lat)
    return x >= 0 && z >= 0 && x <= 9216 && z <= 10240
  }
  enter(at: LonLat, from: string) {
    if (from !== 'start') {
      const [x, z] = this.world.geo.toGame(at.lon, at.lat)
      this.atExit = true
      warp(this.p, x, z, this.p.mode)
      void this.view.rebuild(this.p, this.level, 50)
    }
    this.dirty = true
  }
  step(dt: number) {
    if (this.view.busy && Math.hypot(this.p.x - this.view.centre.x, this.p.z - this.view.centre.z) > 80)
      return
    this.game.step(dt, this.view.region)
    if (!this.atExit) {
      for (const door of this.doors) {
        if (Math.hypot(door.game[0] - this.p.x, door.game[1] - this.p.z) < 12) {
          this.atExit = true
          this.host.events.emit('district:leave', { door, at: this.leave() })
          break
        }
      }
    } else if (this.doors.every((d) => Math.hypot(d.game[0] - this.p.x, d.game[1] - this.p.z) > 20))
      this.atExit = false
  }
  render(a: number) {
    const h = this.host,
      t = h.clock.now()
    if (t >= this.next || this.dirty || this.game.dirty) {
      this.dirty = false
      this.game.dirty = false
      this.next = t + SHIFT.hudS
      const html = hud(this.game)
      if (html !== this.previous) {
        this.previous = html
        paint(h.uiRoot, html)
      }
    }
    this.view.update(this.game)
    return this.view.draw(this.p, a, t, this.level)
  }
  leave() {
    const [lon, lat] = this.world.geo.toLonLat(this.p.x, this.p.z)
    return { lon, lat }
  }
  atExit = false
  previous = ''
  save() {
    return {
      safePose: this.leave(),
      player: { ...this.p },
      run: this.game.r,
      tally: this.game.tally,
      alert: this.game.alert,
      interrupted: this.game.interrupted,
    }
  }

  restore(data: unknown) {
    const d = data as ReturnType<Port['save']>
    this.game.r = d.run
    if (d.run.job?.type === 'deliver' && !d.run.job.p.term)
      d.run.job.p.term = this.world.port.blocks.find((b) => b.id === d.run.job!.p.block)?.term
    this.game.page = ''
    this.game.action = ''
    this.game.note = ''
    this.game.aim = null
    this.game.hint = ''
    Object.assign(this.p, player(), d.player ?? { who: d.run.who === 'woman' ? 'docker_woman' : 'docker' })
    this.game.tally = d.tally ?? { moves: 0, people: 0, tonnes: 0, rehandles: 0, result: 1 }
    this.game.alert = d.alert
    this.game.interrupted = d.interrupted
    if (d.alert) this.game.board()
    this.game.dirty = true
    this.game.till = 0
    this.game.target = ''
    this.game.traffic.cars.length = 0
    this.game.traffic.centre.x = -1000
    this.atExit = false
    void this.view.dress(this.p)
    this.dirty = true
  }
  dispose() {
    this.stopSignal?.()
    this.host.uiRoot.onclick = null
    this.view.dispose()
    this.host.uiRoot.replaceChildren()
  }
}
