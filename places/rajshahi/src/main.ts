// From ../sylhet/src/main.ts
import { options, applyOptions, bind, bindings, type Option, mapped } from './ui/options'
import { settings, credits } from './ui/settings'
import { mix, pull, tone, call, horn } from './audio/music'
import { share } from './ui/share'
import { accepted, sortLot, bid, porter } from './sim/contracts'
import { next } from './sim/work'
import { weather, night, watch, crew, permit, pulp, raining, gather } from './sim/weather'
import { target, work, offers, accept, twist, stage, nearWork, type Routes } from './sim/work'
import { boardMenu, chart, workHud } from './ui/jobs'
import type { Job } from './jobs/run'
import { advance, care, tending, buy } from './sim/season'
import './ui/style.css'
import { Timer } from 'three'
import { panelCss } from './ui/pixel.js'
import {
  padAim,
  axis,
  controls,
  held,
  tapped,
  pressed,
  element,
  pollPad,
  stickRun,
  clearInput,
} from './ui/input'
import * as ui from './ui/screens'
import { choice, setup, hud, pause } from './ui/screens'
import { makeSaves, autosave } from './jobs/save'
import { act, summary } from './jobs/run'
import { backup, restore } from './ui/export'
import { newSeed } from './jobs/rng'
import { type Run, tell, weight } from './sim/picking'
import { board, drive, atBoard, byVan, market, flow, service } from './sim/road'
import { counterSale, openRow, bargain, sell } from './sim/sales'
import { GEAR, CLOCK, CARE, FRUIT } from './tuning'
import { point, dist, loadMap } from './world/map'
import { startView, region, draw } from './render/view'
import { walk } from './sim/walk'
import { begin, stepPick, under, chooseTree, selected } from './sim/picking'
import { MOVE } from './tuning'
const style = document.createElement('style')
style.textContent = panelCss()
document.head.append(style)
const map = await loadMap()
let r = begin(map.place('puthia')),
  prev = { ...r.pose },
  screen = 'title'
await Promise.all([startView(map, r), document.fonts.load('700 18px "Anek Bangla"')])
const saves = makeSaves(),
  files = { saves, importReport: '', revision: 0 }
const preferences = saves.settings()
Object.assign(options, preferences.options)
Object.assign(bindings, preferences.keys)
applyOptions()
let remap = ''
function savePrefs() {
  applyOptions()
  saves.saveSettings({ options, keys: bindings })
}
let active = false,
  jobs: Job[] = []
const routes: Routes = await (await fetch('./world/routes.json')).json()
function paint() {
  if (r.watching) ui.watchHud(r, region)
  else if (r.job) workHud(r, map, region, routes)
  else hud(r, region, map, routes)
  ui.conditions(r)
}
const auto = autosave(saves, () => (active ? r : null))
function cover() {
  screen = 'title'
  active = false
  ui.cover(saves.loadRun(), saves.persistent)
}
function play() {
  screen = 'play'
  element('menu').innerHTML = ''
  clearInput()
  paint()
}
async function start(run: Run, fresh = false) {
  screen = 'loading'
  ui.card(ui.big('Opening the orchard…'))
  r = Object.assign(begin(map.place(run.home)), run)
  prev = { ...r.pose }
  await startView(map, r)
  active = true
  auto.now()
  if (fresh) {
    screen = 'morning'
    ui.morning(r)
  } else play()
}
function receipt() {
  const slip = sell(r, region.near.key)
  if (slip) {
    screen = 'slip'
    auto.now()
    ui.slip(r, slip)
  } else if (r.queueS > 0) play()
}
function action(k: string) {
  if (screen === 'loading') return
  if (k === 'settings' || k === 'remap' || k.startsWith('bind-') || k.startsWith('opt-')) {
    screen = 'settings'
    remap = k === 'remap' ? 'list' : k.startsWith('bind-') ? k.slice(5).replace('space', ' ') : ''
    if (k.startsWith('opt-')) {
      const option = k.slice(4) as Option
      options[option] = !options[option]
      savePrefs()
    }
    settings(remap)
    return
  }
  if (k === 'credits') {
    screen = 'credits'
    credits(!r.pickers)
    return
  }
  if (k === 'share') {
    void share(summary(r))
    return
  }
  if (k === 'jobs' || k === 'reroll') {
    screen = 'jobs'
    if (k === 'reroll') act.reroll(r)
    jobs = r.job ? [] : offers(r, map, region.near.id)
    boardMenu(r, jobs, region.near.en)
    return
  }
  if (k === 'mine') {
    r.destination = -1
    r.selectedTree = ''
    play()
    return
  }
  if (k === 'abandon') {
    act.fail(r, region.near.id)
    r.contractKg = 0
    auto.now()
    play()
    return
  }
  if (k.startsWith('take-')) {
    accept(r, jobs[Number(k.slice(5))])
    auto.now()
    play()
    return
  }
  if (k === 'chart') {
    screen = 'chart'
    chart(r, map, region, routes)
    return
  }
  if (k.startsWith('place-')) {
    r.selectedTree = ''
    r.destination = Number(k.slice(6))
    play()
    return
  }
  if (k === 'porter') {
    porter(r)
    return
  }
  if (k === 'sort') {
    sortLot(r)
    ui.inspection(r)
    return
  }
  if (k === 'inspect' && accepted(r)) {
    r.checked = true
    next(r)
    auto.now()
    play()
    return
  }
  if (k.startsWith('bid-')) {
    bid(r, Number(k.slice(4)))
    auto.now()
    play()
    return
  }
  if (k === 'note') {
    permit(r)
    play()
    return
  }
  if (k === 'watch') {
    watch(r, r.pose)
    auto.now()
    play()
    return
  }
  if (k === 'calendar') {
    screen = 'calendar'
    ui.calendar(r, active)
    return
  }
  if (k === 'go' && r.job) {
    play()
    return
  }
  if (k === 'go' || k === 'play') {
    if (k === 'go') {
      r.destination = -1
      r.selectedTree = ''
    }
    play()
    return
  }
  if (k === 'shop' || k.startsWith('buy-')) {
    screen = 'shop'
    if (k !== 'shop') buy(r, k.slice(4))
    ui.gear(r)
    auto.now()
    return
  }
  if (k === 'spring') {
    screen = 'morning'
    ui.morning(r)
    return
  }
  if (k === 'sleep') {
    r.watching = false
    r.visitor = ''
    r.lamp = false
    const card = advance(r, map)
    auto.now()
    if ('paid' in card) {
      screen = 'ledger'
      ui.ledger(r, card)
    } else {
      screen = 'morning'
      ui.morning(r, card.notes.map((n) => n.k + ' · ' + n.kg + ' kg lost').join(' · '))
    }
    return
  }
  if (k === 'escape' || k === 'back') {
    if (screen === 'ledger') {
      action(r.over ? 'end' : 'shop')
      return
    }
    if (screen === 'play') {
      screen = 'pause'
      pause(r)
      auto.now()
    } else if (screen === 'pause' || (active && screen !== 'runs')) play()
    else if (active) {
      screen = 'pause'
      pause(r)
    } else cover()
    return
  }
  if (k === 'quit') {
    auto.now()
    cover()
    return
  }
  if (k === 'resume') {
    const old = saves.loadRun()
    if (old) {
      if (old.knockS > 0 && old.safePose) {
        Object.assign(old.pose, old.safePose)
        old.speed = 0
        if (old.pose.on !== 'foot') Object.assign(old.van, { x: old.pose.x, z: old.pose.z })
      }
      void start(old)
    }
    return
  }
  if (k === 'runs') {
    screen = 'runs'
    ui.history(saves.runs(), files.importReport)
    return
  }
  if (k === 'backup') {
    auto.now()
    backup(files)
    return
  }
  if (k === 'restore') {
    restore(files, () => action('runs'))
    return
  }
  if (k === 'end' && !r.over && screen !== 'confirm') {
    screen = 'confirm'
    ui.card(ui.big('Finish this run?') + ui.wrap(ui.exitButtons()))
    return
  }
  if (k === 'end') {
    screen = 'ended'
    active = false
    const a = summary(r, Date.now())
    saves.addRun(a)
    saves.clearRun()
    ui.result(a)
    return
  }
  if (k === 'check' || (k === 'visits' && active)) {
    if (k === 'check') r.check = !r.check
    else {
      r.pickers = !r.pickers
      r.visitor = ''
    }
    pause(r)
    return
  }
  if (k === 'new' || k.startsWith('replay-')) {
    screen = 'setup'
    const old = saves.runs()[Number(k.split('-')[1])]
    if (old) {
      choice.seed = old.seed
      choice.home = old.home
    }
    setup(map)
    return
  }
  if (screen === 'setup') {
    choice.seed = (element('seed') as HTMLInputElement).value.replace(/[^a-zA-Z0-9 _-]/g, '') || newSeed()
    if (k === 'man' || k === 'woman') choice.who = k
    if (k.startsWith('home-')) choice.home = k.slice(5)
    if (k === 'gentle') choice.gentle = !choice.gentle
    if (k === 'random') choice.seed = newSeed()
    if (k === 'visits') choice.pickers = !choice.pickers
    if (k === 'start' || k === 'harvest') {
      if (saves.loadRun()) saves.addRun(summary(saves.loadRun()!, Date.now()))
      const fresh = begin(map.place(choice.home), choice.seed, choice.who, choice.gentle, choice.pickers)
      if (k === 'start') {
        fresh.day = 0
        fresh.hour = CLOCK.dayStart
      }
      void start(fresh, k === 'start')
      return
    }
    setup(map)
    return
  }
  if (k === 'r' && atBoard(r, region.near)) {
    screen = 'stall'
    ui.stall(r)
    return
  }
  if (screen === 'stall') {
    if (k === 'motor' && r.money >= GEAR.van.price) {
      act.spend(r, GEAR.van.price)
      r.gear.vehicle = 'van'
    } else service(r, k)
    ui.stall(r)
    return
  }
  if (screen === 'market') {
    if (k === 'dismount') {
      board(r)
      play()
      return
    }
    if (k === 'box' || k === 'retail') {
      const receipt = counterSale(r, region.near.key, k === 'box')
      if (receipt) {
        screen = 'slip'
        auto.now()
        ui.slip(r, receipt)
      }
      return
    }
    if (k.startsWith('call-')) {
      r.marketIndex = Number(k.slice(5))
      call(r.marketIndex)
    }
    if (k === 'push' || k === 'more') bargain(r, region.near.key, k === 'push' ? 'kg' : 'price')
    if (k === 'sell') {
      receipt()
      return
    }
    ui.row(r, region.near)
    return
  }
}
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.target instanceof HTMLInputElement) return
  const key = e.key.toLowerCase()
  if (screen === 'settings' && remap && remap !== 'list' && (/^[a-jl-z0-9 ]$/.test(key) || key === 'shift')) {
    e.preventDefault()
    e.stopPropagation()
    bind(remap, key)
    savePrefs()
    action('remap')
    return
  }
  if (screen === 'market') {
    if (mapped(key) === 'f') action('sell')
    if (mapped(key) === 'p') action('push')
  }
})
controls(action)
addEventListener('pointermove', (e) => {
  if (screen === 'play' && e.target === element('world')) r.aim = (e.clientX / innerWidth - 0.5) * 1.3
})
cover()
const timer = new Timer()
timer.connect(document)
let bank = 0,
  hudS = 0,
  mixS = 0,
  idleS = 0
function loop(ms: number) {
  timer.update(ms)
  const delta = Math.min(0.15, timer.getDelta())
  pollPad(screen === 'play', action)
  bank += delta
  while (bank >= MOVE.stepS) {
    bank -= MOVE.stepS
    Object.assign(prev, r.pose)
    if (screen === 'play') {
      const [h, v] = axis(),
        dt = MOVE.stepS
      if (padAim) r.aim = padAim * 0.65
      const driving = r.pose.on !== 'foot',
        enter = tapped('e'),
        run = (held('shift') || stickRun()) && r.needs.strength > 0
      r.elapsed += dt
      r.toastS -= dt
      r.knockS -= dt
      if (!r.watching) r.hour += dt / CLOCK.hourS
      if (!r.watching && r.hour >= CLOCK.dayEnd) {
        action('sleep')
        continue
      }
      weather(r, dt)
      if (tapped('f')) pull()
      if (tapped(' ')) tone(r.watching ? 1270 : 880, 0.4)
      if (r.visitor === 'approach' && r.visitS >= (r.gear.dog ? 8 : 3) - dt) tone(r.gear.dog ? 130 : 340)
      if (stage(r)?.kind === 'train' && held('f') && r.stageProgress === 0) horn()
      if (!r.watching && (tapped('j') || tapped('tab'))) action('jobs')
      if (!r.watching && tapped('m')) action('chart')
      if (tapped('c') && !r.watching) action('calendar')
      if (tapped('r')) action('r')
      if (screen !== 'play') {
        pressed.clear()
        continue
      }
      if (r.queueS > 0) {
        r.speed = 0
        r.cruise = false
      } else if (driving) {
        if (tapped('shift')) r.cruise = !r.cruise
        drive(r, region, -v, h, dt, raining(r))
      } else
        walk(
          r,
          region,
          h,
          v,
          run && weight(r.lots) < FRUIT.jhuriKg,
          dt,
          (raining(r) ? MOVE.mudFactor : 1) *
            (weight(r.lots) >= FRUIT.jhuriKg ? MOVE.fullFactor : under(r) ? MOVE.treeFactor : 1),
          r.trees,
        )
      if (held('f') || (Math.abs(r.speed) > 0.2 && !driving))
        r.needs.strength = Math.max(0, r.needs.strength - (dt * (run ? 2 : 1)) / CARE.strengthS)
      flow(r, region, dt)
      gather(r, held('g') || (r.watching && held('f')), dt)
      if (r.watching) {
        if (night(r, tapped('l'), tapped(' '), dt)) action('sleep')
      } else if (r.job) {
        const before = r.stage,
          s = stage(r)!,
          occupied = nearWork(r, map, s) && ['deliver', 'crew', 'guard', 'inspect', 'bid'].includes(s.kind)
        if (enter && !occupied) board(r)
        if (s.kind === 'guard' && occupied && enter) watch(r, target(r, map))
        if (s.kind === 'deliver' && occupied && r.check && twist(r, 'check') && enter)
          tell(r, 'Calendar checked · clear')
        const travel = work(r, map, held('f'), enter || tapped('q'), dt)
        crew(r, map, held(' '), tapped('q'), dt)
        if (r.stage !== before || !r.job) auto.now()
        if (travel === 'travel') void start(r)
        if (travel === 'inspect') {
          screen = travel
          ui.inspection(r)
        }
        if (travel === 'bid') {
          screen = travel
          ui.auction(r)
        }
        if (s.kind === 'train' && tapped('q')) porter(r)
      } else {
        const empty = !driving && !!(r.net.length || r.tarp.length)
        if (tapped('q') && !driving) chooseTree(r)
        if (r.selectedTree && under(r)?.id === r.selectedTree) r.selectedTree = ''
        if (tending(r)) care(r, held('f'), tapped('t'), tapped('water') || tapped('w'), dt)
        stepPick(r, driving ? undefined : under(r), tapped('f'), enter && empty, dt, options.easy)
        if (r.queueS > 0) {
          r.speed = 0
          if ((r.queueS -= dt) <= 0) {
            r.queueS = -1
            receipt()
          }
        } else if (enter && !empty) {
          r.selectedTree = ''
          if (region.near.arots && r.pulpKg && atBoard(r, region.near)) pulp(r)
          else if (market(r, region.near) && r.cargo.length) {
            if (openRow(r, region.near.key)) {
              r.speed = 0
              r.cruise = false
              screen = 'market'
              ui.row(r, region.near)
            }
          } else board(r)
        }
      }
      if (r.destination >= 0 && dist(r.pose, point(map.places[r.destination].board)) < 16) {
        tell(r, 'Arrived · ' + map.places[r.destination].en)
        r.destination = -1
      }
      if (r.knockS <= 0) Object.assign(r.safePose, r.pose)
      if ((hudS -= dt) <= 0 || pressed.size) {
        paint()
        hudS = 0.08
      }
    }
    pressed.clear()
  }
  if ((mixS -= delta) <= 0) {
    mix(screen === 'play' || screen === 'market' ? r : undefined, !!region.near.arots)
    mixS = 0.1
  }
  if (screen === 'play' || (active && screen !== 'loading' && (idleS -= delta) <= 0)) {
    draw(map, r, prev, bank / MOVE.stepS, delta, screen === 'title')
    idleS = 0.16
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  requestAnimationFrame(() => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
