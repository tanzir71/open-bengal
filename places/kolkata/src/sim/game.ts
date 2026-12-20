import { traffic, TIP } from '../tuning'
import { REGULARS } from '../jobs/regulars'
import { events, conditions } from './events'
import { weather } from '../tuning'
import { HELPER, SHOP } from '../tuning'
import { route } from '../world/path'
import { shopping, estimate } from '../jobs/generator'
import { GAS, SEASON, STOCK, MOVE, LEGS } from '../tuning'
import { Street, dist } from './street'
import type { World } from '../world'
import type { Person, Run, Shift, Day, Plan, Start } from '../jobs/types'
import * as K from '../jobs/kitchen'
import { act, newRun, canMake, portions, summary } from '../jobs/run'
import { makePlans, arrivals, crowdAt, pull, reasons, buys } from '../jobs/generator'
import { newSeed } from '../jobs/rng'
import { makeSaves, autosave } from '../jobs/save'
import { BOARD, DAY, DISH, T } from '../tuning'
export const runningFare = (metres: number) => MOVE.van.base + Math.round((metres / 100) * MOVE.van.per100m)
export const dishes: K.Dish[] = ['roll', 'chow', 'bhaji']
type Customer = Person & { regular?: string } & { spot: number; left: number; wait: number }
function fresh() {
  return {
    dialog: '',
    speech: 0,
    visited: [] as string[],
    fx: conditions(),
    hire: false,
    call: 0,
    errand: 0,
    cargo: {} as Record<string, number>,
    orderFirst: true,
    selection: 0,
    chosen: 0,
    from: 'board',
    basket: {} as Record<string, number>,
    refill: false,
    price: 0,
    off: [] as K.Dish[],
    warned: [] as K.Dish[],
    low: 'roll' as K.Dish,
    ride: null as { points: { x: number; z: number }[]; time: number; all: number; index: number } | null,
    setup: 0,
    clock: 0,
    k: K.newKitchen(),
    queue: [] as Customer[],
    line: [] as Person[],
    eaters: [] as { who: string; left: number }[],
    open: false,
    screen: 'play',
    receipt: null as ReturnType<typeof act.close> | null,
  }
}
type Session = ReturnType<typeof fresh> & {
  run: Run
  day: Day
  plans: Plan[]
  destination?: number
  locked?: number
}
const defaults = {
  round: false,
  stroll: false,
  clear: false,
  reduced: false,
  sound: true,
  music: true,
  bindings: {} as Record<string, string>,
}
export class Game extends Street {
  saves = makeSaves<Session, typeof defaults>()
  opts = {
    ...defaults,
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...this.saves.settings(),
  }
  remap = ''
  importReport = ''
  roundEnabled = this.saves.settings().round ?? false
  dark = false
  rival = false
  fog = false
  change = false
  newHome = 8
  newSeason = 'winter'
  who = 'vendor'
  revision = 0
  active = false
  page = 'title'
  state!: Session
  count = 0
  notice = ''
  popTime = 0
  failed = false
  returnTo = 'title'
  replay?: Start
  get run() {
    return this.state.run as Shift
  }
  get k() {
    return this.state.k
  }
  get hands() {
    return (this.run.legs < 30 ? 0.7 : 1) * (this.opts.stroll ? 1.55 : 1)
  }
  get playing() {
    return this.page === 'play' && !this.count
  }
  constructor(w: World) {
    super(w)
    this.arrive(T.homeId)
    this.toggle()
    autosave(this.saves, () => this.snapshot())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) this.go('pause')
    })
  }
  snapshot() {
    if (!this.active || this.run.over) return null
    const c = this.cart,
      r = this.run
    r.pose = { x: c.x, z: c.z, yaw: c.yaw }
    if (this.open || this.vehicles.every((a) => dist(a, c) > 6)) r.safePose = r.pose
    this.state.destination = this.target
    this.state.locked = this.lock
    this.state.open = this.open
    this.state.screen = ['pause', 'settings', 'credits'].includes(this.page) ? 'play' : this.page
    return this.state
  }
  save() {
    const s = this.snapshot()
    if (s) this.failed = !this.saves.saveRun(s)
  }
  go(page: string) {
    this.page = page
    this.save()
  }
  resume() {
    const s = this.saves.loadRun()
    if (!s) return
    Object.assign(s, { ...fresh(), ...s })
    this.state = s
    this.active = true
    const r = s.run
    this.home = r.home
    this.target = s.destination ?? r.pitch
    this.arrive(r.pitch)
    this.lock = s.locked ?? 0
    this.restore()
    const p = s.open || s.ride ? r.pose : r.safePose || r.pose
    if (p) this.cart.set(p.x, p.z, p.yaw)
    this.open = s.open
    this.reset()
    this.night = this.hour >= 17.5
    this.late = this.hour >= T.lateHour
    this.big = !!r.plan?.big && r.pitch === this.plan?.pitch && this.open
    this.festival = this.big && r.plan?.type === 'puja_night'
    if (r.plan) events(this, 0)
    this.lock = s.locked ?? 0
    this.page = s.screen === 'play' ? 'pause' : s.screen
  }
  start(opts: Start = { seed: newSeed(), home: T.homeId, season: 'winter', homeDistrict: 'college' }) {
    const run = newRun(opts)
    this.active = true
    this.count = 0
    this.home = opts.home
    this.morning(run)
  }
  morning(run: Run) {
    const { day, plans } = makePlans(this.w.city, run)
    this.state = { ...fresh(), day, plans, run }
    this.big = this.festival = this.wet = this.flood = this.dark = this.rival = this.fog = this.change = false
    this.arrive(run.home)
    this.target = run.home
    this.state.chosen = run.home
    this.go('board')
  }
  restore() {
    this.wheels = this.run.own.includes('wheels')
  }
  get plan() {
    return this.state.plans[this.state.selection]
  }
  get at() {
    return this.w.city.pitches[this.state.chosen]
  }
  get metres() {
    const p = this.w.city.pitches[this.home]
    return this.at.id === p.id
      ? 0
      : (p.links.find(([i]) => i === this.at.id)?.[1] ?? Math.round(dist(p, this.at)))
  }
  roadDistance(path: { x: number; z: number }[]) {
    let d = 0
    for (let i = 0; i < path.length; i++) d += dist(path[i], i ? path[i - 1] : this.cart)
    return Math.round(d)
  }
  get fare() {
    return MOVE.van.base + Math.round((this.metres / 100) * MOVE.van.per100m)
  }
  get gasCost() {
    return Math.ceil((GAS.refill * (100 - this.run.gas)) / 100)
  }
  priceOf(id: string) {
    return Math.ceil(STOCK[id].cost * this.state.day.market[id] * this.state.basket[id])
  }
  get total() {
    return Object.keys(STOCK).reduce((n, id) => n + this.priceOf(id), this.state.refill ? this.gasCost : 0)
  }
  get reserve() {
    return (this.metres > 700 ? this.fare : 0) + this.wage
  }
  get wage() {
    return this.state.hire && !this.plan.big ? HELPER.wage : 0
  }
  get helper() {
    return this.active && this.run.helper && !this.state.errand
  }
  supplies(d: K.Dish) {
    const list: Record<string, number> = {}
    for (const [id, qty] of Object.entries(DISH[d].uses)) list[id] = Math.ceil(qty * 10)
    return list
  }
  quote(d: K.Dish) {
    return Object.entries(this.supplies(d)).reduce(
      (c, [i, n]) => c + Math.ceil(STOCK[i].cost * this.state.day.market[i] * SHOP.markup * n),
      0,
    )
  }
  send(d: K.Dish) {
    const s = this.state,
      r = this.run
    if (!this.helper || r.money < this.quote(d)) return
    s.cargo = this.supplies(d)
    for (const [i, n] of Object.entries(s.cargo)) {
      act.buy(r, s.day, i, n, true)
      r.stock[i] -= n
    }
    s.errand = SHOP.trotS
    this.go('play')
  }
  fillOrder() {
    const r = this.run,
      o = r.plan.order
    if (!o || o.done || r.hour >= o.by || r.pitch !== this.plan.pitch) return
    while (r.today.order < o.n && canMake(r, o.dish)) {
      const p = K.hand(this.k, o.dish)
      if (!p) break
      act.serve(r, r.plan.district, o.dish, p.quality, { order: true })
    }
  }
  settle() {
    const r = this.run
    if (r.plan.order && !r.plan.order.done) {
      const pay = act.settleOrder(r)
      this.pop('Order · +' + pay)
    }
  }

  fitBudget(reserve = this.reserve) {
    const s = this.state,
      b = s.basket
    if (this.total + reserve <= this.run.money) return
    const scale =
      Math.max(0, this.run.money - reserve - (s.refill ? this.gasCost : 0)) / Math.max(1, this.total)
    for (const id in b) b[id] = Math.floor(b[id] * scale)
    while (this.total + reserve > this.run.money && Object.values(b).some((n) => n > 0)) {
      const id = Object.keys(b).sort((a, c) => b[c] - b[a])[0]
      b[id]--
    }
  }
  market() {
    const s = this.state
    s.basket = shopping(this.run, s.day, this.plan)
    s.refill = this.run.gas < 30 && this.run.money >= this.gasCost + this.reserve
    this.fitBudget()
    this.go('market')
  }
  depart(van: boolean) {
    const s = this.state,
      r = s.run
    if ((!van && this.metres > 700) || this.total + this.wage + (van ? this.fare : 0) > r.money) return
    const path = van ? route(this.w, this.cart, this.at) : []
    r.helper = s.hire
    act.begin(r, structuredClone(this.plan))
    const run = this.run
    for (const [i, n] of Object.entries(s.basket)) act.buy(run, s.day, i, n)
    if (s.refill) act.refill(run)
    s.k = K.newKitchen({ burner: r.own.includes('burner'), places: r.own.includes('tawa') ? 8 : 6 })
    this.restore()
    this.target = this.at.id
    const travel = van
      ? act.move(run, this.target, this.metres, true)
      : this.metres / (T.pushMps * (this.wheels ? T.wheelsFactor : 1))
    const t = Math.max(4, run.hour - 0.25 - travel / DAY.hourS)
    run.hour = Math.floor(t)
    s.clock = (t - run.hour) * DAY.hourS
    if (van) s.ride = { points: path, time: 0, all: travel, index: 0 }
    this.customers()
    this.go('play')
  }
  vanStep(dt: number) {
    const s = this.state,
      ride = s.ride!,
      c = this.cart
    ride.time += dt
    let amount = MOVE.van.mps * dt
    while (amount > 0 && ride.index < ride.points.length) {
      const p = ride.points[ride.index],
        d = dist(c, p)
      c.yaw = Math.atan2(p.x - c.x, p.z - c.z)
      if (amount >= d) {
        amount -= d
        c.x = p.x
        c.z = p.z
        ride.index++
      } else {
        c.x += amount * Math.sin(c.yaw)
        c.z += amount * Math.cos(c.yaw)
        amount = 0
      }
    }
    if (ride.time >= ride.all) {
      s.ride = null
      this.arrive(this.target)
      this.save()
    }
  }
  get hour() {
    return this.active && this.run.hour != null ? this.run.hour + this.state.clock / DAY.hourS : 17
  }
  get gusting() {
    return this.active && this.open && this.state.fx.gust > 0 && this.state.fx.gust <= weather.windWarnS
  }
  get light() {
    if (this.fog) return 'fogm'
    if (this.wet) return 'storm'
    return this.hour < 8 ? 'dawn' : this.hour < 17.5 ? 'day' : this.hour < 19.5 ? 'dusk' : 'night'
  }
  get ready() {
    return this.run.hour >= this.run.plan.hours[0] && this.state.setup <= 0
  }
  setPlan(i: number) {
    this.state.selection = i
    this.state.chosen = this.plan.pitch
  }
  chart(back: string) {
    this.state.from = back
    this.state.chosen = back === 'play' ? this.target : back === 'title' ? T.homeId : this.plan.pitch
    this.page = 'chart'
    if (this.active) this.save()
  }

  customers() {
    const r = this.run,
      p = this.w.city.pitches[r.pitch],
      day = this.state.day,
      h = r.hour
    const rate =
      (this.rival && this.state.fx.rivalPerfect >= 3 ? 1.25 : 1) *
      crowdAt(day, p.district, h, r.pitch === this.plan.pitch ? r.plan.crowd : 1) *
      pull(day, r, p.district, h, BOARD[r.board.roll])
    this.state.line = arrivals(r, day, p, h).filter(
      (c) =>
        c.u < (rate * (c.at - this.state.clock < this.state.call ? 1 + HELPER.callPull : 1)) / 30 &&
        c.at >= this.state.clock,
    )
    if (r.pitch === r.home)
      for (const person of REGULARS) {
        if (person.hour !== h || this.state.visited.includes(person.id)) continue
        const n = person.likes.n ?? 1
        this.state.line.push({
          id: person.id,
          who: person.who,
          at: Math.max(this.state.clock + 1, 3 + n),
          u: 0,
          n,
          dish: person.likes.dish as K.Dish,
          chicken: false,
          ceiling: 1.1,
          patienceS: 60,
          pays: 'exact',
          odd: 0.5,
        })
      }
    this.state.line.sort((a, b) => a.at - b.at)
  }
  pop(str: string) {
    this.notice = str
    this.popTime = 1.2
  }
  cook(d: K.Dish) {
    if (this.state.off.includes(d)) return this.pop('Off the board')
    if (!canMake(this.run, d)) return this.pop('Out of stock or gas')
    if (!K.start(this.k, d)) this.pop('No room on the tawa')
  }
  press(id?: string) {
    const u = id || K.urgent(this.k, this.hands)
    if (!u) {
      if (!this.k.items.length) {
        const o = this.run.plan.order
        const available = (d: K.Dish) =>
          !this.state.off.includes(d) &&
          canMake(this.run, d) &&
          !(d === 'bhaji' && this.k.pot) &&
          !this.k.ready.some((p) => p.dish === d)
        const ticket =
          o &&
          !o.done &&
          this.run.today.order < o.n &&
          this.run.pitch === this.plan.pitch &&
          available(o.dish)
            ? o
            : null
        const first = this.state.queue.find((c) => available(c.dish))
        if (ticket && (this.state.orderFirst || !first)) this.cook(ticket.dish)
        else if (first) this.cook(first.dish)
      }
      return
    }
    if (u === 'pot') {
      K.stir(this.k)
      return
    }
    const a = K.act(this.k, typeof u === 'string' ? +u : u.id, this.hands)
    if (a)
      this.pop(
        a.mark === 'perfect'
          ? 'Perfect'
          : a.mark === 'good'
            ? 'Good'
            : a.mark === 'early'
              ? 'Too soon'
              : 'Dry',
      )
  }
  trade(dt: number) {
    const s = this.state,
      r = this.run,
      d = r.plan.district,
      k = s.k
    while (s.line.length && s.line[0].at <= s.clock) {
      const c = s.line.shift()!
      if (s.off.includes(c.dish) || portions(r, c.dish) === 0) continue
      if (s.queue.length >= 6) {
        act.walked(r, d)
        continue
      }
      const why = reasons(s.day, r, d, r.hour, portions(r, c.dish), r.plan)
      if (!buys(c, BOARD[r.board[c.dish]], why.total)) {
        act.walked(r, d, 'price')
        this.pop('Too dear')
        continue
      }
      let spot = 0
      while (s.queue.some((o) => o.spot === spot)) spot++
      const reg = REGULARS.find((a) => a.id === c.id)
      if (reg) {
        s.dialog = reg.name + ' · ' + reg.lines[(r.regulars[reg.id] ?? 0) % reg.lines.length]
        s.speech = 7
        s.visited.push(reg.id)
      }
      s.queue.push({ ...c, regular: reg?.id, spot, wait: 0, left: c.n })
    }
    for (const e of K.tick(k, dt, this.hands)) {
      if (e.item) {
        act.burnt(r, e.item.dish)
        this.pop('Burnt')
      } else this.pop(e.what === 'cold' ? 'Gone cold' : 'The pot dried')
    }
    if (s.orderFirst) this.fillOrder()
    for (let i = 0; i < s.queue.length; i++) {
      const o = s.queue[i]
      o.wait += dt * (this.helper ? 0.82 : 1) * (this.opts.stroll ? 0.5 : 1)
      if (this.change && o.pays === 'note' && o.wait < weather.changeS) continue
      while (o.left && canMake(r, o.dish)) {
        const p = K.hand(k, o.dish)
        if (!p) break
        if (this.rival && p.quality === 'perfect') s.fx.rivalPerfect++
        const paid = act.serve(r, d, o.dish, p.quality, {
          regular: !!o.regular,
          chicken: o.chicken && r.stock.chicken >= 1,
        })
        r.gas = Math.max(0, Math.min(100, r.gas - DISH[o.dish].gas * (K.FLAME[k.flame].gas - 1)))
        o.left--
        if (!o.left && o.regular && p.quality !== 'poor')
          r.regulars[o.regular] = Math.min(4, (r.regulars[o.regular] ?? 0) + 1)
        o.wait = Math.max(0, o.wait - 8)
        this.pop('+' + paid + (p.quality === 'perfect' ? ' with tip' : ''))
      }
      if (!o.left || o.wait > o.patienceS) {
        if (o.left) act.walked(r, d)
        else s.eaters.push({ who: o.who, left: 6 + 4 * o.odd })
        s.queue.splice(i--, 1)
      }
    }
    if (!s.orderFirst) this.fillOrder()
    for (let i = s.eaters.length - 1; i >= 0; i--) if ((s.eaters[i].left -= dt) <= 0) s.eaters.splice(i, 1)
  }
  close() {
    this.settle()
    if (this.run.plan.big) this.run.best = 1
    this.state.receipt = act.close(this.run, this.state.day, SEASON[this.state.day.season].spoil)
    if (this.run.over) {
      this.saves.addRun(summary(this.run, Date.now()))
      this.saves.clearRun()
    }
    this.go('receipt')
  }
  action(key: string) {
    this.revision++
    const [cmd, arg, n] = key.split(':'),
      s = this.state
    if (key === 'settings' || key === 'credits') {
      this.returnTo = this.page
      this.page = key
      return
    }
    if (key === 'return' || (key === 'escape' && ['settings', 'credits'].includes(this.page))) {
      this.remap = ''
      this.page = this.returnTo
      return
    }
    if (cmd === 'option') {
      const id = arg as 'sound' | 'music' | 'clear' | 'reduced' | 'stroll'
      this.opts[id] = !this.opts[id]
      this.saves.saveSettings(this.opts)
      return
    }
    if (cmd === 'bind') {
      this.remap = arg
      return
    }
    if (key === 'resetkeys') {
      this.opts.bindings = {}
      this.remap = ''
      this.saves.saveSettings(this.opts)
      return
    }
    if (key === 'round') {
      this.roundEnabled = !this.roundEnabled
      this.opts.round = this.roundEnabled
      this.saves.saveSettings(this.opts)
      if (!this.roundEnabled) events(this, 0)
      return
    }
    if (key === 'refill' && this.helper && this.gasCost <= this.run.money) {
      act.refill(this.run)
      s.errand = SHOP.trotS
      s.cargo = {}
      this.go('play')
      return
    }
    if (cmd === 'send') {
      this.send(arg as K.Dish)
      return
    }
    if (key === 'hire') {
      s.hire = !s.hire
      return
    }
    if (key === 'order') {
      s.orderFirst = !s.orderFirst
      return
    }
    if (cmd === 'chart') {
      if (!s)
        this.state = {
          ...fresh(),
          ...makePlans(
            this.w.city,
            newRun({ seed: 'city', home: 8, homeDistrict: 'college', season: 'winter' }),
          ),
          run: newRun({ seed: 'city', home: 8, homeDistrict: 'college', season: 'winter' }),
        }
      this.chart(this.page)
      return
    }
    if (cmd === 'site') {
      s.chosen = +arg
      return
    }
    if (key === 'back' || (key === 'escape' && this.page === 'chart')) {
      if (s.from === 'board') s.chosen = this.plan.pitch
      this.go(s.from)
      return
    }
    if (cmd === 'home') {
      this.newHome = +arg
      return
    }
    if (cmd === 'season') {
      this.newSeason = arg
      return
    }
    if (cmd === 'who') {
      this.who = arg
      return
    }
    if (key === 'begin') {
      this.start({
        seed: newSeed(),
        home: this.newHome,
        homeDistrict: this.w.city.pitches[this.newHome].district,
        season: this.newSeason,
        who: this.who,
      })
      return
    }
    if (cmd === 'plan') {
      this.setPlan(+arg)
      return
    }
    if (cmd === 'hours') {
      const p = this.plan,
        h = p.hours,
        v = h[+arg] + +n
      if (v >= DAY.earliest && v <= DAY.latest && (+arg ? v > h[0] : v < h[1])) {
        h[+arg] = v
        p.est = estimate(this.w.city, this.run, s.day, p)
      }
      return
    }
    if (key === 'choose') {
      if (s.from === 'play') {
        this.target = s.chosen
        this.go('play')
        return
      }
      const p: Plan = {
        slot: 3,
        district: this.at.district,
        pitch: this.at.id,
        hours: [...DAY.usual],
        type: 'own',
        big: false,
      }
      p.est = estimate(this.w.city, this.run, s.day, p)
      s.plans[3] = p
      this.setPlan(3)
      this.go('board')
      return
    }
    if (key === 'taxi' && this.page === 'chart' && s.from === 'play' && !this.open && !s.ride) {
      const path = route(this.w, this.cart, this.at),
        metres = this.roadDistance(path)
      if (runningFare(metres) > this.run.money || !path.length) return
      this.target = s.chosen
      s.ride = { points: path, index: 0, time: 0, all: act.move(this.run, this.target, metres, true) }
      this.go('play')
      return
    }
    if (key === 'board' || key === 'month' || key === 'end') {
      this.go(key)
      return
    }
    if (key === 'market') {
      this.market()
      return
    }
    if (cmd === 'stock') {
      s.basket[arg] = Math.max(0, s.basket[arg] + Number(n))
      return
    }
    if (key === 'fare') {
      this.fitBudget(this.fare + this.wage)
      return
    }
    if (key === 'fit') {
      this.fitBudget()
      return
    }
    if (key === 'gas') {
      s.refill = !s.refill
      return
    }
    if (key === 'push' || key === 'van') {
      this.depart(key === 'van')
      return
    }
    if (this.page === 'late' && (key === 'e' || key === 'escape')) {
      if (key === 'escape') this.close()
      else {
        this.run.plan.hours[1]++
        this.customers()
        this.go('play')
      }
      return
    }
    if (this.page === 'low' || this.page === 'prices') {
      const d = this.page === 'low' ? s.low : dishes[s.price]
      if (key === 'escape' || key === 'q') this.go('play')
      if (cmd === 'price') {
        s.price = +arg
        act.chalk(this.run, dishes[+arg], +n)
      }
      if (key === 'w' || key === 's') s.price = (s.price + (key === 'w' ? 2 : 1)) % 3
      if (key === 'a' || key === 'd' || key === 'raise') {
        act.chalk(this.run, d, key === 'a' ? -1 : 1)
        if (key === 'raise') this.go('play')
      }
      if (cmd === 'rub') {
        const dish = arg as K.Dish
        s.off = s.off.includes(dish) ? s.off.filter((a) => a !== dish) : [...s.off, dish]
        if (this.page === 'low') this.go('play')
      }
      return
    }

    if (key === 'title') {
      this.save()
      this.active = false
      this.page = 'title'
      this.count = 0
      this.arrive(T.homeId)
      this.toggle()
      return
    }
    if (key === 'past') {
      this.page = 'past'
      return
    }
    if (key === 'new') {
      if (this.saves.loadRun()) {
        this.page = 'replace'
        return
      }
      this.replay = undefined
      this.page = 'setup'
      return
    }
    if (key === 'replace') {
      if (this.replay) this.start(this.replay)
      else this.page = 'setup'
      this.replay = undefined
      return
    }
    if (cmd === 'replay') {
      const row = this.saves.runs()[+arg]
      if (!row.seed || !this.w.city.pitches[row.home]) return
      this.replay = {
        seed: row.seed,
        season: row.season,
        home: row.home,
        homeDistrict: this.w.city.pitches[row.home].district,
      }
      this.page = 'replace'
      return
    }
    if (key === 'resume') {
      this.resume()
      return
    }
    if (key === 'escape' && this.page === 'play' && this.count) {
      this.count = 0
      this.go('pause')
      return
    }
    if (key === 'continue' || (key === 'escape' && this.page === 'pause')) {
      this.count = 3
      this.go('play')
      return
    }
    if (key === 'workshop') {
      this.go('workshop')
      return
    }
    if (cmd === 'part') {
      if (act.own(this.run, arg)) this.save()
      return
    }
    if (key === 'next') {
      this.morning(this.run)
      return
    }
    if (key === 'close') {
      this.close()
      return
    }
    if (!this.playing) return
    if (key === 'escape') {
      this.go('pause')
      return
    }
    if (s.ride) {
      if (key === 'skip' && s.ride.time >= 5) {
        const left = s.ride.all - s.ride.time
        s.clock += left
        this.vanStep(left + 0.01)
      }
      return
    }
    if (key === 't' && this.helper && this.open && !s.call) {
      s.call = HELPER.callS
      this.customers()
      this.pop('Calling out')
      return
    }
    if (key === 'm' || key === 'v') {
      this.chart('play')
      return
    }
    if (key === 'q') {
      this.go('prices')
      return
    }
    if (key === 'c') this.pop(act.cha(this.run) ? 'Cha · +14 legs' : 'No more cha')
    if (s.fx.closed) return
    if (this.open && this.roundEnabled && key === 's' && !s.fx.pulling) {
      s.fx.pulling = weather.actionS
      return
    }
    if (this.open && this.roundEnabled && key === 'x' && !s.fx.stacked && this.run.own.includes('stools')) {
      s.fx.stacking = weather.actionS
      return
    }
    if (this.open && key === ' ' && this.gusting && !s.fx.held) {
      s.fx.held = true
      this.pop('Canopy held')
      return
    }
    if (s.setup > 0) return
    if (key === 'e' && !this.open && this.pitch.id !== this.home && this.pitch.id !== this.target)
      this.target = this.pitch.id
    if (key === 'e' && this.toggle()) {
      s.setup = this.open ? DAY.openS : DAY.packS
      if (this.open) {
        const p = this.pitch,
          r = this.run
        r.pitch = r.plan.pitch = p.id
        r.plan.district = p.district
        this.customers()
      } else this.state.queue = []
      this.save()
      return
    }
    if (!this.open || !this.ready) return
    if (cmd === 'dish') this.cook(arg as K.Dish)
    if (cmd === 'item') this.press(arg)
    if (['1', '2', '3'].includes(key)) this.cook(dishes[+key - 1])
    if (key === ' ') this.press()
    if (key === 'f') this.k.flame = this.k.flame === 'mid' ? 'high' : this.k.flame === 'high' ? 'low' : 'mid'
  }
  advance(dt: number, drive: number, turn: number, lean: boolean, brake: boolean) {
    if (this.count) {
      this.count = Math.max(0, this.count - dt)
      return
    }
    if (!this.playing) return
    const r = this.run,
      s = this.state
    s.speech -= dt
    events(this, dt)
    this.big = r.plan.big && r.pitch === s.plans[s.selection].pitch && this.open
    this.festival = this.big && r.plan.type === 'puja_night'
    if (s.call > 0) s.call = Math.max(0, s.call - dt)
    if (s.errand > 0) {
      s.errand = Math.max(0, s.errand - dt)
      if (!s.errand) {
        for (const [i, n] of Object.entries(s.cargo)) r.stock[i] += n
        this.pop('Back with stock')
        s.cargo = {}
      }
    }
    this.tired = r.legs < LEGS.tired
    this.night = this.hour >= 17.5
    this.late = this.hour >= T.lateHour
    this.lock = Math.max(this.lock, s.setup, s.ride ? dt * 2 : 0)
    this.van = !!s.ride
    this.step(dt, drive, turn, lean, brake)
    if (this.incident) {
      const hole = this.incident === 'hole'
      r.stock.eggs = Math.max(0, r.stock.eggs - (hole ? 1 : traffic.eggsLost))
      if (!hole) r.streak = Math.max(1, r.streak - TIP.streakDrop)
      this.pop(hole ? 'Pothole · One egg lost' : 'Bump · Two eggs lost')
      this.incident = ''
    }
    if (this.gap) {
      this.gap = false
      act.gap(r)
      this.pop('+0.05 Clean gap')
    }
    this.popTime -= dt
    if (s.ride) this.vanStep(dt)
    else if (!this.open) {
      const m = Math.hypot(this.cart.x - this.cart.px, this.cart.z - this.cart.pz)
      r.stats.metres += m
      r.legs = Math.max(0, r.legs - m * LEGS.metre * (this.wheels ? 0.5 : 1) * (lean ? 2 : 1))
    }
    s.clock += dt
    if (s.setup > 0) {
      s.setup = Math.max(0, s.setup - dt)
      if (!s.setup && this.open) this.customers()
    }
    if (this.open && this.ready && !s.fx.closed) {
      this.trade(dt)
      for (const d of dishes) {
        const left = portions(r, d)
        if (left <= 4 && left > 0 && !s.warned.includes(d) && !s.off.includes(d)) {
          s.low = d
          s.warned.push(d)
          this.go('low')
          return
        }
      }
    }
    while (s.clock >= DAY.hourS) {
      s.clock -= DAY.hourS
      act.hourPasses(r, SEASON[s.day.season].legs)
      if (r.plan.order && r.hour >= r.plan.order.by) this.settle()
      if (r.hour >= DAY.latest) return this.close()
      if (r.hour >= r.plan.hours[1]) return this.go('late')
      this.customers()
      this.save()
    }
  }
}
