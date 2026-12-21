import type { Game } from '../game'
import { act, isDark, sunrise, sunset, adults, passTime, type Event, cropState } from './farm'
import { act as job, toolAdds } from '../jobs/run'
import { newNight, stepNight, spill, type Night } from '../sim/jonaki'
import { LIMITS, TOOLS, CLOCK, FIREFLY, NIGHT, PRICE, SCORE, FOWL } from '../tuning'
import { button, body, card, title, item, time } from '../ui/kit'
export class Evening {
  night?: Night
  lamp = false
  danger = true
  flock = false
  last = 0
  before = 0
  warn = ''
  predatorS = 0
  wetS = 0
  sweep = 0
  release = false
  log: string[] = []
  report: string[] = []
  scared = false
  kite = 0
  key = ''
  flash = 0
  constructor(public g: Game) {}
  get dark() {
    return isDark(this.g.farm)
  }
  get jar() {
    return this.night?.jar
  }
  get atHome() {
    return this.g.p.distance(this.g.home.origin) < 110
  }
  get birds() {
    const { home: h, p } = this.g
    return p.distance(h.coop.at) < 4 || p.distance(h.duckhouse.at) < 4
  }
  get house() {
    const { p, home: h } = this.g
    return p.distance(h.house.at) < 6 || p.distance(h.kitchen.at) < 5
  }
  get sleep() {
    const f = this.g.farm
    return f.minute >= CLOCK.sleepFrom || f.minute < sunrise(f)
  }
  get open() {
    const f = this.g.farm
    return f.minute >= sunset(f) + FIREFLY.fromDusk || f.minute < 60
  }
  save() {
    const { g, ...rest } = this
    return rest
  }
  event(e: Event) {
    const g = this.g
    if (e.k === 'fireflies') {
      this.before = this.last
      this.last = e.n!
      g.run.stats.bestNight = Math.max(this.last, g.run.stats.bestNight)
    }
    if (
      ['jackal', 'kite', 'civet', 'fishLost', 'died', 'ready', 'gasping', 'hatched', 'neighbour'].includes(
        e.k,
      )
    ) {
      const t = (
        {
          jackal: 'Jackal took ' + e.n + ' ducks',
          kite: 'Kite took a chick',
          civet: 'Civet took a hen',
          fishLost: 'Some fish were lost',
          died: 'Lost bed ' + e.bed + ' · ' + e.why,
          ready: 'Bed ' + e.bed + ' ready',
          gasping: 'Fish at the surface',
          hatched: 'Chicks hatched',
          neighbour: 'Neighbour watered the beds',
        } as Record<string, string>
      )[e.k]
      this.log.push(t)
      g.note(t)
      g.view.dirty = true
    }
  }
  advance(n: number, away = false) {
    const { farm: f, host, run } = this.g,
      season = host.clock.season?.() || f.season,
      old = f.day,
      m = f.minute
    if (season !== f.season) this.g.view.dirty = true
    for (const e of passTime(f, n, {
      season,
      rain: this.g.work.twists.includes('rain'),
      safe: !this.danger || this.scared || away || this.predatorS < LIMITS.warnS,
      nearCoop: true,
      away,
    }))
      this.event(e)
    if (run.tools.tank && ((season === 'monsoon' && old !== f.day) || this.g.work.twists.includes('rain')))
      this.g.tankL = TOOLS.tank.adds[run.tools.tank - 1]
    run.day = run.stats.days = f.day
    run.minute = f.minute
    if (
      old !== f.day ||
      (m < sunrise(f) && f.minute >= sunrise(f)) ||
      (m <= sunset(f) && f.minute > sunset(f))
    ) {
      this.g.view.dirty = true
      this.scared = false
    }
  }
  skip(sleep: boolean) {
    const g = this.g,
      f = g.farm
    const to = sleep ? sunrise(f) : sunset(f) + 30
    const minutes = (to - f.minute + 1440) % 1440
    if (!minutes) return
    g.host.clock.advance?.(minutes)
    this.advance(minutes)
    g.clock = Math.floor(g.host.clock.now())
    g.view.dirty = true
    g.panel = ''
    g.today = false
    if (sleep) {
      this.report = [
        'Day ' + (f.day + 1) + ' · ' + time(f.minute),
        f.ducks.waiting + f.hens.waiting + ' eggs waiting',
        f.beds.filter((b) => cropState(b) === 'ready').length + ' beds ready',
        this.last + ' fireflies last night',
        ...this.log.slice(-6),
      ]
      this.log = []
      this.night = undefined
      this.lamp = false
      g.host.needs.set({ energy: 1 })
      g.panel = 'report'
    } else g.guide(f.patches[2].at, 'Field corner')
    g.host.events.emit('host:save')
  }
  begin() {
    const g = this.g,
      f = g.farm,
      pl = g.place
    const here = pl.home && this.atHome
    const corners = here
      ? f.patches
      : [{ at: pl.jonaki.at, r: 7, kind: pl.jonaki.pattern === 'tree' ? 'tree' : 'field' }]
    this.night = newNight({
      seed: g.seed + ':' + f.day,
      corners,
      beds: here ? f.beds : pl.field?.beds || [],
      density: here ? f.patches.map((c) => adults(f, c)) : 9,
      capacity: NIGHT.jar + toolAdds(g.run, 'jar'),
      pattern: pl.jonaki.pattern,
      card: pl.jonaki.at,
      sessionS: 620,
    })
    this.night.redShade = !!g.run.tools.lamp
    this.key = pl.key
  }
  tick(dt: number) {
    const g = this.g,
      { p, farm: f, host, home: h } = g
    if (g.travel.riding && g.travel.motor && this.night)
      for (const fly of this.night.flies) if (Math.hypot(fly.x - p.x, fly.z - p.z) < 30) fly.dark = 5
    if (this.flock && g.bed && f.ducks.out && !g.bed.ducked) act.graze(f, [g.bed.id])
    this.warn = ''
    if (this.danger && !this.scared && f.minute > sunset(f) && (f.ducks.out || !f.hens.shut)) {
      this.predatorS += dt
      this.warn = f.ducks.out ? 'Jackal · pen ducks before midnight' : 'Civet · shut coop before midnight'
      if (this.lamp && p.distance(h.duckhouse.at) < 12) {
        this.scared = true
        g.note('Predator fled')
      }
    } else this.predatorS = 0
    if (f.pond.gasping > 0) this.warn = 'Fish gasping · beat water at pond'
    if (
      this.danger &&
      !this.dark &&
      f.hens.chicks.some((c) => c.n > 0) &&
      p.distance(h.coop.at) > FOWL.shooM
    ) {
      if (this.kite > 0) {
        this.kite -= dt
        this.warn = 'Kite · clap near coop'
        if (this.kite <= 0) {
          f.hens.chicks.find((c) => c.n > 0)!.n--
          this.event({ k: 'kite' })
        }
      } else if (f.minute % 60 === 20 && this.flash !== f.minute) {
        this.kite = 6
        this.flash = f.minute
      }
    } else this.kite = 0
    if (!this.open) {
      this.night = undefined
      this.lamp = false
      return
    }
    if (!this.night || (this.key !== g.place.key && g.work.stage?.kind !== 'jonaki')) this.begin()
    const s = this.night
    if (!s) return
    this.sweep -= dt
    if (s.jar.n) {
      if (p.wet > 0) this.warn = 'Deep water opens the jar'
      if (p.wet > 1) {
        this.wetS += dt
        if (this.wetS >= NIGHT.spillWarningS) {
          spill(s)
          g.note('The fireflies flew out')
        }
      } else this.wetS = 0
    } else this.wetS = 0
    const sweep =
      this.sweep <= 0 &&
      !g.skills.active &&
      !g.travel.riding &&
      !g.river.boat &&
      host.input.held('act') &&
      !g.panel &&
      p.wet <= 1
    s.slow = host.options?.slow
    const prior = s.tired
    const ev = stepNight(s, dt, {
      x: p.x,
      z: p.z,
      speed: p.speed,
      lamp: this.lamp,
      sweep,
      release: this.release,
      still: p.speed < 0.04,
    })
    this.release = false
    if (sweep) {
      this.sweep = NIGHT.sweepS
      p.pose = 0.65
    }
    if (ev.caught) host.events.emit('audio:cue', 'catch')
    if (ev.caught && this.atHome) {
      const bed = f.beds
        .filter((b) => b.crop && !b.crop.gone)
        .sort((a, b) => p.distance(a.at) - p.distance(b.at))[0]
      if (bed) g.guide(bed.at, 'R · Let go')
    }
    if (ev.released) {
      if (this.atHome && this.key === 'sahas')
        act.release(f, [p.x, p.z], ev.released - (s.tired - prior) * 0.5)
      g.score += ev.released * SCORE.perFirefly
      g.run.stats.flies += ev.released
      g.note(ev.released + ' released')
      g.target = undefined
    }
    if (ev.card && !g.run.cards.includes(this.key)) {
      job.card(g.run, this.key)
      host.events.emit('card:new', { place: this.key, pattern: s.pattern })
      g.panel = 'card'
    }
    if (!p.wet && s.jar.n && s.t - s.jar.since[0] > NIGHT.tiredS) this.warn = 'Tired fireflies · R at a bed'
  }
  prompts() {
    const g = this.g
    if (this.house) g.a = 'House'
    else if (this.birds) g.a = 'Birds'
    else if (this.night && !g.bed && !g.ghat) g.a = 'Sweep'
    if (this.jar?.n) g.b = 'Let go'
  }
  handle(k: string) {
    const g = this.g,
      { farm: f, home: h, host } = g
    if (k === 'act' && !g.panel) {
      if (this.house) k = 'house'
      else if (this.birds) k = 'birds'
      else if (g.a === 'Sweep') return true
    }
    if (k === 'second' && !g.panel && this.jar?.n) k = 'release'
    const pay = (n: number, why: string) => host.wallet.spend(n, why)
    switch (k) {
      case 'pause':
        host.events.emit('host:pause')
        break
      case 'lamp':
        this.lamp = !this.lamp
        break
      case 'release':
        if (this.jar?.n) {
          this.release = true
          if (!g.bed && !g.run.sim) g.note('Stand by a bed to let go')
        }
        break
      case 'house':
      case 'birds':
        if (k === 'house' ? !this.house : !this.birds) {
          g.guide(k === 'house' ? h.yard.at : h.duckhouse.at, k === 'house' ? 'House' : 'Duck house')
          if (k === 'house') g.target = [h.house.at[0], h.house.at[1] + 4]
          g.today = false
        } else g.panel = k
        break
      case 'eggs': {
        const e = act.eggs(f)
        g.note(e.duck + e.hen + ' eggs collected')
        break
      }
      case 'feed':
        if (this.g.work.feed > 0 ? this.g.work.feed-- : pay(PRICE.kura, 'Rice bran')) {
          act.feedDucks(f, 1)
          g.note('Ducks fed')
        } else g.note('Need Tk ' + PRICE.kura)
        break
      case 'ducks':
        g.view.dirty = true
        if (f.ducks.out) {
          act.ducksIn(f)
          this.flock = false
        } else act.ducksOut(f)
        break
      case 'bell':
        g.view.dirty = true
        if (f.ducks.out) {
          this.flock = !this.flock
          g.note(this.flock ? 'Ducks following' : 'Ducks at pond')
        }
        break
      case 'coop':
        act.coop(f, !f.hens.shut)
        break
      case 'dusk':
        this.skip(false)
        break
      case 'sleep':
        if (this.sleep) this.skip(true)
        break
      case 'aerate':
        if (g.ghat) {
          act.aerate(f)
          g.panel = ''
          g.note('Fish breathing again')
        } else g.guide(h.pond.ghat, 'Beat water')
        break
      case 'boil': {
        const result = act.boil(f)
        if (result) {
          host.clock.advance?.(120)
          g.note(result.kg + ' kg of gur')
          g.panel = ''
        }
        break
      }
      case 'spray':
        if (g.bed && pay(PRICE.bish, 'Spray')) {
          act.spray(f, g.bed.id)
          g.panel = ''
          g.note('Sprayed · fewer lights next night')
        } else g.note('Need Tk ' + PRICE.bish)
        break
      case 'corner':
        g.guide(g.place.jonaki.at, 'Card · stand still')
        g.today = false
        break
      default:
        return false
    }
    return true
  }
  list() {
    const f = this.g.farm
    return (
      item(
        'duck',
        'birds',
        f.ducks.out ? 'Pen the ducks' : 'Let the ducks out',
        f.hens.waiting + f.ducks.waiting + f.ducks.grass + ' eggs waiting',
      ) +
      item(
        'sun',
        'house',
        this.sleep ? 'Sleep at home' : 'Go to the house',
        this.sleep ? 'Wake at sunrise' : 'Wait for dusk',
      ) +
      (this.open ? item('firefly', 'corner', 'Firefly card', 'Stand still with the lamp off') : '') +
      (f.pond.gasping ? item('fish', 'aerate', 'Beat the water', 'Before the fish gasp') : '')
    )
  }
  modal() {
    const { farm: f, panel, world } = this.g
    if (panel === 'birds')
      return card(
        'The yard',
        title(f.ducks.n + ' ducks · ' + f.hens.n + ' hens') +
          button(
            'eggs',
            'Collect ' + (f.ducks.waiting + f.hens.waiting + f.ducks.grass) + ' eggs',
            'mustard',
            'egg',
          ) +
          button('ducks', f.ducks.out ? 'Pen the ducks' : 'Let the ducks out', 'line', 'duck') +
          button('coop', f.hens.shut ? 'Open coop' : 'Shut coop', 'line') +
          button('feed', 'Rice bran · Tk ' + PRICE.kura, 'line') +
          body('Space calls ducks through the beds.'),
      )
    if (panel === 'house')
      return card(
        'Home',
        body('Sahas · ' + time(f.minute)) +
          (this.sleep
            ? button('sleep', 'Sleep until dawn', 'mustard')
            : !this.open
              ? button('dusk', 'Wait until dusk', 'mustard')
              : body('Sleep after 21:00')) +
          (f.store.rosh ? button('boil', 'Boil sap into gur', 'teal') : '') +
          button('store', 'Store', 'line') +
          body(f.ducks.out ? 'Pen the ducks before midnight.' : 'The ducks are in.'),
      )
    if (panel === 'report') return card('Morning', this.report.map((t) => body(t)).join(''))
    if (panel === 'card')
      return card(
        world.place(this.key).en,
        '<img class="px" src="' +
          this.g.host.assets.url('khulna/img/card_' + this.key + '.png') +
          '">' +
          title('Firefly card · +500'),
      )
    return ''
  }
}
