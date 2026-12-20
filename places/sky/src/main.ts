import { Sound } from './audio/sound'
import { prefs, apply } from './ui/preferences'
import { settings, labels, bindings } from './ui/settings'
import { credits } from './ui/credits'
import { savePNG } from './ui/png'
import { Sky } from './render/weather'
import { flock } from './sim/weather'
import { cargo, equipment } from './sim/rescue'
import { traffic } from './render/traffic'
import { Effects, registerHomes } from './render/hazards'
import { perimeter } from './sim/hazards'
import { planning } from './ui/planning'
import { aircraft } from './sim/flight'
import { Timer, Vector3 } from 'three'
import './ui/pixel.css'
import './ui/game.css'
import { World, fronts } from './world/world'
import { Scene } from './render/scene'
import { STEP_S, VIEW, GUN, HAZARD, PAD } from './tuning'
import { hud, screen, btn, panel, prepareMap } from './ui/parts'
import { updateHud } from './ui/hud'
import { panelCss } from './ui/pixel'
import { controls, steer, keys, gamepad, trigger } from './ui/input'
import * as ui from './ui/screens'
import { step, promise, service, fresh, begin, type Run } from './sim/run'
import { siteOf } from './dispatch/front'
import { summary, nextDay, endDay, takeCard } from './dispatch/tour'
import { newSeed } from './dispatch/rng'
import { makeSaves, autosave } from './dispatch/save'

document.head.appendChild(document.createElement('style')).textContent = panelCss()
const w = new World(),
  saves = makeSaves(),
  timer = new Timer()
const audio = new Sound()
let backToGame = false,
  bind = '',
  ready = false
Object.assign(prefs, saves.settings())
apply()
function storePrefs() {
  apply()
  saves.saveSettings(prefs)
  if (r) r.T.guns = prefs.smoke ? 'smoke' : 'on'
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  setTimeout(
    () =>
      navigator.serviceWorker
        .register('./sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => {
          ready = true
        })
        .catch(() => {}),
    12000,
  )
}
addEventListener(
  'keydown',
  (e) => {
    if (!bind) return
    e.preventDefault()
    if (e.code !== 'Escape') {
      const other = Object.keys(prefs.keys).find((k) => prefs.keys[k] === e.code)
      if (other) delete prefs.keys[other]
      prefs.keys[bind] = e.code
    }
    bind = ''
    storePrefs()
    display('keys', bindings())
  },
  true,
)
let sky: Sky,
  effects: Effects,
  view: Scene,
  r: Run,
  last: Run['f'],
  render: Run['f'],
  acc = 0,
  update = 0,
  mode = 'loading'
const save = autosave(saves, () =>
  r && ['play', 'map', 'pause', 'report', 'morning', 'moved', 'cards'].includes(mode) && !r.T.over ? r : null,
)
function display(m: string, s = '') {
  trigger.held = trigger.mouse = false
  if (m === 'play') audio.init()
  else audio.mute()
  mode = m
  screen.className = m
  screen.innerHTML = s
  hud.hidden = !['play', 'pause'].includes(m)
  hud.inert = m !== 'play'
  keys.clear()
}
function title() {
  display('title-screen', ui.title(saves))
}
function play() {
  update = 0
  display('play')
}
function pause() {
  save.now()
  display(
    'pause',
    panel(
      ui.heading('Paused') +
        btn('Resume', 'play', 'mustard') +
        btn('Flight map', 'map') +
        btn('Lamp · ' + (r.lamp ? 'On' : 'Off'), 'lamp') +
        btn('Smoke only · ' + (r.T.guns === 'smoke' ? 'On' : 'Off'), 'smoke') +
        btn('Settings', 'settings') +
        btn('Save flight PNG', 'png') +
        btn('Save and quit', 'quit') +
        r.log.slice(0, 4).join('<br>'),
    ),
  )
}
async function enter(run: Run) {
  display('loading', panel('Preparing the flight…'))
  try {
    view ??= new Scene(w)
    effects ??= new Effects(view.scene)
    sky ??= new Sky(view)
    w.season = run.T.season
    if (run.phase === 'moved' || run.phase === 'transfer') await w.countries()
    await Promise.all([
      w.prepareFront(fronts.find((f) => f.key === run.T.front)!),
      w.prepare(run.f.x, run.f.z),
    ])
    r = run
    r.T.guns = prefs.smoke ? 'smoke' : 'on'
    r.birds = flock(w)
    r.weak ??= 0
    r.lamp ??= true
    r.gear ??= equipment()
    w.clearings = r.D.plan.tasks.flatMap((t) => (t.at ? [t.at] : []))
    r.haz ??= perimeter(w.front)
    registerHomes(w)
    if (r.haz.grace === HAZARD.recoverS) {
      const p = r.f,
        x = p.x - HAZARD.resumeM * Math.sin(p.yaw),
        z = p.z - HAZARD.resumeM * Math.cos(p.yaw)
      if (w.inside(x, z)) {
        p.x = x
        p.z = z
      }
      r.D.heli.x = p.x
      r.D.heli.z = p.z
      r.D.heli.at = ''
      p.landed = false
      p.settle = 0
      p.vx = p.vz = p.speed = 0
      p.up = 34
      p.y = w.ground(p.x, p.z) + 34
      r.haz.safe = 3
    }
    last = { ...r.f }
    render = { ...r.f }
    await view.init(r.f)

    prepareMap(w)
    view.draw(r.f, r.D.t, r.walk, r.D.heli.teams)
    if (r.phase === 'report') display('report', ui.report(r))
    else if (r.phase === 'morning') morning()
    else if (r.phase === 'moved')
      display(
        'moved',
        panel(
          ui.heading('The front moves') +
            w.front.en +
            btn('Fly there', 'transfer', 'mustard') +
            btn('Skip flight', 'skip'),
        ),
      )
    else play()
    save.now()
  } catch (e) {
    console.error(e)
    display(
      'failed',
      panel('Unable to load flight. Check WebGL and your connection.' + btn('Title', 'title')),
    )
  }
}
function morning() {
  r.phase = 'morning'
  display('morning', planning(w, r, true))
  save.now()
}
function act(a: string) {
  if (a === 'start' || a === 'resume' || a.startsWith('park:')) audio.init()
  if (mode === 'loading') return
  if (a === 'title' || a === 'quit') {
    save.now()
    title()
    return
  }
  if (a === 'new') {
    display('setup', ui.setup(newSeed()))
    return
  }
  if (a === 'start') {
    const value = (id: string) => (document.getElementById(id) as HTMLInputElement).value
    const seed =
      value('seed')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '') || newSeed()
    void enter(
      fresh(
        fronts.find((f) => f.key === value('front'))!,
        seed,
        value('season') as import('./tuning').Season,
      ),
    )
    return
  }
  if (a === 'resume') {
    const old = saves.loadRun() as Run
    if (old.haz?.shots.some((q) => q.active) || old.haz?.door) {
      old.haz.grace = HAZARD.recoverS
      old.guide = false
      for (const q of old.haz.shots) q.active = false
    }
    void enter(old)
    return
  }
  if (a === 'settings') {
    if (mode === 'pause' || mode === 'title-screen') backToGame = mode === 'pause'
    display('settings', settings(ready))
    return
  }
  if (a === 'credits') {
    display('credits', panel(ui.heading('Credits') + credits + btn('Back', 'title', 'mustard')))
    return
  }
  if (a.startsWith('toggle:')) {
    const k = a.slice(7) as keyof typeof labels
    prefs[k] = !prefs[k]
    storePrefs()
    display('settings', settings(ready))
    return
  }
  if (a === 'defaults') {
    prefs.keys = {}
    storePrefs()
    display('keys', bindings())
    return
  }
  if (a === 'keys') {
    display('keys', bindings())
    return
  }
  if (a.startsWith('bind:')) {
    bind = a.slice(5)
    display('bind', panel('Press a key or Esc to cancel.'))
    return
  }
  if (a === 'done') {
    if (backToGame) pause()
    else title()
    return
  }
  if (a === 'how') {
    display(a, ui.how())
    return
  }
  if (a === 'about') {
    display(a, ui.about())
    return
  }
  if (a === 'past') {
    display(
      a,
      panel(
        ui.heading('Past tours') +
          (saves
            .runs()
            .map((s, i) =>
              !s.seed
                ? '<span>' + s.score + ' points</span>'
                : btn(s.score + ' · ' + s.days + ' days · Fly again', 'again' + i),
            )
            .join('') || 'No finished tours yet.') +
          btn('Export', 'export') +
          btn('Import history', 'import') +
          btn('Back', 'title', 'mustard'),
      ),
    )
    return
  }
  if (a === 'import' || a === 'export') {
    display(
      a,
      panel(
        ui.heading(a === 'export' ? 'Copy your save' : 'Add past tours') +
          'Safari may clear saves after seven days away. Keep a copy.<textarea aria-label="Save code" rows="4"></textarea>' +
          (a === 'import' ? btn('Add tours', 'add', 'mustard') : '') +
          btn('Back', 'past'),
      ),
    )
    if (a === 'export') {
      const area = document.querySelector('textarea')!
      area.value = saves.exportAll()
      area.select()
    }
    return
  }
  if (a === 'add') {
    const res = saves.importAll(document.querySelector('textarea')!.value)
    display(a, panel((res.ok ? res.added + ' tours added' : 'Invalid save code') + btn('Back', 'past')))
    return
  }
  if (a.startsWith('again')) {
    const row = saves.runs()[+a.slice(5)]
    if (typeof row.seed === 'string' && /^[a-z0-9-]{1,32}$/i.test(row.seed))
      void enter(fresh(fronts.find((f) => f.key === row.start) || w.front, row.seed, row.season))
    return
  }
  if (!r) return
  if (a === 'png') {
    void savePNG({ ...summary(r.T), track: r.T.track }, w.front)
    return
  }
  if (a === 'share') {
    const text = `Pokkhiraj | ${r.T.score} points · ${r.T.stats.held} posts held · https://tanzir71.github.io/pokkhiraj/`
    if (navigator.share) void navigator.share({ text }).catch(() => {})
    else display(a, panel(text + btn('Back', 'past')))
    return
  }
  if (a === 'lamp') {
    r.lamp = !r.lamp
    if (mode === 'pause') pause()
    return
  }
  if (a === 'smoke') {
    prefs.smoke = !prefs.smoke
    storePrefs()
    pause()
    return
  }
  if (a === 'cards') {
    display(a, ui.upgrades(r))
    return
  }
  if (a.startsWith('card')) {
    takeCard(r.T, ui.choices(r)[+a.slice(4)])
    const { moved } = nextDay(r.T, fronts)
    const run = begin(
      fronts.find((f) => f.key === r.T.front)!,
      r.T,
    )
    if (moved) {
      run.phase = 'moved'
      run.f = aircraft(r.f, r.T.heli)
      run.origin = w.front.key
    }
    void enter(run)
    return
  }
  if (a === 'play' || (a === 'pause' && ['pause', 'map'].includes(mode))) {
    play()
    return
  }
  if (a === 'map' && ['pause', 'play', 'map'].includes(mode)) {
    if (mode === 'map') {
      play()
      return
    }
    display('map', planning(w, r, false))
    return
  }
  if (a === 'transfer') {
    r.phase = 'transfer'
    r.notice = 'Ferry flight to ' + w.front.en + '. Steer to take over.'
    r.guide = true
    r.target = 'base'
    play()
    return
  }
  if (a === 'skip') {
    r.f = aircraft(r.D.heli, r.T.heli)
    morning()
    return
  }
  if (a.startsWith('inspect:')) {
    document.getElementById('inspect')!.textContent = siteOf(w.front, r.D, a.slice(8)).en
    return
  }
  if (a.startsWith('park:')) {
    r.T.track = []
    r.T.parkAt = a.slice(5)
    const run = begin(w.front, r.T)
    run.phase = 'play'
    run.target = run.D.plan.posts[0]
    void enter(run)
    return
  }
  if (a.startsWith('to:')) {
    r.target = a.slice(3)
    r.guide = true
    play()
    return
  }
  if (mode !== 'play') return
  if (a === 'pause') pause()
  if (a === 'height') r.f.high = !r.f.high
  if (a === 'guide') r.guide = !r.guide
  if (a.startsWith('Digit')) promise(w, r, +a.slice(5) - 1)
  if (a === 'load') r.expanded = true
  if (a === 'space' && r.f.landed && !r.expanded && !r.D.heli.teams) service(w, r, 'board')
  if (a === 'ready' || a === 'space') r.expanded = false
  if (['act', 'discard', 'crate', 'drums'].includes(a)) cargo(w, r, a)
  if (a === 'drop') cargo(w, r, 'discard')
  if (a === 'act') service(w, r, 'pickup')
  if (['board', 'fuel', 'add', 'off', 'dump', 'pickup'].includes(a)) service(w, r, a)
}
const marker = document.getElementById('nestbar')!,
  point = new Vector3()
function nestProgress() {
  const h = r.haz
  marker.hidden = !h.door
  if (!h.door) return
  point.set(h.lockX, w.ground(h.lockX, h.lockZ) + 7, h.lockZ).project(view.camera)
  marker.style.left = (point.x + 1) * 50 + '%'
  marker.style.top = (1 - point.y) * 50 + '%'
  marker.firstElementChild!.setAttribute('style', 'transform:scaleX(' + h.aim / GUN.aimS + ')')
}
function frame() {
  timer.update()
  gamepad(act)
  if (mode === 'play' && !document.hidden && !(innerWidth < innerHeight && innerWidth <= 900)) {
    const { D, T, f } = r
    acc += Math.min(0.1, timer.getDelta())
    while (acc >= STEP_S && mode === 'play') {
      acc -= STEP_S
      Object.assign(last, f)
      if (r.haz.grace > 0) {
        r.haz.grace -= STEP_S
        continue
      }
      const input = steer(f, w, r.guide ? siteOf(w.front, D, r.target) : undefined)
      const dx = (((trigger.x - innerWidth / 2) * f.view) / innerHeight) * Math.SQRT1_2
      const dy = (((trigger.y - innerHeight / 2) * f.view) / innerHeight) * Math.sqrt(1.5)
      const lead = ((VIEW.aheadShare - 0.5) * f.view) / 100
      let aim = trigger.mouse
        ? { x: f.x + f.vx * lead + dx + dy - f.up * 0.65, z: f.z + f.vz * lead - dx + dy - f.up * 0.65 }
        : undefined
      if (!trigger.mouse && (trigger.padX || trigger.padY)) {
        let best = Math.cos((PAD.aimConeDeg * Math.PI) / 180)
        aim = { x: Infinity, z: Infinity }
        for (const nest of r.haz.nests) {
          const dx = nest.x - f.x,
            dz = nest.z - f.z
          const u = (dx - dz) * Math.SQRT1_2,
            v = (dx + dz) / Math.sqrt(6)
          const dot =
            (trigger.padX * u + trigger.padY * v) /
            (Math.hypot(u, v) * Math.hypot(trigger.padX, trigger.padY))
          if (dot > best) {
            aim = nest
            best = dot
          }
        }
      }
      if (
        r.phase === 'play' &&
        (!T.track.length || Math.hypot(T.track.at(-1)![0] - f.x, T.track.at(-1)![1] - f.z) > 110)
      ) {
        T.track.push([Math.round(f.x), Math.round(f.z)])
      }
      const changed = step(w, r, { ...input, fire: keys.has('KeyF') || trigger.held, aim })
      if (r.phase === 'morning') {
        morning()
        break
      }
      if (D.over) {
        if (T.over) {
          saves.addRun(summary(T, Date.now()))
          saves.clearRun()
          display('over', ui.over(r, w.front))
        } else {
          endDay(T, D)
          r.phase = 'report'
          display('report', ui.report(r))
          save.now()
        }
      } else if (changed) save.now()
    }
    w.stream(f.x, f.z, f.yaw)
    Object.assign(render, f)
    for (const k of ['x', 'y', 'z', 'yaw', 'bank', 'pitch', 'view'] as const)
      render[k] = last[k] + ((f[k] - last[k]) * acc) / STEP_S
    if (prefs.reduced) {
      render.bank = render.pitch = 0
      render.view = 135
    }
    view.draw(render, D.t, r.walk, D.heli.teams + D.heli.tired, (v) => {
      v.signals(D)
      effects.draw(v, r)
      traffic(v, r, effects)
      sky.draw(v, r)
    })
    nestProgress()
    if (D.t >= update) {
      update = r.phase === 'transfer' ? 0 : D.t + 0.1
      updateHud(w, r)
      audio.update(w, r)
    }
  }
  requestAnimationFrame(frame)
}
controls(act)
timer.connect(document)
document.fonts.load('700 20px "Anek Bangla"').then(title)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') pause()
})
frame()
