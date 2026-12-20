import { Sound } from './audio/sound'
import { options, applySettings } from './ui/settings'
import { gamepad } from './ui/input'
import './ui/game.css'
import * as THREE from 'three'
import type { Home } from './rules/world'
import { Voyage, startRun, type State } from './sim/voyage'
import { Sea } from './render/sea'
import { connect, down, steer } from './ui/input'
import { panelCss } from './ui/pixel.js'
import { Screens, storage, el } from './ui/screens'
import { autosave } from './ui/autosave'
document.head.appendChild(document.createElement('style')).textContent = panelCss()
async function boot() {
  const [meta, bin] = await Promise.all([
    fetch('world/home.json').then((r) => r.json()),
    fetch('world/home.bin').then((r) => r.arrayBuffer()),
    document.fonts.load('700 18px "Anek Bangla"'),
  ])
  const home: Home = { ...meta, data: new Int16Array(bin) }

  const saves = storage(),
    saved = saves.loadRun()
  Object.assign(options, saves.settings())
  applySettings()
  const sound = new Sound()
  const unlock = () => {
    sound.enabled = options.sound
    sound.unlock()
  }
  document.addEventListener('pointerdown', unlock)
  document.addEventListener('keydown', unlock)
  const resumed = saved?.weather?.danger && saved.quiet ? (JSON.parse(saved.quiet) as State) : saved
  let r = resumed
      ? Object.assign(startRun(resumed.seed, resumed.season), resumed)
      : startRun('ilish-4821', 'winter'),
    game = new Voyage(r, home, !saved),
    sea = new Sea(game.world, home, game.sky)
  await sea.init(r.boat.x, r.boat.z, r.who)
  const ui = new Screens(game, saves)
  ui.launch = (next) => {
    r = next
    game = new Voyage(r, home, true)
    ui.game = game
    void sea.switchCaptain(next.who)
    game.open = (p) => ui.show(p)
    game.save = () => ui.save()
    ui.mark = undefined
    ui.routeGuide.id = ''
    sea.reset(game.world, home, game.sky)
    ui.show('')
    ui.save()
  }
  window.onresize = () => sea.resize()
  const key = (k: string) => +down.has('Key' + k)
  const press = (code: string) => ui.press(code)
  connect(press)
  el('pad').insertAdjacentHTML(
    'afterbegin',
    '<button class="btn p-ink" data-key="ShiftLeft">Cruise</button><button class="btn p-ink" data-key="Space">Wait</button>',
  )
  autosave(
    {
      saveRun: () => {
        ui.save()
        return true
      },
    },
    () => (ui.active ? r : null),
  )
  el('loading').remove()
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.active && !ui.page) {
      ui.save()
      ui.show('pause')
      void sound.ctx?.suspend()
    }
  })
  ui.show('title')
  const timer = new THREE.Timer()
  timer.connect(document)
  const step = 1 / 60,
    prev = { ...r.boat },
    view = { ...r.boat },
    input = { axis: 0, turn: 0, action: false, wait: false, bail: false, row: false, trim: 0 }
  let accum = 0,
    redraw = 0
  function frame(ms: number) {
    timer.update(ms)
    const dt = Math.min(0.25, timer.getDelta()),
      b = r.boat
    if (Math.hypot(prev.x - b.x, prev.z - b.z) > 32) Object.assign(prev, b)
    accum += dt
    const stick = gamepad(press)
    if (r.net?.phase !== 'haul') ui.tapping = false
    input.axis = key('W') - key('S')
    input.turn = steer || key('D') - key('A')
    input.action = ui.tapping || !!key('E')
    input.wait = down.has('Space')
    input.bail = !!key('B')
    input.row = !!key('R')
    input.trim = stick || key('E') - key('Q')
    while (accum >= step) {
      Object.assign(prev, b)
      if (!ui.paused) {
        game.step(step, input)
      }
      accum -= step
    }
    const alpha = accum / step
    view.x = prev.x + (b.x - prev.x) * alpha
    view.z = prev.z + (b.z - prev.z) * alpha
    view.ry = prev.ry + (b.ry - prev.ry) * alpha
    sea.steady = options.steady
    if (ui.active && (!ui.paused || ms >= redraw)) sea.draw(view, r.move, r.t, dt, game)
    if (ms >= redraw) {
      ui.hud()
      sound.enabled = options.sound
      sound.musicOn = options.music
      sound.update(game, ui.active && !ui.paused)
      redraw = ms + 175
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
boot().catch((e) => {
  if (el('loading')) el('loading').textContent = 'Could not load Kuakata. Enable WebGL and reload.'
  console.error(e)
})
