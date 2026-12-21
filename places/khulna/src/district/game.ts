import type { DistrictModule, Host, LonLat, Door } from '../district'
import { type Place, type World, type Point, openWorld } from './world/world'
import { act, newFarm, passTime, cropState, type Farm, type Bed } from './farm/farm'
import { Walker } from './sim/walk'
import { View } from './render/view'
import { Hud } from './ui/hud'
import { label } from './ui/kit'
import { BED, CLOCK, CROPS, SEED, VIEW, WALK } from './tuning'
import { makeSaves } from './jobs/save'
import { newRun, type Run } from './jobs/run'
import { Evening } from './farm/evening'
import { Work } from './jobs/work'
import { bindWallet } from './jobs/wallet'
import { Travel } from './sim/travel'
import { CARE } from './tuning'
import { River } from './sim/river'
import { HomeSkills } from './farm/skills'
import { Bridge } from './host-bridge'
export class Game implements DistrictModule {
  readonly id = 'khulna' as const
  readonly name = { en: 'Khulna', bn: 'খুলনা' } as const
  bounds = { west: 89.2, east: 89.7, north: 23.02, south: 22.28 }
  doors: Door[] = []
  host!: Host
  world!: World
  run!: Run
  evening = new Evening(this)
  get farm(): Farm {
    return this.run.farm
  }
  get score() {
    return this.run.score
  }
  set score(n: number) {
    this.run.score = n
  }
  get streak() {
    return this.run.streak
  }
  home!: Place['home']
  place!: Place
  hud!: Hud
  skills = new HomeSkills(this)
  bridge = new Bridge(this)
  river = new River(this)
  work = new Work(this)
  travel = new Travel(this)
  p = new Walker()
  view = new View(this)
  tankL = 0
  who = 'woman'
  seed = 'jonaki-4821'
  water = 0
  source = 'pond'
  clock = 0
  panel = ''
  message = ''
  noticeS = 0
  ambience = 0
  today = innerWidth > 900 && innerHeight > 610
  bed?: Bed
  target?: Point
  destination = ''
  a = 'Today'
  b = 'Store'
  nextUi = 0
  structures: { at: Point; w: number; d: number }[] = []
  async load(host: Host) {
    this.host = host
    this.world = await openWorld(host.assets.url('khulna/world/'))
    this.place = this.world.place('sahas')
    const h = (this.home = this.place.home)
    this.structures = [h.house, h.kitchen, h.coop, h.duckhouse]
    this.p.warp([h.house.at[0], h.house.at[1] + h.house.d / 2 + 1])
    this.clock = Math.floor(host.clock.now())
    this.run = newRun({
      seed: this.seed,
      home: this.place,
      cards: makeSaves(host.storage).cards(),
      season: host.clock.season?.() || 'monsoon',
      who: this.who,
    })
    this.farm.hens.waiting = 3
    this.farm.ducks.waiting = 4
    const crop = this.farm.beds[1].crop!
    crop.age = crop.nextAt
    this.guide(this.farm.beds[1].at, 'Pick ' + label(crop.k).toLowerCase())
    bindWallet(this.run, host.wallet)
    this.travel.routes = await (await fetch(host.assets.url('khulna/world/routes.json'))).json()
    this.river.routes = await (await fetch(host.assets.url('khulna/world/rivers.json'))).json()
    this.farm.minute = this.run.minute = this.clock % 1440
    this.hud = new Hud(this)
    await Promise.all([this.bridge.init(), this.view.init()])
    host.events.emit('district:ready')
  }
  enter(at: LonLat, from: string) {
    this.bridge.enter(at, from)
    this.hud.draw()
  }
  contains(at: LonLat) {
    return this.bridge.contains(at)
  }
  save() {
    const { p, water, source, run, who, seed, target, destination } = this
    const [lon, lat] = this.world.geo.toLonLat(p.x, p.z)
    return {
      tankL: this.tankL,
      today: this.today,
      skills: this.skills.save(),
      safePose: { lon, lat },
      bridge: { leftAt: this.bridge.leftAt, barredUntil: this.bridge.barredUntil },
      boat: this.river.boat,
      p,
      water,
      source,
      run,
      who,
      seed,
      target,
      destination,
      work: this.work.save(),
      travel: this.travel.save(),
      evening: this.evening.save(),
    }
  }
  restore(data: unknown) {
    const {
      p,
      evening,
      work,
      travel,
      boat,
      bridge,
      skills,
      safePose,
      tankL = 0,
      run,
      water,
      source,
      who,
      seed,
      target,
      destination,
      today,
    } = data as ReturnType<Game['save']>
    Object.assign(this.bridge, bridge)
    this.river.boat = !!boat
    Object.assign(this, { tankL, run, water, source, who, seed, target, destination, today })
    Object.assign(this.skills, skills)
    Object.assign(this.evening, evening)
    Object.assign(this.p, p)
    Object.assign(this.travel, travel)
    Object.assign(this.work, work)
    bindWallet(this.run, this.host.wallet)
    if (this.travel.riding) this.travel.load()
    this.find()
    this.view.dirty = true
  }
  async prepareView() {
    this.view.view = this.zoom()
    await this.view.rebuild()
  }
  leave() {
    return this.bridge.leave()
  }
  dispose() {
    this.view.dispose()
    this.host.uiRoot.replaceChildren()
  }
  render(alpha: number) {
    return this.view.draw(alpha)
  }
  zoom(): number {
    if (this.river.boat) return VIEW.riverM
    if (this.place.kind === 'city' && !this.work.near) return VIEW.townM
    if (this.travel.riding) return VIEW.roadM + Math.abs(this.travel.speed)
    if (this.work.round.active) return Math.max(VIEW.seineM, this.work.round.s.pond.d * 1.35)
    if (this.work.breach.active) return VIEW.bedM
    if (this.work.busy || this.skills.climb) return VIEW.climbM
    if (this.work.near) return VIEW.workM
    return this.panel === 'bed' ? VIEW.bedM : this.evening.dark ? VIEW.nightM : VIEW.homeM
  }
  note(s: string) {
    this.message = s
    this.noticeS = 3
    this.nextUi = 0
  }
  guide(p: Point, t: string) {
    this.target = p
    this.destination = t
    this.panel = ''
    this.nextUi = 0
  }
  get ghat() {
    return this.p.distance(this.home.pond.ghat) < 4
  }
  get canFill() {
    return this.ghat || (this.view.w.edge(this.p.x, this.p.z) > -1.5 && this.p.wet <= 1)
  }
  find() {
    const p = this.p
    this.place = this.world.places.reduce((a, b) =>
      Math.hypot(a.x - p.x, a.z - p.z) / a.r < Math.hypot(b.x - p.x, b.z - p.z) / b.r ? a : b,
    )
    this.bed = undefined
    let best = WALK.reachM
    for (const b of this.farm.beds) {
      const d = p.distance(b.at)
      if (d < best) {
        this.bed = b
        best = d
      }
    }
    const st = this.bed ? cropState(this.bed) : ''
    this.a =
      st === 'ready' || st === 'overgrown'
        ? 'Pick'
        : this.bed
          ? 'Bed'
          : this.canFill
            ? 'Fill kolshi'
            : 'Today'
    this.b = this.bed ? (this.water ? 'Water' : 'Inspect') : 'Store'
    this.evening.prompts()
    this.work.prompts()
    if (this.river.boat || this.river.ghat) this.a = this.river.boat ? 'Land' : 'Hire Tk 40'
    if (this.bridge.near && !this.travel.riding && !this.river.boat) this.a = 'Leave'
    this.skills.prompts()
    if (this.bridge.near && this.river.boat) this.b = 'Leave'
    if (
      this.run.tools.tank &&
      p.distance(this.home.tank) < WALK.reachM &&
      !this.skills.active &&
      !this.travel.riding
    )
      this.a = 'Rain tank'
  }
  step(dt: number) {
    const { host, farm: f, p } = this,
      input = host.input
    if (input.pressed('pause') && !this.panel) {
      this.action('pause')
      return
    }
    this.ambience -= dt
    if (this.ambience <= 0) {
      this.ambience = 2
      host.events.emit(
        'audio:mood',
        this.work.breach.active || this.work.twists.includes('rain') ? 2 : this.evening.dark ? 1 : 0,
      )
      if (this.work.market) host.events.emit('audio:cue', 'market')
      else if (this.travel.riding && !this.travel.bus) host.events.emit('audio:cue', 'chain')
      else if (this.river.boat && Math.floor(this.clock) % 19 < 2) host.events.emit('audio:cue', 'horn')
      else if (this.evening.birds) host.events.emit('audio:cue', f.ducks.out ? 'duck' : 'hen')
    }
    this.bridge.tick()
    this.noticeS -= dt
    const elapsed = Math.floor(host.clock.now()) - this.clock
    if (elapsed > 0) {
      this.clock += elapsed
      const season = host.clock.season?.() || f.season
      if (season !== f.season) this.view.dirty = true
      const day = f.day
      this.evening.advance(elapsed)
      if (f.day !== day || Math.abs(f.minute - CLOCK.sun[season][0]) < 1) this.view.dirty = true
    }
    const energy = host.needs.get().energy
    if (!this.panel)
      host.needs.set({
        energy: Math.max(0, energy - (dt / CARE.energyMin) * (this.work.twists.includes('heat') ? 2 : 1)),
      })
    if (this.river.boat && !this.panel) this.river.tick(dt)
    else if (this.travel.riding) this.travel.tick(dt)
    else if (!this.panel && !this.skills.active && !this.work.busy && !this.work.round.active)
      p.move(
        dt,
        this.view.w,
        input,
        !!this.evening.night,
        energy <= 0 ? 0.5 : this.work.herding ? WALK.herdScale : 1,
        this.structures,
      )
    else {
      p.prevX = p.x
      p.prevZ = p.z
      p.speed = 0
    }
    this.find()
    for (const k of ['today', 'chart', 'act', 'second', 'pause', 'jobs', 'release', 'lamp', 'bell'])
      if (input.pressed(k)) this.action(k)
    this.skills.tick(dt)
    this.evening.tick(dt)
    this.work.tick(dt)
    this.view.tick(dt)
    this.nextUi -= dt
    if (this.nextUi <= 0) {
      this.hud.draw()
      this.nextUi = this.skills.active || this.work.busy || this.work.holding ? 0.04 : 0.15
    }
  }
  action(key: string): void {
    const { p, farm: f, home: h, bed: b, host } = this
    this.nextUi = 0
    const [k, id] = key.split('/')
    if (k === 'close' || (k === 'pause' && this.panel)) {
      this.panel = ''
      return
    }
    if (this.skills.handle(k, id)) return
    if (k === 'act' && !this.panel && this.a === 'Rain tank') {
      const n = Math.min(1 + this.run.tools.bhar, Math.floor(this.tankL / BED.kolshiL))
      if (n > 0) {
        this.source = 'tank'
        this.water = n
        this.tankL -= n * BED.kolshiL
      }
      this.note(n ? n * BED.kolshiL + ' L · ' + this.tankL + ' L left' : 'Wait for rain')
      return
    }
    if (k === 'second' && this.river.boat && this.bridge.near && !this.panel) {
      this.bridge.action('exit', '')
      return
    }
    if (
      k === 'act' &&
      (!this.bridge.near || this.river.boat) &&
      !this.panel &&
      !this.travel.riding &&
      (this.river.boat || this.river.ghat)
    ) {
      this.river.hire()
      return
    }
    if (k === 'guide' && id === 'ghat') {
      this.guide(this.place.ghat.at, this.place.ghat.en)
      return
    }
    if (k === 'guide' && id === 'album') {
      this.guide(this.place.jonaki.at, 'Firefly card')
      return
    }
    if (this.bridge.action(k, id)) return
    if (k === 'bell') this.host.events.emit('audio:cue', this.travel.riding ? 'bell' : 'duck')
    if (k === 'ducks' || k === 'eggs') this.host.events.emit('audio:cue', k === 'ducks' ? 'duck' : 'hen')
    if (this.work.handle(k, id)) return
    if (this.evening.handle(k)) return
    if (k === 'today') {
      this.today = !this.today
      this.panel = ''
      return
    }
    if (k === 'chart') {
      this.panel = this.panel === 'chart' ? '' : 'chart'
      return
    }
    if (k === 'guide') {
      if (id === 'pond') this.guide(h.pond.ghat, 'Fill the kolshi')
      else if (id === 'home') this.guide(h.yard.at, 'Home')
      else if (id === 'board') this.guide(this.world.place('dumuria').board, 'Dumuria')
      else {
        const row = f.beds.find((q) => q.id === id)
        if (row) this.guide(row.at, row.crop ? label(row.crop.k) : 'Bed ' + id)
      }
      this.today = false
      return
    }
    if (k === 'store') {
      this.panel = 'store'
      return
    }
    if (k === 'second') {
      if (this.panel) {
        this.panel = ''
        return
      }
      if (!b) return this.action('store')
      if (this.water) return this.action('water')
      this.panel = 'bed'
      return
    }
    if (k === 'act') {
      if (this.panel) {
        this.panel = ''
        return
      }
      if (b) {
        if (this.a === 'Pick') return this.action('pick')
        this.panel = 'bed'
        return
      }
      if (this.canFill) {
        const pond =
          this.ghat ||
          (Math.abs(p.x - h.pond.at[0]) <= h.pond.w / 2 + 2 &&
            Math.abs(p.z - h.pond.at[1]) <= h.pond.d / 2 + 2)
        if (pond && f.pond.level < 0.08) return this.note('Pond too low')
        this.water = 1 + this.run.tools.bhar
        this.source = pond ? 'pond' : 'canal'
        p.pose = 0.65
        this.note(this.water * BED.kolshiL + ' L · ' + this.source)
        this.guide(f.beds[1].at, 'Water a bed')
        return
      }
      return this.action('today')
    }
    if (!b) return
    if (k === 'pick') {
      const got = act.harvest(f, b.id)
      if (!got) return
      host.events.emit('audio:cue', 'pick')
      this.score += Math.round(got.n * 10)
      this.note('Picked ' + got.n + ' ' + got.unit + ' · ' + label(got.k))
      this.guide(h.pond.ghat, 'Fill the kolshi')
    } else if (k === 'water') {
      if (!this.water) return this.guide(h.pond.ghat, 'Fill the kolshi')
      if (!act.water(f, b.id, this.source)) return this.note('Pond too low')
      host.events.emit('audio:cue', 'splash')
      this.water--
      this.note('Watered bed ' + b.id)
      this.target = undefined
    } else if (k === 'weed') {
      act.weed(f, b.id)
      this.note('Weeds cleared')
    } else if (k === 'sow') {
      if (!CROPS[id] || !(this.work.seeds > 0 ? this.work.seeds-- : host.wallet.spend(SEED.price, 'Seed')))
        return this.note('Need Tk ' + SEED.price)
      if (!act.sow(f, b.id, id)) {
        host.wallet.add(SEED.price, 'Unused seed')
        return
      }
      this.note(label(id) + ' sown')
    } else return
    p.pose = 0.65
    this.view.dirty = true
    this.panel = ''
  }
}
