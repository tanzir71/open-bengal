import { Timer } from 'three'
import { Sound } from './audio/street'
import { pack } from './jobs/bhar'
import { FAR, makePlans } from './jobs/generator'
import { newSeed } from './jobs/rng'
import { act, summary } from './jobs/run'
import { autosave, makeSaves } from './jobs/save'
import type { Day, Kind, Plan } from './jobs/types'
import { Room } from './render/room'
import { View } from './render/view'
import { arrive, environment, events, gateStops, ride } from './sim/events'
import {
  closeDay,
  cyclePot,
  market,
  markTie,
  morning,
  Receipt,
  repair,
  round,
  serve,
  tickMarket,
  tickTie,
} from './sim/market'
import { batch, cook, cover, light, Night, tickNight } from './sim/night'
import { Run, setDown, Walk, walk, walkState } from './sim/street'
import { BHAR, DAY, HELPER, INPUT, KARAI, MILK, MOVE, STREET, TRADE, WALK } from './tuning'
import { bazar, board, chart, monthCard } from './ui/board'
import { backup, restore, share } from './ui/export'
import { roomUI } from './ui/night'
import { panelCss } from './ui/pixel.js'
import { credits, defaults, keys, mapped, Prefs, settings } from './ui/preferences'
import { refreshUI } from './ui/refresh'
import { closeCard, ended, hud, past, pause, setup, slate, title } from './ui/screens'
import './ui/style.css'
import { loadWorld } from './world'
let fx = events(),
  plans: Plan[] = [],
  choice = 0,
  pin = 0
let room: Room, night: Night
const indoors = (p: string) => ['night', 'batch', 'cover', 'lift', 'dawn', 'load'].includes(p)
let sale = market(),
  day: Day,
  receipt: Receipt,
  resumeS = 0,
  paused = 'day'
const main = document.querySelector('main')!,
  notice = document.querySelector<HTMLElement>('#notice')!
const styles = document.createElement('style')
styles.textContent = panelCss()
document.head.append(styles)
const stick = document.createElement('div')
stick.id = 'stick'
stick.className = 'p-slot'
stick.innerHTML = '<span class="p-paper"></span>'
document.body.append(stick)
const saves = makeSaves(),
  prefs: Prefs = Object.assign(defaults(), saves.settings()),
  sound = new Sound()
let binding = '',
  returnPage = 'title'
let page = 'title',
  who = 'm',
  season = 'spring',
  seed = newSeed(),
  r: Run,
  m: Walk,
  v: View,
  dirty = true
let toast = 0
function pop(s: string) {
  notice.className = 'p-ink'
  notice.textContent = s
  clearTimeout(toast)
  toast = window.setTimeout(() => {
    notice.className = ''
    notice.textContent = ''
  }, WALK.tagS * 1000)
}
function paint() {
  document.body.classList.toggle('clear', prefs.clear)
  document.body.dataset.page = page
  const s =
    page === 'credits'
      ? credits()
      : page === 'settings'
        ? settings(prefs)
        : page === 'keys'
          ? keys(prefs, binding)
          : page === 'board'
            ? board(v.w.town, r, day, plans, choice)
            : page === 'bazar'
              ? bazar(r)
              : page === 'month'
                ? monthCard(r, receipt)
                : page === 'chart'
                  ? chart(v.w.town, r, pin)
                  : page === 'ride'
                    ? rideCard()
                    : indoors(page)
                      ? roomUI(page, r, night, day, m)
                      : page === 'title'
                        ? title(!!saves.loadRun(), saves.persistent)
                        : page === 'new'
                          ? setup(who, season, seed)
                          : page === 'runs'
                            ? past(saves.runs())
                            : page === 'closed'
                              ? closeCard(r, receipt)
                              : page === 'over'
                                ? ended(r)
                                : page === 'slate'
                                  ? slate(r, sale, day)
                                  : page === 'pause'
                                    ? pause(paused === 'day')
                                    : hud(r, m, v, sale, day, fx, night?.reserve.length ?? 0)
  if (s !== previous) {
    if (lastPage === page) refreshUI(main, s)
    else main.innerHTML = s
    lastPage = page
    previous = s
  }
  document.body.classList.toggle(
    'touch',
    page === 'day' && !m.down && matchMedia('(any-pointer:coarse)').matches,
  )
  dirty = false
}
let previous = '',
  lastPage = ''
const save = autosave(saves, () =>
  r &&
  !['title', 'new', 'runs', 'over', 'credits'].includes(page) &&
  (!['keys', 'settings'].includes(page) || returnPage === 'pause')
    ? {
        run: r,
        screen: ['pause', 'keys', 'settings'].includes(page) ? paused : page,
        walk: m,
        sale,
        day,
        receipt,
        karai: night,
        fx,
        plans,
        choice,
        pin,
      }
    : null,
)
let loading = false
async function start(resume: boolean) {
  loading = true
  pop('Opening the karkhana…')
  try {
    const w = await world
    if (!v) {
      v = new View(w)
      await v.init()
    }
    const data = resume ? saves.loadRun() : null
    if (data?.run?.plan !== undefined) {
      night = data.karai
      fx = data.fx ?? events()
      plans = data.plans ?? []
      choice = data.choice ?? 0
      pin = data.pin ?? 0
      r = data.run
      m = data.walk
      sale = Object.assign(market(), data.sale)
      day = data.day
      receipt = data.receipt
      if (r.state === 'day') repair(m, r)
      paused = data.screen
      resumeS = TRADE.resumeS
      page = 'pause'
    } else {
      r = round(w.town, data?.run?.who ?? who, data?.run?.season ?? season, data?.run?.seed ?? seed)
      m = walkState(r)
      sale = market()
      fx = events()
      resumeS = 0
      if (data) {
        day = morning(r, w.town)
        r.pose = data.run.pose
        m = walkState(r)
        page = 'day'
      } else evening(true)
    }
    if (r.state !== 'day' || r.next) v.change('', '')
    room ??= new Room(v.kit)
    await room.init(r)
    if (indoors(page === 'pause' ? paused : page))
      room.draw(v.renderer, r, night, page === 'pause' ? paused : page)
    else {
      await v.start(r)
      v.draw(r, m, 1, 0, sale, fx, day)
    }
    save.now()
    if (resume) pop('Ready to resume')
    else notice.textContent = ''
  } catch (e) {
    console.error(e)
    pop('Could not open the street. Reload to try again.')
  } finally {
    loading = false
    dirty = true
  }
}
function action(a: string) {
  if (loading) return
  dirty = true
  if (a === 'share') {
    void share(r).catch(() => pop('Could not save the card'))
    return
  }
  if (a === 'settings' || a === 'credits') {
    returnPage = page
    page = a
    return
  }
  if (page === 'credits' || page === 'settings' || page === 'keys') {
    if (a === 'back' || a === 'escape') {
      page = page === 'keys' ? 'settings' : returnPage
      binding = ''
      return
    }
    if (a === 'keys') {
      page = 'keys'
      return
    }
    if (a === 'reset') {
      binding = ''
      prefs.bindings = {}
    }
    if (a.startsWith('key-')) binding = a.slice(4)
    if (a.startsWith('opt-')) {
      const opt = a.slice(4) as 'sound' | 'committee' | 'slow' | 'clear'
      prefs[opt] = !prefs[opt]
      if (prefs.sound) sound.unlock()
    }
    saves.saveSettings(prefs)
    return
  }
  if (a === 'export') {
    backup(saves)
    return
  }
  if (a === 'import') {
    restore(saves, (t) => {
      pop(t)
      dirty = true
    })
    return
  }
  if (a === 'runs') {
    page = 'runs'
    return
  }
  if (a === 'title') {
    save.now()
    page = 'title'
    return
  }
  if (page === 'over' && a === 'again') {
    seed = r.seed
    season = r.season
    who = r.who
    void start(false)
    return
  }
  if (page === 'runs') {
    if (a === 'escape') page = 'title'
    return
  }
  if (page === 'board') {
    if (a === 'escape') {
      paused = page
      page = 'pause'
    }
    if (a === 'hire') {
      if (r.money < HELPER.wage && !r.helper) pop('Not enough in the tin')
      else r.hired = r.helper = !r.helper
    }
    if (a === 'beej') pop(act.buyBeej(r) ? 'Fresh beej' : 'Not enough in the tin')
    if (a === 'bazar') page = 'bazar'
    if (+a > 0 && +a <= plans.length) choice = +a - 1
    if (a === 'take' || a === 'enter' || a === 'own-way') {
      night = batch(r, day, plans[a === 'own-way' ? 0 : choice])
      page = 'batch'
      save.now()
    }
    return
  }
  if (page === 'bazar') {
    if (a === 'escape' || a === 'back') page = 'board'
    if (a.startsWith('buy-'))
      pop(
        act.own(r, a.slice(4))
          ? 'Bought'
          : r.own.includes(a.slice(4))
            ? 'Already yours'
            : 'Not enough in the tin',
      )
    return
  }
  if (page === 'chart') {
    if (a === 'm' || a === 'escape') page = 'day'
    if (a.startsWith('pin-')) pin = +a.slice(4)
    if (a === 'next' || a === 'prev') {
      const count = v.w.town.pitches.length
      pin = (pin + (a === 'next' ? 1 : count - 1)) % count
    }
    if (a === 'ride' && r.mode !== 'van' && ride(v.w.town, r, m, sale, fx, pin, pop)) {
      page = 'ride'
      save.now()
    }
    return
  }
  if (page === 'ride') {
    if (a === 'skip' && (fx.rideTo === -2 || fx.rideTotal - fx.rideS >= STREET.skipS)) fx.rideS = 0
    return
  }
  if (page === 'closed' || page === 'month') {
    if (a === 'next' || a === 'enter') {
      if (page === 'closed' && receipt.month) {
        page = 'month'
        save.now()
        return
      }
      if (r.over) {
        saves.addRun(summary(r, Date.now()))
        saves.clearRun()
        page = 'over'
        return
      }
      evening()
      save.now()
    }
    return
  }
  if (indoors(page)) {
    if (a === 'escape') {
      paused = page
      page = 'pause'
      save.now()
      return
    }
    const n = night
    if (page === 'batch') {
      if (a === 'float') n.refuse = !n.refuse
      if (a === 'second') {
        if (n.kinds.length === 1) n.kinds.push(n.kinds[0] === 'lal' ? 'shada' : 'lal')
        else {
          n.kinds.length = 1
          n.litres = Math.min(KARAI.perChula, n.litres)
        }
      }
      if (a.startsWith('other-')) n.kinds[1] = a.slice(6) as Kind
      if (a.startsWith('kind-')) n.kinds[0] = a.slice(5) as Kind
      if (a === 'less' || a === 'more')
        n.litres = Math.min(
          n.max,
          KARAI.perChula * n.kinds.length,
          Math.max(KARAI.litres[0], n.litres + (a === 'less' ? -MILK.step : MILK.step)),
        )
      if (a.startsWith('mix-')) n.mix = a === 'mix-auto' ? r.next!.batch.mix : { [a.slice(4)]: 1 }
      if (a === 'light' || a === 'enter') {
        light(n, r, day)
        page = 'night'
        save.now()
      }
    } else if (page === 'night') {
      if (resumeS <= 0) cook(n, a, pop)
    } else if (page === 'cover') {
      if (a.startsWith('wrap-')) n.wrap = +a.slice(5)
      if (a === 'cover' || a === 'enter') {
        cover(n, r, day)
        page = 'lift'
        save.now()
      }
    } else if (page === 'lift') {
      if (a === 'lift' || a === 'enter') page = 'dawn'
    } else if (page === 'dawn') {
      if (a === 'keep') n.keep = !n.keep
      if (a === 'load' || a === 'enter') {
        act.dawn(r, n.keep)
        r.stock.forEach((p, i) => (p.serial = i))
        m = walkState(r)
        rebalance()
        page = 'load'
        save.now()
      }
    } else if (page === 'load') {
      if (a === 'balance') rebalance()
      if ((a === 'foot' || a === 'van' || a === 'shop') && !r.next?.order && !r.next?.far) {
        r.mode = a
        rebalance()
      }
      if (a.startsWith('shift-')) {
        const from = a === 'shift-front' ? m.bhar.front : m.bhar.back,
          to = from === m.bhar.front ? m.bhar.back : m.bhar.front
        if (!from.length || to.length >= BHAR.perSide) pop('No room on the other tray')
        else to.push(from.pop()!)
      }
      if (a === 'walk' || a === 'enter') void depart()
    }
    return
  }
  if (page === 'slate') {
    if (a === 'c' || a === 'escape') page = 'day'
    else if (/^(less|more)-/.test(a)) act.chalk(r, a.split('-')[1] as Kind, a.startsWith('less') ? -1 : 1)
    return
  }
  if (page === 'title') {
    if (a === 'new') {
      seed = newSeed()
      page = 'new'
    }
    if (a === 'resume') void start(true)
  } else if (page === 'new') {
    if (a.startsWith('who-')) who = a.slice(4)
    if (a.startsWith('season-')) season = a.slice(7)
    if (a === 'seed') seed = newSeed()
    if (a === 'start' || a === 'enter') void start(false)
    if (a === 'escape') page = 'title'
  } else if (page === 'pause') {
    if (a === 'play' || a === 'escape') page = paused
    else if (a === 'close' && paused === 'day') finish()
  } else if (page === 'day') {
    if (a === 'escape') {
      paused = page
      page = 'pause'
      save.now()
    } else if (resumeS > 0) return
    else if (a === 'm' || a === 'chart' || a === 'chart-map') {
      if (r.plan.far) pop(FAR[r.plan.far].name)
      else {
        pin = r.plan.pitch ?? r.pitch
        page = 'chart'
      }
    } else if (a === 'cha') pop(act.cha(r) ? 'Cha · Shoulders rested' : 'No more cha today')
    else if (a === 'cover-pots') fx.covered = !fx.covered
    else if (a === ' ' && fx.dog > 0) {
      fx.shoo = true
      fx.dog = 0
      pop('The dog wandered off')
    } else if (
      a === 'restock' &&
      night?.reserve.length &&
      Math.hypot(r.pose.x - v.w.town.home.x, r.pose.z - v.w.town.home.z) < 10
    ) {
      rebalance()
      pop('Trays filled from the rack')
    } else if (sale.tie) {
      if (a === ' ') markTie(sale)
    } else if (a === 'previous-pot' || a === 'next-pot') cyclePot(r, sale, a === 'next-pot' ? 1 : -1)
    else if (a === 'e' && r.mode !== 'shop') setDown(r, m, v.w, pop)
    else if (a === 'c') page = 'slate'
    else if (a === 'close') finish()
    else if (/^[1-9]$|^buyer-|^t$|^enter$|^h$|^deliver$/.test(a)) serve(r, day, m, sale, pop, a)
  }
}
main.addEventListener('change', (e) => {
  if (e.target instanceof HTMLSelectElement) action('pin-' + e.target.value)
})
function rideCard() {
  if (fx.rideTo === -2) {
    const f = FAR[r.plan.far!]
    return (
      '<div class="service p-ink col g8">' +
      f.by.toUpperCase() +
      ' to ' +
      f.name +
      ' · ' +
      f.km +
      ' km · ' +
      Math.ceil(fx.rideS) +
      's<button class="btn p-mustard" data-act="skip">Skip ride</button></div>'
    )
  }
  return (
    '<div class="service col g4 p-ink">Rickshaw to ' +
    v.w.town.pitches[fx.rideTo].name +
    ' · ' +
    Math.ceil(fx.rideS) +
    's' +
    (fx.rideTotal - fx.rideS >= STREET.skipS
      ? '<button class="btn p-mustard" data-act="skip">Skip ride</button>'
      : '') +
    '</div>'
  )
}
function evening(first = false) {
  v.change('', '')
  const data = makePlans(v.w.town, r)
  day = data.day
  plans = data.plans
  choice = 0
  fx = events()
  sale = market()
  r.hired = r.helper = false
  r.mode = 'foot'
  if (first) {
    night = batch(r, day, plans[0])
    page = 'batch'
  } else {
    r.state = 'evening'
    page = 'board'
  }
}
function rebalance() {
  const all = [...r.stock, ...night.reserve]
  if (r.next?.order || r.next?.far) {
    r.stock = all
    night.reserve = []
    m.bhar = pack(all).bhar
    return
  }
  if (r.mode && r.mode !== 'foot') {
    const cap = r.mode === 'van' ? MOVE.van.cap : all.length
    r.stock = all.slice(0, cap)
    night.reserve = all.slice(cap)
    m.bhar = pack(r.stock).bhar
    return
  }
  const q = pack(all)
  m.bhar = q.bhar
  night.reserve = q.left
  r.stock = [...q.bhar.front, ...q.bhar.back]
}
async function depart() {
  loading = true
  resumeS = 0
  try {
    act.begin(r)
    v.change(r.plan.far || '', r.plan.district)
    const home =
      r.mode === 'shop'
        ? v.w.pitch('nawabbari')
        : r.plan.big && !r.plan.far
          ? v.w.town.pitches[r.plan.pitch!]
          : v.w.town.home
    r.pose = { x: home.x, z: home.z, yaw: -1.16 }
    if (r.mode === 'shop') {
      m.down = true
      fx.covered = true
    }
    if (r.mode === 'van') {
      const [x, z] = v.w.intoRoad(home.x, home.z)
      for (let i = 0; i < 14 && v.w.toKerb(r.pose.x, r.pose.z) < 1; i++) {
        r.pose.x += x * 0.5
        r.pose.z += z * 0.5
      }
    }
    m.prev = { ...r.pose }
    sale = market()
    await v.start(r)
    if (r.plan.big) m.down = true
    sale.sec = (r.hour % 1) * DAY.hourS
    r.hour = Math.floor(r.hour)
    if (r.plan.far) {
      page = 'ride'
      fx.rideS = fx.rideTotal = STREET.travelS
      fx.rideTo = -2
      v.draw(r, m, 1, 0, sale, fx, day)
    } else {
      page = 'day'
      pop(m.down ? 'Enter to serve' : 'E to set down · Enter to sell')
    }
    save.now()
  } finally {
    loading = false
    dirty = true
  }
}
function finish() {
  if (r.plan.order && !r.plan.order.done) act.settleOrder(r)
  if (night?.reserve.length) {
    r.stock.push(...night.reserve)
    night.reserve = []
  }
  r.stock = r.stock.filter((p) => !p.sweetH)
  for (const p of r.stock) p.sweetH = 1
  receipt = closeDay(r, day)
  page = 'closed'
  dirty = true
  save.now()
}
const held = new Set<string>(),
  pad = new Map<number, string>()
let dx = 0,
  dy = 0,
  stickId = -1
function drag(e: PointerEvent) {
  if (stickId !== e.pointerId) return
  const q = stick.getBoundingClientRect(),
    x = e.clientX - q.left - q.width / 2,
    y = e.clientY - q.top - q.height / 2,
    d = Math.max(42, Math.hypot(x, y))
  dx = x / d
  dy = y / d
  stick.firstElementChild!.setAttribute('style', 'transform:translate(' + dx * 36 + 'px,' + dy * 36 + 'px)')
}
stick.onpointerdown = (e) => {
  stickId = e.pointerId
  stick.setPointerCapture(e.pointerId)
  drag(e)
}
stick.onpointermove = drag
document.addEventListener('pointerdown', () => {
  if (prefs.sound) sound.unlock()
})
let pressedAt = -1000
main.onpointerdown = (e) => {
  pressedAt = -1000
  const a = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a === ' ' || a === 'g') {
    held.add(a)
    pad.set(e.pointerId, a)
    action(a)
  } else if (a && (page === 'day' || page === 'night')) {
    action(a)
    e.preventDefault()
    pressedAt = performance.now()
  }
}
main.onclick = (e) => {
  if (e.detail && performance.now() - pressedAt < 800) return
  const a = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a && (e.detail === 0 || (page !== 'day' && page !== 'night' && a !== ' ' && a !== 'g'))) action(a)
}
window.onpointerup = window.onpointercancel = (e) => {
  const a = pad.get(e.pointerId)
  if (a) held.delete(a)
  pad.delete(e.pointerId)
  if (e.pointerId === stickId) {
    stickId = -1
    dx = dy = 0
    stick.firstElementChild!.removeAttribute('style')
  }
}
window.onkeydown = (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  const raw = e.key.toLowerCase()
  if (!/^(?:[a-jl-z0-9 ]|arrow(up|down|left|right)|escape|enter|shift|tab)$/.test(raw)) return
  if (prefs.sound) sound.unlock()
  if (binding) {
    e.preventDefault()
    if (/^(?:[a-z0-9 ]|enter|tab|shift|arrow(up|down|left|right))$/.test(raw)) {
      const old = mapped(prefs, binding)
      prefs.bindings[old] = prefs.bindings[raw] || raw
      prefs.bindings[raw] = binding
      saves.saveSettings(prefs)
    }
    binding = ''
    dirty = true
    return
  }
  const k = prefs.bindings[raw] || raw
  if (
    (k === 'enter' || k === ' ') &&
    e.target instanceof HTMLButtonElement &&
    page !== 'day' &&
    page !== 'night'
  )
    return
  if (
    (k === 'enter' && (page === 'day' || page === 'night')) ||
    (page === 'night' && k === 'tab') ||
    k === ' ' ||
    k.startsWith('arrow')
  )
    e.preventDefault()
  held.add(k)
  if (!e.repeat) action(k)
}
window.onkeyup = (e) => held.delete(prefs.bindings[e.key.toLowerCase()] || e.key.toLowerCase())
window.onblur = () => {
  held.clear()
  dx = dy = 0
}
window.onresize = () => {
  v?.resize()
  dirty = true
}
const world = loadWorld('./world/')
const timer = new Timer()
timer.connect(document)
let left = 0,
  refresh = 0
const input = { x: 0, y: 0, lean: false, steady: false }
const on = (a: string, b: string) => +(held.has(a) || held.has(b))
let gx = 0,
  gy = 0
const down = new Map<number, string>()
function gamepad() {
  const gp = navigator.getGamepads?.()[0]
  gx = gy = 0
  if (!gp) {
    if (down.size) {
      for (const a of down.values()) held.delete(a)
      down.clear()
    }
    return
  }
  gx = Math.abs(gp.axes[0]) > INPUT.deadZone ? gp.axes[0] : 0
  gy = Math.abs(gp.axes[1]) > INPUT.deadZone ? gp.axes[1] : 0
  for (let i = 0; i < gp.buttons.length; i++) {
    if (gp.buttons[i].pressed && !down.has(i)) {
      const a = [
        page === 'day'
          ? m.down && !sale.tie && !fx.dog
            ? 'enter'
            : ' '
          : page === 'night'
            ? ' '
            : page === 'title'
              ? saves.loadRun()
                ? 'resume'
                : 'new'
              : page === 'pause'
                ? 'play'
                : 'enter',
        'e',
        page === 'night' ? 'g' : r?.helper ? 'h' : 't',
        page === 'night' ? 'f' : 'c',
        page === 'day' ? 'previous-pot' : '1',
        page === 'day' ? 'next-pot' : '2',
        '',
        'shift',
        'm',
        'escape',
      ][i]
      if (a) {
        down.set(i, a)
        held.add(a)
        action(a)
      }
    } else if (!gp.buttons[i].pressed && down.has(i)) {
      held.delete(down.get(i)!)
      down.delete(i)
    }
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sound.hush()
    sound.theme = -1
    held.clear()
  }
})
function frame(ms: number) {
  gamepad()
  timer.update(ms)
  if (v && (page === 'night' || page === 'day')) v.scale(timer.getDelta())
  const dt = Math.min(WALK.maxFrameS, timer.getDelta())
  if (loading) {
    requestAnimationFrame(frame)
    return
  }
  if ((page === 'day' || page === 'night') && resumeS > 0) {
    resumeS -= dt
    pop(resumeS > 0 ? 'Starting in ' + Math.ceil(resumeS) : 'Go')
  } else if (indoors(page)) {
    if (page === 'night') {
      left += dt
      while (left >= WALK.stepS) {
        left -= WALK.stepS
        if (tickNight(night, r, held.has('g'), WALK.stepS, pop)) {
          page = 'cover'
          dirty = true
          save.now()
          break
        }
      }
      refresh -= dt
      if (refresh < 0) {
        refresh = WALK.hudS
        dirty = true
      }
    }
    if (page === 'night' || dirty) room.draw(v.renderer, r, night, page)
  } else if (page === 'ride') {
    fx.rideS -= dt
    dirty = true
    if (fx.rideS <= 0) {
      if (fx.rideTo === -2) fx.rideTo = -1
      else arrive(v.w.town, r, m, fx, sale, day)
      page = 'day'
      save.now()
    }
  } else if (page === 'day') {
    input.x = gx + dx + on('d', 'arrowright') - on('a', 'arrowleft')
    input.y = gy + dy + on('s', 'arrowdown') - on('w', 'arrowup')
    input.lean = held.has('shift') || Math.hypot(dx, dy) > 0.96
    input.steady = held.has(' ')
    left += dt
    while (left >= WALK.stepS) {
      walk(r, m, v.w, v.near, input, WALK.stepS, pop)
      v.traffic.keepClear(r, m)
      environment(v.w, r, day, m, sale, fx, WALK.stepS, pop, prefs.committee)
      gateStops(v.w, m, r, fx)
      v.people.move(r.pose, WALK.stepS, r, sale.district)
      v.traffic.tick(r, m, v.people, fx, WALK.stepS)
      left -= WALK.stepS
      tickTie(r, day, m, sale, WALK.stepS, pop)
      if (tickMarket(r, day, m, sale, v.w.town, WALK.stepS * (prefs.slow ? INPUT.slowFactor : 1))) {
        finish()
        break
      }
    }
    v.draw(r, m, left / WALK.stepS, dt, sale, fx, day)
    refresh -= dt
    if (refresh < 0) {
      refresh = WALK.hudS
      dirty = true
    }
  }
  if (sound.ctx) {
    const live = prefs.sound && !document.hidden && resumeS <= 0,
      inside = page === 'night',
      street = page === 'day'
    sound.update(
      live && inside ? 0 : live && street ? (fx.wet ? 3 : r.hour < 11 ? 1 : 2) : -1,
      inside && night.pans.some((k) => k.phase === 'reduce' || k.phase === 'shade'),
      street && fx.wet,
      street && v.traffic.cars.some((c) => c.eta > 0),
      street && fx.atGate >= 0 && !!(fx.gate || fx.warning),
      !!fx.crows,
      street && m.down,
    )
  }
  if (dirty) paint()
  requestAnimationFrame(frame)
}
await Promise.all([
  document.fonts.load("700 20px 'Anek Bangla'", 'দই পাতা'),
  document.fonts.load("27px 'Jersey 15'"),
  document.fonts.load("56px 'Jersey 10'"),
])
requestAnimationFrame(frame)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
