import type { Game } from '../game'
import type { Point } from '../world/world'
import { act, offersFor, summary, type Job, type Stage } from './run'
import { act as farm, sunset } from '../farm/farm'
import { newNight } from '../sim/jonaki'
import {
  cast,
  swing,
  leanIn,
  bringDown,
  stepClimb,
  newClimb,
  newFlock,
  stepFlock,
  flockHome,
} from '../sim/skills'
import { jobTitle, jobLine, stageText, TWIST } from '../ui/text.en'
import { button, title, body, label, card, barOnPaper } from '../ui/kit'
import { CARE, LIMITS, TOOLS, PRICE, SEED, NIGHT } from '../tuning'
import { BreachJob } from './breach'
import { Round } from './round'
const noTwists: string[] = []
const enabled = ['ber', 'gachhi', 'bandh', 'haat', 'van', 'dab', 'pond', 'hash', 'jonaki']
const verbs: Record<string, string> = {
  pots: 'Hang pot',
  sleep: 'Sleep',
  collect: 'Collect',
  boil: 'Boil gur',
  drive: 'Ride',
  transfer: 'Bus',
  gather: 'Load',
  load: 'Load',
  sell: 'Sell',
  unload: 'Unload',
  climb: 'Climb',
  cast: 'Cast',
  herd: 'Herd',
  jonaki: 'Lights',
  deliver: 'Deliver',
  board: 'Meet crew',
}
export class Work {
  round = new Round(this)
  kg = 0
  sap = 0
  pots: number[] = []
  breach = new BreachJob(this)
  sacks = 0
  outcome = ''
  offers: Job[] = []
  cargo: Record<string, number> = {}
  seeds = 0
  feed = 0
  direction: Point = [0, 0]
  quality = 1
  holding = 0
  netTime = 0
  netSize = 0
  wait = 0
  constructor(public g: Game) {}
  get r() {
    return this.g.run
  }
  get stage(): Stage | undefined {
    return this.r.job?.stages[this.r.stage]
  }
  get site() {
    return this.g.world.places[this.stage?.site ?? this.g.place.id]
  }
  get board() {
    return this.g.p.distance(this.g.place.board) < 11
  }
  get market() {
    return this.g.place.haat && this.g.p.distance(this.g.place.haat) < 11
  }
  get herding() {
    return this.stage?.kind === 'herd' && !!this.r.sim
  }
  get busy() {
    return !!this.r.sim && this.stage?.kind === 'climb'
  }
  get twists() {
    return this.r.job?.twists || noTwists
  }
  get days() {
    return this.g.place.haatDays?.includes(this.g.farm.day % 7)
  }
  save() {
    const { kg, sap, pots, sacks, outcome, cargo, seeds, feed, quality, holding, wait } = this
    return { kg, sap, pots, sacks, outcome, cargo, seeds, feed, quality, holding, wait }
  }
  get point(): Point {
    const s = this.stage!
    if ((s.kind === 'drive' || s.kind === 'transfer') && this.g.travel.parked === s.site)
      return this.g.travel.stop
    if (s.kind === 'pots' || s.kind === 'collect') return this.round.palm
    if (s.kind === 'drive' || s.kind === 'transfer') return this.g.world.places[this.r.siteId].board
    if (s.kind === 'climb') return this.site.grove.palms[s.p.palms[this.r.stageProgress]]
    if (s.kind === 'herd' && this.r.sim) return s.p.to
    return [s.x, s.z]
  }
  guide() {
    if (this.stage) {
      this.g.guide(this.point, verbs[this.stage.kind] || this.stage.kind)
      this.g.today = false
    }
  }
  get near() {
    return (
      !!this.stage &&
      this.g.p.distance(this.point) < (this.stage.kind === 'climb' ? 4 : this.stage.radiusM || 8)
    )
  }
  refresh() {
    const g = this.g
    this.r.siteId = g.place.id
    const result: Job[] = []
    for (let n = 0; result.length < 3 && n < 16; n++) {
      const draws = offersFor(g.world.places, { ...this.r, reroll: this.r.reroll + n })
      for (const j of draws)
        if (
          enabled.includes(j.type) &&
          (!result.some((q) => q.type === j.type) || n > 8) &&
          result.length < 3
        )
          result.push(j)
    }
    this.offers = result
  }
  next(sweep?: import('../sim/ber').Sweep) {
    const g = this.g,
      r = this.r,
      j = r.job!
    const done = act.stageDone(r) === 'done'
    this.holding = this.wait = 0
    if (done) {
      const { pay, score } = act.complete(r, {
        result: this.quality,
        sacks: this.sacks,
        kg: j.type === 'pond' ? j.kg : this.kg,
        flies: j.type === 'jonaki' ? j.p.n : 0,
      })
      g.host.events.emit('job:done', { title: jobTitle(j), pay, score })
      g.note('+' + score + ' · Tk ' + pay)
      g.target = undefined
      g.panel = ''
      g.view.dirty = true
    } else if (sweep) {
      r.sim = sweep
      g.target = undefined
    } else if (this.stage?.kind === 'sweep') this.round.start()
    else if (this.breach.active) this.breach.begin()
    else this.guide()
    g.host.events.emit('host:save')
  }
  fail() {
    const { g, r } = this,
      j = r.job!
    const mark = j.big || j.type === 'haat'
    const ok = act.fail(r, { mark })
    this.holding = this.wait = 0
    this.cargo = {}
    g.target = undefined
    g.panel = ''
    g.note(mark ? 'A mark lost · ' + r.lives + ' left' : 'Job ended')
    g.view.dirty = true
    g.host.events.emit('job:failed', { title: jobTitle(j) })
    if (mark) g.host.events.emit('name:marked', r.lives)
    if (!ok && !g.bridge.lost()) g.host.events.emit('name:lost', summary(r, Math.floor(g.host.clock.now())))
    g.host.events.emit('host:save')
  }
  tick(dt: number) {
    const { g, r, stage: s } = this,
      t = g.travel,
      p = g.p,
      i = g.host.input
    this.netTime = Math.max(0, this.netTime - dt)
    if (!s) return
    r.jobClockS += dt
    if (t.riding) return
    if ((s.kind === 'drive' || s.kind === 'transfer') && g.place.id === s.site && this.board) {
      this.next()
      return
    }
    if (this.round.active) {
      this.round.tick(dt)
      return
    }
    if (this.breach.active) {
      this.breach.tick(dt)
      return
    }
    if (this.busy) {
      const c = r.sim
      if (this.wait > 0) {
        this.wait -= dt
        if (this.wait <= 0) {
          r.sim = null
          r.stageProgress++
          if (r.stageProgress >= s.p.palms.length) this.next()
          else this.guide()
        }
        return
      }
      const e = stepClimb(c, dt, i.pressed('left') ? 'l' : i.pressed('right') ? 'r' : null)
      if (e.slip) g.note('Slip · wait for the lean')
      if (c.wasps && !c.warned && c.y > c.top * 0.58) {
        c.warned = true
        c.waspsUntil = c.t + 4
        g.note('Wasps · wait four seconds')
      }
      if (c.waspsUntil > c.t && e.up) c.y -= e.up
      if (e.top) g.note('At the crown')
    } else if (s.kind === 'cast' && this.near && !g.panel) {
      if (i.held('act')) this.holding += dt
      else if (this.holding > 0) {
        const net = cast(this.holding, r.tools.net)
        this.holding = 0
        g.host.events.emit('audio:cue', 'splash')
        this.netTime = 1.2
        this.netSize = net.radius
        const kg = +(
          net.open *
          net.radius *
          (this.twists.includes('hyacinth') ? 0.8 : this.twists.includes('gasping') ? 2 : 1.5)
        ).toFixed(1)
        r.stageProgress += kg
        g.note(kg + ' kg kept · small fish back')
        p.pose = 0.65
        if (r.stageProgress >= s.p.kg) this.next()
      }
    } else if (s.kind === 'herd' && r.sim) {
      const pen = s.p.to,
        night = g.farm.minute > sunset(g.farm) || g.farm.minute < 250
      const flock = r.sim
      if (this.twists.includes('dog') && !flock.bark && flock.t > 15) {
        flock.bark = true
        for (const d of flock.ducks) d.scatter = 3
        g.note('Dog barking · call the ducks')
      }
      if (this.twists.includes('road') && g.view.w.road(p.x, p.z)[0] < 0 && p.speed > 1.5)
        for (const d of flock.ducks) d.scatter = 2
      if (i.pressed('bell'))
        for (const d of flock.ducks) {
          d.scatter = 0
          d.called = true
        }
      if (night) {
        flock.dark = (flock.dark || 0) + dt
        if (flock.dark < 1) g.note('Jackal · 30 seconds to pen the ducks')
      }
      stepFlock(r.sim, dt, { x: p.x, z: p.z, speed: p.speed, pen, jackal: null })
      r.stageProgress = flockHome(r.sim)
      if (r.stageProgress >= s.p.n) this.next()
      else if (night && flock.dark > 30) this.fail()
    } else if (s.kind === 'jonaki' && r.sim) {
      const n = g.evening.night
      if (!n || n.over) {
        this.fail()
        return
      }
      r.stageProgress = n.fresh + n.tired * 0.5
      if (r.stageProgress >= s.p.n) {
        this.next()
        return
      }
      const full = n.jar.n >= Math.min(n.jar.cap, s.p.n - r.stageProgress)
      let distance = Infinity
      for (const q of full ? n.beds : n.flies) {
        if ('caught' in q && (q.caught || (q.c === 0 && n.twists.includes('bulb')))) continue
        const d = Math.hypot(q.x - p.x, q.z - p.z)
        if (d < distance) {
          distance = d
          this.direction[0] = q.x
          this.direction[1] = q.z
        }
      }
      if (distance < Infinity) {
        g.target = this.direction
        g.destination = full ? 'F · Let go' : 'Hold E'
      }
    }
  }
  prompts() {
    const { g, stage: s } = this
    if (s?.kind === 'jonaki' && this.r.sim) {
      g.a = 'Sweep'
      g.b = g.evening.jar?.n ? 'Let go' : 'Store'
      return
    }
    if (this.round.active) {
      g.a = s?.kind === 'sort' ? 'Release' : 'Pull'
      g.b = s?.kind === 'sort' ? 'Keep' : 'Call'
      return
    }
    if (this.round.date) g.a = 'Pot'
    if (this.breach.active) {
      g.a = this.breach.action
      g.b = 'Tasks'
      return
    }
    if (g.travel.riding) {
      g.a = g.travel.auto ? 'Coast' : 'Pedal'
      g.b = 'Step off'
      return
    }
    if (this.busy) {
      g.a = this.r.sim.at === 'crown' ? 'Rope' : 'Left'
      g.b = this.r.sim.at === 'crown' ? 'Drop' : 'Right'
      return
    }
    if (g.travel.atVan) {
      g.a = 'Ride'
      return
    }
    if (this.near && s) g.a = verbs[s.kind] || s.kind
    else if (this.board && !s) g.a = 'Jobs'
    else if (this.market) g.a = 'Haat'
    if (this.board || this.market) g.b = 'Stall'
  }
  doStage() {
    const { g, r, stage: s } = this
    if (!s) return
    const P = s.p,
      F = g.farm
    switch (s.kind) {
      case 'pots':
      case 'collect':
      case 'sleep':
      case 'boil':
        return this.round.sap()
      case 'drive':
      case 'transfer':
        g.travel.start(s.site, s.kind === 'transfer')
        return
      case 'gather': {
        const missing = P.items.find((i: any) => (F.store[i.k] || 0) < i.n)
        if (missing) {
          g.note('Still need ' + missing.n + ' ' + label(missing.k))
          return
        }
        for (const i of P.items) {
          this.cargo[i.k] = i.n
          F.store[i.k] -= i.n
          const clean = Math.min(i.n, F.store['clean_' + i.k] || 0)
          this.cargo['clean_' + i.k] = clean
          if (clean) F.store['clean_' + i.k] -= clean
        }
        break
      }
      case 'sell': {
        let value = 0
        for (const i of P.items) {
          const k = i.k
          F.store[k] = (F.store[k] || 0) + this.cargo[k]
          F.store['clean_' + k] = (F.store['clean_' + k] || 0) + this.cargo['clean_' + k]
          value += farm.sell(F, k, i.n, { haatDay: this.days, clean: true })
        }
        act.sold(
          r,
          value,
          P.items.reduce((a: number, i: any) => a + i.n, 0),
        )
        this.cargo = {}
        r.job!.pay = 0
        this.next()
        g.note('Sold · Tk ' + value)
        return
      }
      case 'climb':
        r.sim = newClimb({
          heightM: this.twists.includes('tall') ? 14 : 9,
          wind: this.twists.includes('wind'),
          wasps: this.twists.includes('wasps'),
          seed: r.seed,
        })
        return
      case 'cast':
        return
      case 'herd':
        if (!r.sim) {
          r.sim = newFlock({ n: P.n, at: P.from, seed: r.seed })
          this.guide()
        }
        return
      case 'jonaki': {
        if (!g.evening.open) {
          if (F.minute < sunset(F) + 20) g.evening.skip(false)
          else return g.note('Wait until dusk')
        }
        const pl = this.site
        g.evening.night = newNight({
          seed: r.seed + r.jobIndex,
          corners: pl.field.fireflies,
          beds: pl.field.beds,
          density: Math.max(
            10,
            Math.ceil(P.n / (pl.field.fireflies.length - (this.twists.includes('bulb') ? 1 : 0))) + 5,
          ),
          pattern: P.pattern,
          twists: this.twists,
          capacity: NIGHT.jar + r.tools.jar * 10,
          card: pl.jonaki.at,
          target: P.n,
        })
        g.evening.key = pl.key
        r.sim = { active: true }
        return
      }
      case 'board':
      case 'load':
      case 'unload':
      case 'deliver':
        break
      default:
        return
    }
    this.next()
  }

  handle(k: string, id: string): boolean {
    const { g, r, stage: s } = this,
      { travel: t, host, farm: F } = g
    if (t.riding) {
      if (k === 'bell') {
        t.bell = 5
        g.note('Bell')
      }
      if (k === 'act') t.auto = !t.auto
      if (k === 'second' && !t.bus) t.halt(false)
      return k !== 'pause'
    }
    if (s?.kind === 'jonaki' && this.r.sim && !g.panel) {
      if (k === 'act') return true
      if (k === 'second' && g.evening.jar?.n) return g.evening.handle('release')
    }
    if (this.round.active && ['act', 'second'].includes(k)) return true
    if (this.breach.active) {
      if (k === 'act') return true
      if (k === 'second') {
        g.panel = g.panel ? '' : 'tasks'
        return true
      }
      if (k === 'rescue') {
        this.breach.guide(id)
        return true
      }
    }
    if (k === 'jobs') {
      if (g.bridge.barred) return true
      if (r.job) g.panel = 'job'
      else if (!this.board) {
        g.guide(g.place.board, g.place.en + ' board')
        g.today = false
      } else {
        this.refresh()
        g.panel = 'jobs'
        g.today = false
      }
      return true
    }
    if (k === 'release' && g.panel === 'jobs') {
      act.reroll(r)
      this.refresh()
      return true
    }
    if (k === 'take') {
      const j = this.offers[+id]
      if (!j || r.job) return true
      this.holding = this.wait = 0
      this.kg = this.sap = 0
      this.pots = []
      this.sacks = 0
      act.take(r, j)
      this.quality = 1
      this.guide()
      host.events.emit('host:save')
      return true
    }
    if (k === 'giveup') {
      if (r.job) this.fail()
      return true
    }
    if (k === 'track') {
      this.guide()
      return true
    }
    if (k === 'guide' && id === 'local') {
      g.guide(g.place.board, g.place.en + ' board')
      return true
    }
    if (k === 'guide' && id === 'market') {
      g.guide(g.place.haat, 'Haat')
      return true
    }
    if (k === 'trip') {
      if (g.river.boat) {
        g.note('Land at a ghat')
        return true
      }
      if (s && (s.kind === 'drive' || s.kind === 'transfer') && s.site !== +id) {
        this.guide()
        g.note('Finish the job route first')
        return true
      }
      if (!this.board && !this.market) {
        g.guide(g.place.board, 'Board · M for rides')
        return true
      }
      const m = g.place.links.find((l) => l[0] === +id)?.[1]
      if (m) t.start(+id, m > LIMITS.maxDriveM)
      return true
    }
    if (this.busy && ['act', 'second', 'release'].includes(k)) {
      const c = r.sim
      if (c.at === 'crown' && this.wait <= 0) {
        const cut = bringDown(c, k === 'act', false)
        this.wait = cut.s
        this.quality *= 1 - cut.crack / s!.p.palms.length
        g.note(cut.crack ? 'Cracked fruit' : 'Bunch lowered')
      } else if (c.at === 'trunk') stepClimb(c, 0, k === 'act' ? 'l' : 'r')
      return true
    }
    if (k === 'act' && !g.panel) {
      if (t.atVan) {
        t.resume()
        return true
      }
      if (s && this.near && !(r.sim && s.kind === 'jonaki')) {
        this.doStage()
        return true
      }
      if (this.round.home()) return true
      if (this.board && !s) return this.handle('jobs', '')
      if (this.market) {
        g.panel = 'sell'
        return true
      }
    }
    if ((k === 'second' && !g.panel && (this.board || this.market)) || k === 'stall') {
      g.panel = 'stall'
      return true
    }
    if (k === 'shop' || k === 'sell') {
      g.panel = k
      return true
    }
    if (k === 'trade') {
      const q = F.store[id]
      if (!q) return true
      const value = farm.sell(F, id, q, { haatDay: this.days, clean: true })
      act.sold(r, value, q)
      g.note('Sold · Tk ' + value)
      return true
    }
    if (k === 'buy') {
      const spend = (n: number) => host.wallet.spend(n, id)
      if (id === 'fuel') {
        if (spend(120)) host.needs.set({ fuel: 1 })
      } else if (id === 'repair') {
        if (spend(CARE.repair)) t.damage = 0
      } else if (id === 'meal' || id === 'cha') {
        if (spend(CARE[id]))
          host.needs.set({
            energy: Math.min(1, host.needs.get().energy + (id === 'cha' ? CARE.chaEnergy : 1)),
          })
      } else if (id === 'seed') {
        if (spend(SEED.price)) this.seeds++
      } else if (id === 'kura') {
        if (spend(PRICE.kura)) this.feed++
      } else if (id === 'pona') {
        if (spend(10 * PRICE.pona)) farm.stock(F, 'rui', 10)
      } else if (act.buy(r, id as keyof typeof TOOLS)) {
        if (id === 'tank') g.view.dirty = true
        g.note(label(id) + ' upgraded')
      } else g.note('Not enough taka')
      return true
    }
    return false
  }
  strip() {
    const { g, r, stage: s } = this,
      t = g.travel,
      j = r.job
    if (!s && !t.riding) return ''
    let prompt = s ? stageText(s) : '',
      sub = j
        ? (j.type === 'haat' ? 'Market price · ' : 'Tk ' + j.pay + ' · ') +
          (j.timeLimitS
            ? r.jobClockS >= j.timeLimitS
              ? 'Late · half pay'
              : Math.ceil(j.timeLimitS - r.jobClockS) + ' s'
            : jobTitle(j))
        : '',
      bar = ''
    if (this.round.active || this.breach.active) {
      const info = this.round.active ? this.round.hint() : this.breach.info()
      prompt = info.prompt
      sub = info.sub
      bar = info.bar
    } else if (t.riding) {
      prompt = (t.bus ? 'Bus · ' : 'Van · ') + g.world.places[t.to].en
      sub = t.bus
        ? Math.ceil(t.bus) + ' s'
        : t.warn ||
          (t.motor
            ? 'Diesel · ' + Math.round(g.host.needs.get().fuel * 100) + '%'
            : 'A D steer · W pedal · S reverse · Space bell')
      bar = barOnPaper(t.along / t.total)
    } else if (s && j) {
      const c = r.sim
      if (this.busy) {
        prompt =
          c.at === 'crown'
            ? 'E lower · F drop'
            : (leanIn(c) ? 'Grip ' : 'Wait · ') + (c.hand === 'l' ? 'A · Left' : 'D · Right')
        sub = 'Palm ' + (r.stageProgress + 1) + ' of ' + s.p.palms.length
        bar = barOnPaper(c.y / c.top)
      }
      if (s.kind === 'cast') {
        sub = r.stageProgress.toFixed(1) + ' kg · hold E, release at 82%'
        bar = barOnPaper(swing(this.holding))
      }
      if (s.kind === 'herd' && c?.dark) prompt = 'Jackal · ' + Math.ceil(30 - c.dark) + ' s left'
      if (s.kind === 'jonaki' && c && g.evening.night) {
        const n = g.evening.night
        prompt =
          n.twists.includes('rain') && n.t < n.sessionS * 0.3
            ? 'Rain · wait for the flashes'
            : 'Hold E · F to release at beds'
      }
      if (s.kind === 'herd' && c && !c.dark) prompt = 'Walk slowly · Space calls strays'
      if (s.kind === 'herd' || s.kind === 'jonaki') {
        sub = r.stageProgress + ' / ' + s.p.n + ' · ' + sub
        bar = barOnPaper(r.stageProgress / s.p.n)
      }
    }
    return (
      '<div class="brief"><button data-action="jobs" class="p-paper col g4 offer">' +
      title(prompt) +
      body(sub, 'mutp') +
      bar +
      '</button></div>'
    )
  }
  modal() {
    const { g, r } = this,
      m = g.panel,
      tk = title('Tk ' + g.host.wallet.money(), 'teal')
    if (m === 'tasks' && this.breach.active) return this.breach.tasks()
    if (m === 'catch') return card('The catch', body(this.outcome))
    if (m === 'outcome')
      return card('The tide turned', title(this.outcome) + body(this.sacks + ' sacks laid'))
    if (m === 'jobs')
      return card(
        g.place.en + ' · Jobs',
        body('Good name · ' + r.lives + ' left') +
          this.offers
            .map(
              (j, i) =>
                '<button data-action="take/' +
                i +
                '" class="offer col g4 p-' +
                (i ? 'line' : 'pick') +
                '">' +
                title(jobTitle(j) + (j.type === 'haat' ? ' · market price' : ' · Tk ' + j.pay)) +
                body(jobLine(j)) +
                body(
                  (j.twists.map((t) => TWIST[t]).join(', ') || ['Calm', 'Fair', 'Bold'][i]) +
                    ' · about ' +
                    Math.ceil(j.expectedS / 60) +
                    ' min',
                  'mutp',
                ) +
                '</button>',
            )
            .join('') +
          button('release', 'R · New offers', 'teal'),
      )
    if (m === 'job' && r.job)
      return card(
        jobTitle(r.job),
        body(jobLine(r.job)) +
          body(this.twists.map((t) => TWIST[t]).join(', ')) +
          button('track', 'Show the way', 'mustard') +
          button('giveup', 'Give up' + (r.job.big || r.job.type === 'haat' ? ' · lose a mark' : ''), 'line'),
      )
    if (m === 'stall')
      return card(
        'Tea stall',
        tk +
          button('buy/cha', 'Tea and snack · Tk 15', 'mustard') +
          button('buy/meal', 'Meal · Tk 60', 'line') +
          (this.market
            ? button('sell', 'Haat', 'teal')
            : g.place.haat
              ? button('guide/market', 'Find the haat', 'line')
              : '') +
          button('chart', 'Van and bus routes', 'line'),
      )
    if (m === 'sell')
      return card(
        'Haat',
        tk +
          body((this.days ? 'Market day · +15%' : 'Daily prices') + ' · unsprayed +20%') +
          Object.entries(g.farm.store)
            .filter(([k, v]) => v > 0 && k !== 'rosh' && !k.startsWith('clean_'))
            .map(([k, n]) => button('trade/' + k, 'Sell ' + n + ' ' + label(k), 'line'))
            .join('') +
          button('shop', 'Shop', 'mustard'),
      )
    if (m === 'shop')
      return card(
        'Shop',
        tk +
          (r.tools.van ? button('buy/fuel', 'Diesel tank · Tk 120', 'line') : '') +
          ['seed', 'kura', 'pona', 'repair']
            .map((k, i) =>
              button(
                'buy/' + k,
                ['Seed · 20', 'Rice bran · 40', '10 rui fry · 20', 'Repair · 250'][i],
                'line',
              ),
            )
            .join('') +
          Object.entries(TOOLS)
            .map(([k, v]) => {
              const level = r.tools[k as keyof typeof TOOLS]
              return level < 3
                ? button('buy/' + k, label(k) + ' +' + v.adds[level] + ' · Tk ' + v.price[level], 'line')
                : ''
            })
            .join(''),
      )
    return ''
  }
}
