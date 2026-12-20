import { drawTraffic } from './render/traffic'
import { weatherScene } from './render/weather'
import { nightScene } from './render/night'
import { target } from './render/sites'
import { capture } from './ui/photo'
import { Timer } from 'three'
import { draw } from './render/scene'
import { Game } from './game'
import { sound } from './audio/sound'
import { apply, remap } from './ui/settings'
import { bind, readInput, padInput } from './input'
import { hud } from './ui/hud'
import { dt } from './sim/motion'
import { crew } from './render/crew'
export function play() {
  const game = new Game(),
    timer = new Timer(),
    frame = { ...game.b }
  timer.connect(document)
  apply(game)
  const action = (k: string) => game.action(k)
  bind(action, (k) => remap(game, k))
  for (const event of ['pointerdown', 'keydown'])
    addEventListener(event, () => {
      if (!sound.ready) void sound.unlock()
    })
  let audioAt = 0
  game.show('title')
  // Cache only this game's subfolder after the title is usable.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && isSecureContext)
    window.setTimeout(() => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        game.error = 'Offline cache unavailable.'
      })
    }, 2500)
  addEventListener('pagehide', () => game.save())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.save()
  })
  let acc = 0,
    next = 0
  function loop() {
    timer.update()
    readInput()
    padInput(action, game)
    if (performance.now() > audioAt) {
      sound.tick(game)
      audioAt = performance.now() + 100
    }
    if (!game.page) {
      acc += Math.min(0.1, timer.getDelta())
      while (acc >= dt) {
        game.tick()
        acc -= dt
      }
      Object.assign(frame, game.b)
      for (const k of ['x', 'z', 'a'] as const)
        frame[k] = game.prev[k] + ((game.b[k] - game.prev[k]) * acc) / dt
      crew(game)
      target(game)
      weatherScene(game)
      nightScene(game)
      if (game.populated) drawTraffic(game.traffic)
      draw(
        frame,
        game.age + acc,
        game.level,
        game.mood,
        game.run.camp,
        !!game.run.cast,
        game.sky,
        !!game.settings.reduce,
        game.conditions.hazard,
      )
      if (game.shoot) {
        game.shoot = false
        capture(game)
      }
      if (game.age >= next) {
        hud(game.b, game)
        next = game.age + 0.1
      }
    }
    requestAnimationFrame(loop)
  }
  loop()
}
