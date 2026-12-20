// From the original road loop, with reference/ui screens around the existing stage.
import './ui/pixel.css'
import './ui/lower-third.css'
import { home, about, atlas, lift, setup, pause } from './ui/screens'
import { btn, panel, title } from './ui/parts'
import { newSeed } from '../places/rivers/src/jobs/rng'
import { leave, newLife, type Life } from './life/life'
import './cousins'
import { ROLES, country, dayAndTime, role, type RoleId } from './life/roles'
import { makeLost } from './life/lost'
import { ROAD, arriving, paused, reminding } from './life/notes'
import { autosave, makeSaves } from './life/save'
import { makeStage } from './life/stage'
import { controls } from './ui/input'
import { watchOffline } from './ui/offline'
import { settings } from './ui/settings'
import { credits, share } from './ui/finish'
import { album, capture } from './ui/album'
import { bring } from './ui/bring'
import { boardFerry, cross, exchange, gate, stamp } from './road/crossings'
import { jobs, take, errand } from './road/work'
import { work } from './ui/work'
import { WORK } from './road/tuning'
import { Sound } from './audio/sound'
import { callGap } from './road/truck'
import { truckUI } from './ui/trucks'
import { Journey } from './road/journey'
import { travelView } from './render/travel'
import { travelUI } from './ui/travel'
import { TRAVEL as T } from './road/tuning'
import { Scene } from './render/scene'
import { makeLowerThird } from './ui/lower-third'
import { openRoads } from './world/roads'
import { World } from './world/world'
import './ui/mobile.css'

const box = document.querySelector<HTMLElement>('#stage')!,
  bar = document.querySelector<HTMLElement>('#bar')!,
  saves = makeSaves(),
  previous = saves.loadRun() as Life | null,
  life: Life = previous ?? newLife('mukto-1971'),
  roads = await openRoads(),
  world = new World(roads)
await document.fonts.load('700 18px "Anek Bangla"').catch(() => [])
const resumeAt = ROLES.some((r) => r.id === life.role) ? life.role : 'road'
if (resumeAt === 'road') life.role = 'road'
// A closed tab can leave the purse in the trade. Settle it once before any new visit.
leave(life)
const j = new Journey(roads, life)
j.canWalk = (x, z) => world.surface(x, z) > 0
const sound = new Sound()
addEventListener('pointerdown', () => sound.init(), { once: true })
addEventListener('keydown', () => sound.init(), { once: true })
j.horn = (ok) => sound.horn(ok)
const imports = bring(life, j.net),
  options = settings(saves),
  offline = watchOffline(life.seen)
const hud = document.getElementById('hud')!,
  ui = travelUI(j, hud, options.keyLabel),
  trucks = truckUI(j)
await world.prepare(j.point.x, j.point.z)
const scene = new Scene(world, box),
  { focus, draw, refresh } = travelView(j, scene)
scene.stream(focus(), true)

// ---- what to do here. The goal changes with the place, so every arrival says it, a lost player is reminded, and pause shows it
const note = makeLowerThird(document.body, options.keyLabel),
  lost = makeLost(),
  sec = () => performance.now() / 1000
const touchControls = controls(j, box, hud, () => lost.touch(sec()))
let here: RoleId | 'road' = 'road',
  quiet = false // a map, a card or a pause screen is up
const onRoad = () => {
  note.show(j.goal)
  lost.arrive(sec())
  ui.update(performance.now(), true)
  if (!j.ticket && !j.s.crossing && j.doors.length) stage.warm(j.doors[0].c.id)
}
const watch = setInterval(() => {
  if (!options.values.reminders || quiet || document.hidden) return lost.quiet(sec())
  if (here === 'road') {
    if (j.moving && j.s.truck?.mode !== 'driver') return lost.quiet(sec())
    const n = lost.look(sec(), j.s.stop + (j.moving ? Math.floor(j.ride.d / 20) : ''), [j.point.x, j.point.z])
    if (n) note.show({ ...j.goal, kind: 'remind', stayS: 6, keys: n > 1 ? j.goal.keys.slice(0, 1) : [] })
    return
  }
  // The game saves itself every few seconds. Reading that is enough: nothing in it is disturbed
  const run = stage.saved(here)
  if (!run) return
  const n = lost.look(sec(), JSON.stringify(role(here).progress(run)), role(here).at(run))
  if (n) note.show(reminding(here, run, n))
}, 1000)

const log: string[] = []
const stage = makeStage(life, box, {
  ready: (id) => {
    offline.request(id)
    log.push('ready ' + id)
    here = id
    started = true
    render('')
    const been = life.seen[id] ?? 0
    life.seen[id] = been + 1
    saved.now()
    note.show(arriving(id, stage.saved(id), been))
    lost.arrive(sec())
  },
  failed: (id) => {
    log.push('failed ' + id)
    stage.close()
    resumeId = 'road'
    render('failed')
  },
  title: () => be('road'),
  map: () => action('map'),
  paused: (id, up) => {
    quiet = up
    if (up) note.show(paused(id, stage.peek(id)))
    else if (note.showing === 'pause') note.hide()
  },
  touched: () => lost.touch(sec()),
  changed: () => saved.now(),
})
const saved = autosave(saves, () => {
  if (!started) return null
  j.snapshot()
  return life
})
const mapKey = document.querySelector<HTMLButtonElement>('#switch')!
let screen = '',
  started = false,
  canResume = !!previous,
  who = life.who,
  selected = 1,
  target = 'road',
  resumeId = resumeAt
const position = () => [j.point.x, j.point.z]
let returnTo = 'title',
  origin = position(),
  boardFor = ''
const where = () => j.where
j.announce = (key) => note.show({ kind: 'arrive', stayS: T.noticeS, place: j.here.en, ...ROAD[key] })
j.onChange = () => {
  onRoad()
  saved.now()
  if (j.s.receipt) render('work')
}
function render(next: string) {
  if (screen === 'settings' && next === 'pause') ui.update(performance.now(), true)
  screen = next
  if ((next === 'map' || next === 'trades') && selected) stage.warm(ROLES[selected - 1].id)
  j.keys.clear()
  hud.hidden = !!screen || stage.open
  touchControls()
  quiet = !!screen
  bar.dataset.screen = screen
  bar.scrollTop = 0
  note.hide()
  mapKey.hidden = !!screen
  const at = resumeId === 'road' ? where() : role(resumeId).place
  bar.innerHTML =
    screen === 'title'
      ? home(
          canResume ? at : '',
          saves.persistent,
          btn('bring', 'Bring old saves', 'ink', 'upload') +
            btn('settings', 'Settings', 'ink', 'gear') +
            btn('credits', 'Credits'),
        )
      : screen === 'settings'
        ? options.page(offline.status)
        : screen === 'credits'
          ? credits()
          : screen === 'bring'
            ? imports.page(canResume)
            : screen === 'album'
              ? album(saves)
              : screen === 'about'
                ? about
                : screen === 'new'
                  ? setup(who, canResume)
                  : screen === 'work' || screen === 'history'
                    ? work(j, screen === 'history')
                    : screen === 'board'
                      ? ui.terminal(boardFor)
                      : screen === 'pause'
                        ? pause(
                            life,
                            where(),
                            btn('album', 'Album') +
                              btn('settings', 'Settings') +
                              btn('share', 'Share card') +
                              btn('backup', 'Save a copy'),
                          )
                        : screen === 'map' || screen === 'trades'
                          ? atlas(
                              screen,
                              selected,
                              life,
                              position(),
                              where(),
                              stage.peek,
                              screen === 'map' && started ? ui.map(ROLES[selected - 1]?.stops[0]) : '',
                            )
                          : screen === 'lift'
                            ? lift(role(target), origin)
                            : screen === 'failed'
                              ? panel(
                                  'ink',
                                  title('Could not open ' + role(target).place + '. You can return to your journey.') +
                                    btn('back', 'Go back', 'mustard'),
                                )
                              : ''
  if (next === 'work' && !j.moving && j.doors.length) stage.warm(j.doors[0].c.id)
  if (next === 'title')
    for (const c of ROLES) {
      const portrait = new Image()
      portrait.src = 'img/person_' + c.id + '_' + life.who + '.png'
    }
  if (screen === 'pause') note.show({ ...j.goal, kind: 'pause', stayS: 0 })
  bar.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
}
function be(id: string) {
  if (!started && !canResume) {
    target = id
    render('new')
    return
  }
  started = canResume = true
  stage.close()
  here = 'road'
  resumeId = id
  if (id === 'road') {
    refresh(stage.saved)
    render('')
    lost.arrive(sec())
    onRoad()
    saved.now()
  } else {
    target = id
    render('lift')
    stage.show(id)
  }
}
function action(a: string) {
  const [cmd, id] = a.split(':')
  if (cmd === 'settings' || cmd === 'credits') {
    render(cmd)
  } else if (cmd === 'set') {
    options.change(id)
    render('settings')
  } else if (cmd === 'share') void share(j)
  else if (cmd === 'backup') {
    saved.now()
    const a = document.createElement('a')
    a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(saves.exportAll())
    a.download = 'open-bengal.txt'
    a.click()
  } else if (cmd === 'photo') {
    draw(performance.now())
    const ok = capture(saves, scene.renderer.domElement, j.where + ' · ' + dayAndTime(j.s.t))
    note.show({
      kind: 'remind',
      goal: ok ? 'Photo added to your album.' : 'Could not save this photo.',
      keys: [],
      stayS: 3,
    })
  } else if (cmd === 'bring') {
    imports.clear()
    render('bring')
  } else if (cmd === 'scan' || cmd === 'paste') {
    if (cmd === 'scan') imports.scan()
    else imports.paste(document.querySelector<HTMLTextAreaElement>('#tradeText')!.value)
    render('bring')
  } else if (cmd === 'restore') {
    const copy = imports.backup
    if (!copy) return
    if (!saves.saveRun(copy)) {
      imports.failed()
      render('bring')
      return
    }
    Object.assign(life, copy)
    j.reset()
    who = life.who
    resumeId = 'road'
    canResume = true
    imports.clear()
    render('title')
  } else if (cmd === 'copy') {
    if (imports.take(id)) {
      if (!canResume) {
        target = 'road'
        render('new')
        return
      }
      saves.saveRun(life)
      refresh(stage.saved)
    }
    render('bring')
  } else if (cmd === 'enter' || cmd === 'trade') {
    if (cmd === 'enter' && j.ticket) j.leave()
    origin = position()
    be(id)
  } else if (cmd === 'gate') gate(j)
  else if (cmd === 'ashore') j.leave()
  else if (cmd === 'stamp') stamp(j)
  else if (cmd === 'cross') cross(j)
  else if (cmd === 'exchange' || cmd === 'ferry') {
    if (!(cmd === 'exchange' ? exchange(j) : boardFerry(j)))
      note.show({ kind: 'remind', goal: 'Not enough taka.', keys: [], stayS: 4 })
    saved.now()
  } else if (cmd === 'job') {
    if (j.ticket) j.leave()
    take(j, jobs(j)[Number(id)])
    saved.now()
    render('work')
  } else if (cmd === 'more') {
    j.s.receipt = null
    render('work')
  } else if (cmd === 'errand') errand(j)
  else if (cmd === 'lamp' || cmd === 'pass') {
    if (cmd === 'lamp') j.advance(WORK.lampMin)
    j.s.event = null
    onRoad()
    saved.now()
  } else if (cmd === 'egg' || cmd === 'meal') {
    if (j.pay(cmd === 'egg' ? WORK.eggTk : T.mealTk)) j.s.needs[0] = 1
  } else if (cmd === 'truck') {
    render('truck')
    bar.innerHTML = trucks.screen(id)
  } else if (cmd === 'mount') {
    if (trucks.take(id)) be('road')
    else note.show({ kind: 'remind', goal: 'Take a free lift as helper instead.', stayS: 4, keys: [] })
  } else if (['hold', 'wave', 'ropes', 'horn'].includes(cmd)) callGap(j, cmd === 'wave' ? 'go' : cmd)
  else if (cmd === 'board') {
    boardFor = id || ''
    render('board')
  } else if (cmd === 'buy') {
    if (j.s.cargo?.job.size === 'load') action('truck:' + j.s.cargo.job.to)
    else if (ui.buy(Number(id))) be('road')
    else note.show({ kind: 'remind', goal: 'You need more taka for this fare.', keys: [], stayS: 4 })
  } else if (cmd === 'wait') {
    j.advance(T.boardWaitMin)
    render('board')
  } else if (cmd === 'down') {
    if (j.s.dwell) j.leave()
    else if (j.s.truck) j.roadside()
    else {
      j.s.down = !j.s.down
      onRoad()
    }
  } else if (cmd === 'sleep') {
    if (j.s.crossing) {
      if (j.s.crossing === 'ferry') j.s.sleep = !j.s.sleep
      return
    }
    if (j.s.truck?.mode === 'driver') return
    if (j.s.dwell) j.depart()
    else if (j.moving) {
      j.s.sleep = !j.s.sleep
      onRoad()
    } else {
      j.s.sleep = true
      j.advance(T.sleepMin)
      j.s.sleep = false
      onRoad()
    }
  } else if (cmd === 'look') j.look = !j.look
  else if (cmd === 'food' || cmd === 'water') {
    const food = cmd === 'food'
    if (j.pay(food ? T.foodTk : T.waterTk)) j.s.needs[food ? 0 : 1] = 1
    else note.show({ kind: 'remind', goal: 'You need more taka.', keys: [], stayS: 4 })
  } else if (cmd === 'new') {
    target = 'road'
    who = life.who
    render('new')
  } else if (cmd === 'who') {
    who = id === 'm' ? 'm' : 'f'
    render('new')
  } else if (cmd === 'start') {
    const pending = canResume ? {} : life.shelves
    Object.assign(life, newLife(newSeed(), who), { shelves: pending })
    j.reset()
    origin = position()
    started = canResume = true
    saved.now()
    be(target)
  } else if (cmd === 'resume') be(resumeId)
  else if (cmd === 'cancel' || cmd === 'road') be('road')
  else if (cmd === 'title') {
    saved.now()
    started = false
    resumeId = 'road'
    render('title')
  } else if (cmd === 'back') {
    if (['settings', 'credits', 'album', 'bring'].includes(screen)) render(started ? 'pause' : 'title')
    else if (screen === 'work' || screen === 'history') {
      j.s.receipt = null
      render('')
      onRoad()
      saved.now()
    } else if (screen === 'map' || screen === 'trades' || screen === 'failed') {
      if (returnTo === 'title') render('title')
      else if (returnTo === 'pause') render('pause')
      else be(returnTo)
    } else if (screen === 'pause' || screen === 'board' || screen === 'truck') render('')
    else render('title')
  } else if (cmd === 'map' || cmd === 'trades') {
    if (!['map', 'trades', 'failed'].includes(screen)) {
      returnTo = screen === 'pause' ? 'pause' : !started ? 'title' : here
      origin = position()
      if (stage.open) {
        const c = role(here),
          run = stage.peek(here)
        if (run) origin = c.at(run)
        selected = ROLES.indexOf(c) + 1
        stage.close()
        here = 'road'
        window.focus()
      }
    }
    if (!selected && cmd === 'map') selected = 1
    render(cmd)
  } else if (cmd === 'pick') {
    selected = ROLES.findIndex((c) => c.id === id) + 1
    render(screen)
  } else if (cmd === 'prev' || cmd === 'next') {
    const order = ROLES.map((_, i) => i + 1)
    if (screen === 'map') order.sort((a, b) => ROLES[a - 1].pin[0] - ROLES[b - 1].pin[0])
    else order.unshift(0)
    selected = order[(order.indexOf(selected) + (cmd === 'next' ? 1 : -1) + order.length) % order.length]
    render(screen)
  } else if (cmd === 'go') be(ROLES[selected - 1]?.id || 'road')
  else render(cmd)
}
bar.onchange = async (e) => {
  const input = e.target as HTMLInputElement
  if (input.id === 'tradeFile') {
    const file = input.files?.[0]
    if (file) {
      imports.paste(file.size > 2000000 ? '' : await file.text())
      if (screen === 'bring') render('bring')
    }
    return
  }
  const el = e.target as HTMLSelectElement
  if (el.id === 'destination') {
    boardFor = el.value
    bar.innerHTML = ui.terminal(boardFor)
  }
}
hud.onclick = (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a) {
    lost.touch(sec())
    action(a)
  }
}
bar.onclick = (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a && screen !== 'lift') action(a)
  else if (a === 'cancel') be('road')
}
bar.addEventListener(
  'error',
  (e) => {
    const img = e.target
    if (img instanceof HTMLImageElement && img.src.includes('/person_') && !img.src.includes('/person_road_'))
      img.src = 'img/person_road_' + (screen === 'new' ? who : life.who) + '.png'
  },
  true,
)
mapKey.onclick = () => action('map')
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
  if (screen === 'settings' && options.pending && e.code !== 'KeyK') {
    e.preventDefault()
    options.bind(e.code)
    render('settings')
    return
  }
  const k = screen && screen !== 'work' ? e.code : options.keyFor(e.code),
    menu = screen === 'map' || screen === 'trades'
  if (k === 'KeyK') {
    e.preventDefault()
    if (screen === 'lift') be('road')
    if (options.pending) options.bind('Escape')
    action(menu ? 'back' : 'map')
    return
  }
  if (stage.open) return
  if (!screen) {
    lost.touch(sec())
    j.keys.add(k)
    if (j.s.roadside && k !== 'Escape') {
      if (k === 'KeyE') action('down')
      if (k === 'KeyP') action('photo')
      return
    }
    if (j.s.crossing && k !== 'Escape') {
      if (k === 'KeyE' && j.s.crossing === 'ghat') action('ferry')
      if (k === 'KeyE' && j.s.crossing === 'border') action('exchange')
      if (k === 'KeyC') action('look')
      if (k === 'Enter') action(j.s.stamp ? 'cross' : 'stamp')
      if (k === 'KeyZ') action('sleep')
      return
    }
    if (j.s.truck) {
      if (k === 'KeyR') action('ropes')
      if (k === 'KeyH') action('horn')
      if (j.s.truck.mode === 'helper' && j.s.event?.kind === 'gap' && (k === 'KeyA' || k === 'KeyD'))
        action(k === 'KeyA' ? 'hold' : 'wave')
    } else if (!j.ticket && k === 'KeyT') action('truck')
    const event = j.s.event?.kind
    if (k === 'KeyP') action('photo')
    if (k === 'KeyJ') return action('work')
    if (event === 'hawker' && e.key === '1') action('egg')
    if (event === 'hawker' && e.key === '2') action('water')
    if (event === 'seatmate' && k === 'Enter') action('errand')
    if (event === 'seatmate' && k === 'KeyX') action('pass')
    if (k === 'KeyE')
      action(!j.moving && j.near ? 'enter:' + j.near.c.id : event === 'puncture' ? 'lamp' : j.ticket ? 'down' : 'board')
    if (k === 'KeyZ') action('sleep')
    if (k === 'KeyC') action('look')
  }
  if (screen === 'board' && Number(e.key) > 0 && !(e.target instanceof HTMLSelectElement))
    action('buy:' + (Number(e.key) - 1))
  if (screen === 'work' && k === 'KeyJ') action('back')
  else if (k === 'Escape' && screen !== 'title') action(screen ? 'back' : 'pause')
  else if (menu && k === 'Tab') {
    e.preventDefault()
    action(screen === 'map' ? 'trades' : 'map')
  } else if (menu && ['ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD'].includes(k))
    action(k === 'KeyD' || k === 'ArrowRight' ? 'next' : 'prev')
  else if (menu && Number(e.key) > 0 && Number(e.key) <= ROLES.length + 1) be(ROLES[Number(e.key) - 2]?.id || 'road')
  else if (menu && k === 'KeyB') action('go')
  else if (k === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
    if (menu) action('go')
    else if (screen === 'title') action(canResume ? 'resume' : 'new')
    else if (screen === 'new') action('start')
  }
})

addEventListener('keyup', (e) => j.keys.delete(options.keyFor(e.code)))
addEventListener('blur', () => j.keys.clear())
// Fixed steps, drawing once per frame. Sleep still visits each stop.
let then = performance.now(),
  owed = 0
const tick = (n: number) => {
  for (let i = 0; i < n && !quiet; i++) j.tick(T.minStepS)
  const p = j.point
  world.stream(p.x, p.z, p.yaw)
}
const frame = (now: number) => {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - then) / 1000)
  then = now
  sound.update(j, started && !screen && !stage.open && !document.hidden, options.values)
  if (stage.open || document.hidden) return
  if (quiet) {
    if (screen === 'pause') draw(now)
    return
  }
  touchControls()
  ui.update(now)
  owed += dt * (j.s.sleep ? T.sleepRate : 1)
  const n = Math.floor(owed * 60)
  owed -= n / 60
  tick(n)
  draw(now)
}
requestAnimationFrame(frame)
render('title')
// For the checks in handover/tools. Keep these names.
Object.assign(window, {
  life,
  stage,
  log,
  scene,
  world,
  tick,
  draw,
  note,
  lost,
  watch,
  ride: () => j.ride,
  journey: j,
  setSlow: (v: boolean) => (j.slow = v),
  cousinOf: role,
  cousinPin: (id: RoleId) => country(role(id).pin[0], role(id).pin[1]),
})
