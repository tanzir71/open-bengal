import type { Game } from '../game'
import { act } from './farm'
import { PALM, SKILL, PRICE, CARE, FISH, CROPS, WALK } from '../tuning'
import { cast, netShare, stepClimb, newClimb, leanIn, bringDown, swing } from '../sim/skills'
import { card, button, body, title, barOnPaper, label } from '../ui/kit'

type Bunch = 'dab' | 'narkel'
export class HomeSkills {
  climb?: ReturnType<typeof newClimb>
  palmId = ''
  which: Bunch = 'dab'
  lower = 0
  catching = false
  held = 0
  constructor(public g: Game) {}
  get active() {
    return !!this.climb || this.catching
  }
  get palm() {
    return this.g.farm.palms.find((p) => this.g.p.distance(p.at) < WALK.reachM)
  }
  save() {
    const { g, ...s } = this
    return s
  }
  prompts() {
    const g = this.g,
      c = this.climb
    if (c) {
      g.a = c.at === 'crown' ? 'Rope' : 'Left'
      g.b = c.at === 'crown' ? 'Drop' : 'Right'
    } else if (this.catching) {
      g.a = 'Cast'
      g.b = 'Stop'
    } else if (
      !g.work.near &&
      !g.travel.riding &&
      !g.work.busy &&
      !g.work.round.active &&
      !g.work.breach.active
    ) {
      if (g.ghat && !g.evening.jar?.n) g.b = 'Pond'
      else if (this.palm && g.a === 'Today') g.a = 'Palm'
    }
  }
  ready(k: Bunch) {
    return this.palm?.bunches.some((a) => a >= PALM[k][0] && a <= PALM[k][1] + 1)
  }
  handle(k: string, id: string) {
    const g = this.g,
      f = g.farm,
      c = this.climb
    if (k === 'pause') return false
    if (this.catching) {
      if (k === 'second') {
        this.catching = false
        this.held = 0
      }
      return true
    }
    if (c) {
      if ((k === 'act' || k === 'second') && !this.lower) {
        if (c.at === 'crown') {
          const cut = bringDown(c, k === 'act', false)
          const fruit = act.pick(f, this.palmId, this.which, k === 'act', cut.crack)
          this.lower = cut.s
          g.note(fruit ? fruit.n + ' ' + label(this.which) + ' stored' : 'Bunch fell')
        } else stepClimb(c, 0, k === 'act' ? 'l' : 'r')
      }
      return true
    }
    if (!g.panel && k === 'act' && g.a === 'Palm') {
      g.panel = 'palm'
      return true
    }
    if (k === 'climb' && this.palm && (id === 'dab' || id === 'narkel') && this.ready(id)) {
      this.palmId = this.palm.id
      this.which = id
      this.climb = newClimb({ heightM: PALM.heightM[0], seed: g.seed + this.palm.id })
      g.panel = ''
      g.today = false
      return true
    }
    if (k === 'eat') {
      const gain = this.food(id)
      if (gain && (f.store[id] || 0) >= 1 && act.eat(f, id)) {
        g.host.needs.set({ energy: Math.min(1, g.host.needs.get().energy + gain) })
        g.panel = ''
        g.note('Ate ' + label(id).toLowerCase())
      }
      return true
    }
    if (g.ghat) {
      if (!g.panel && k === 'second' && g.b === 'Pond') {
        g.panel = 'pond'
        return true
      }
      if (k === 'fishing') {
        this.catching = true
        g.panel = ''
        g.today = false
        return true
      }
      if (k === 'feedpond') {
        if (g.host.wallet.spend(PRICE.khoil, 'Oil cake')) {
          act.feedPond(f, 1)
          g.note('Fish fed')
        } else g.note('Need Tk ' + PRICE.khoil)
        g.panel = ''
        return true
      }
    }
    return false
  }
  food(k: string) {
    const e = CARE.eatEnergy
    return k === 'egg_duck' || k === 'egg_hen' ? e[k] : FISH[k] ? e.fish : CROPS[k] ? e.veg : 0
  }
  tick(dt: number) {
    const g = this.g,
      i = g.host.input,
      c = this.climb
    if (c) {
      if (this.lower > 0) {
        this.lower = Math.max(0, this.lower - dt)
        if (!this.lower) this.climb = undefined
      } else if (stepClimb(c, dt, i.pressed('left') ? 'l' : i.pressed('right') ? 'r' : null).slip)
        g.note('Wait for the lean')
    } else if (this.catching) {
      if (i.held('act')) this.held += dt
      else if (this.held) {
        const net = cast(this.held, g.run.tools.net),
          pond = g.home.pond
        const fish = act.takeFish(g.farm, netShare(net.radius, pond.w * pond.d, net.open))
        this.held = 0
        g.work.netTime = SKILL.cast.visibleS
        g.work.netSize = net.radius
        g.host.events.emit('audio:cue', 'splash')
        g.p.pose = 0.65
        g.note(fish.reduce((s, v) => s + v.kg, 0).toFixed(2) + ' kg kept · small fish back')
      }
    }
  }
  strip() {
    const c = this.climb
    if (!this.active) return ''
    const t = c
      ? this.lower
        ? 'Lowering'
        : c.at === 'crown'
          ? 'E lower · F drop'
          : (leanIn(c) ? 'Grip ' : 'Wait · ') + (c.hand === 'l' ? 'A · Left' : 'D · Right')
      : 'Hold E · release at ' + Math.round(100 * SKILL.cast.best) + '%'
    return (
      '<div class="brief"><div class="p-paper col g4 offer">' +
      title(t) +
      barOnPaper(c ? c.y / c.top : swing(this.held)) +
      '</div></div>'
    )
  }
  modal() {
    const g = this.g
    if (g.panel === 'pond')
      return card(
        'Pond',
        body(g.farm.pond.fish.map((f) => f.n + ' ' + label(f.k)).join(' · ')) +
          button('fishing', 'Cast a net', 'mustard') +
          button('feedpond', 'Feed · Tk ' + PRICE.khoil, 'line') +
          button('aerate', 'Beat the water', 'line'),
      )
    if (g.panel === 'palm')
      return card(
        'Coconut palm',
        (['dab', 'narkel'] as const)
          .map((k) =>
            this.ready(k)
              ? button('climb/' + k, 'Climb for ' + label(k), 'line')
              : body(label(k) + ' · still growing'),
          )
          .join(''),
      )
    return ''
  }
}
