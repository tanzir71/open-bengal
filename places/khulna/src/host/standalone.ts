import * as T from 'three'
import type { Host, HostEvent, Season, DistrictModule } from '../district'
import { Controls } from './input'
export function standalone() {
  const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 900 ? 1.25 : 1.5))
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  addEventListener('resize', resize)
  const events = new EventTarget(),
    state = {
      min: 360,
      money: 800,
      phase: 0.37,
      season: 'monsoon' as Season,
      needs: { energy: 1, fuel: 1 },
      paused: false,
    }
  const input = new Controls(),
    year: Season[] = ['winter', 'spring', 'monsoon', 'autumn']
  const host: Host = {
    renderer,
    options: { slow: false, reduced: false, keys: {} },
    uiRoot: document.querySelector('#district')!,
    input,
    lang: 'en',
    assets: { url: (path) => new URL('./' + path, document.baseURI).href },
    clock: {
      now: () => state.min,
      advance: (n) => {
        state.min += n
      },
      tidePhase: () => state.phase,
      season: () => year[(year.indexOf(state.season) + Math.floor(state.min / 8640)) % 4],
    },
    wallet: {
      money: () => state.money,
      add: (n) => {
        state.money += n
      },
      spend: (n) => {
        if (n < 0 || n > state.money) return false
        state.money -= n
        return true
      },
    },
    needs: { get: () => state.needs, set: (n) => Object.assign(state.needs, n) },
    storage: {
      getItem: (k) => localStorage.getItem('jonaki.' + k),
      setItem: (k, v) => localStorage.setItem('jonaki.' + k, v),
      removeItem: (k) => localStorage.removeItem('jonaki.' + k),
    },
    events: {
      emit: (n: HostEvent, d) => {
        events.dispatchEvent(new CustomEvent(n, { detail: d }))
      },
      on: (n, fn) => {
        const handle = (e: Event) => fn((e as CustomEvent).detail)
        events.addEventListener(n, handle)
        return () => events.removeEventListener(n, handle)
      },
    },
  }
  function run(game: DistrictModule) {
    const timer = new T.Timer()
    timer.connect(document)
    let acc = 0
    const dt = 1 / 60
    function frame(time: number) {
      timer.update(time)
      input.poll()
      acc += Math.min(0.25, timer.getDelta())
      while (acc >= dt) {
        if (input.pressed('pause') && state.paused) host.events.emit('host:resume')
        else if (!state.paused) {
          state.min += dt
          game.step(dt)
        }
        input.hits.clear()
        acc -= dt
      }
      const { scene, camera } = game.render(acc / dt)
      renderer.render(scene, camera)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
  return { host, input, state, run }
}
export type Standalone = ReturnType<typeof standalone>
