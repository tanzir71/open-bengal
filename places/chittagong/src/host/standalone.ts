import { Mixer } from './audio'
import './phone.css'
import { Screens } from './screens'
import './menu.css'
import * as T from 'three'
import type { Host, HostEvent, DistrictModule } from '../district'
import { Input } from './input'
import { MOVE, START } from '../district/tuning'
export function standalone(district: DistrictModule) {
  const canvas = document.querySelector<HTMLCanvasElement>('#sea')!,
    renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const resize = () => {
    renderer.setPixelRatio(Math.min(innerWidth < 900 ? 1 : 1.5, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  addEventListener('resize', resize)
  const input = new Input(),
    state = { min: 0, phase: 0.37, money: START.money, needs: { energy: 1, fuel: 1 } }
  const listeners = new Map<HostEvent, Set<(d?: unknown) => void>>(),
    prefix = 'high-water.'
  const host: Host = {
    renderer,
    uiRoot: document.querySelector('#port')!,
    input,
    lang: 'en',
    assets: { url: (p) => new URL('./' + p, document.baseURI).href },
    clock: { now: () => state.min, tidePhase: () => state.phase },
    wallet: {
      money: () => state.money,
      add: (n) => {
        state.money += n
      },
      spend: (n) => {
        if (n > state.money) return false
        state.money -= n
        return true
      },
    },
    needs: { get: () => state.needs, set: (n) => Object.assign(state.needs, n) },
    storage: {
      getItem: (k) => localStorage.getItem(prefix + k),
      setItem: (k, v) => localStorage.setItem(prefix + k, v),
      removeItem: (k) => localStorage.removeItem(prefix + k),
    },
    events: {
      emit: (n, d) => listeners.get(n)?.forEach((fn) => fn(d)),
      on: (n, fn) => {
        if (!listeners.has(n)) listeners.set(n, new Set())
        listeners.get(n)!.add(fn)
        return () => listeners.get(n)?.delete(fn)
      },
    },
  }
  const screens = new Screens(host, district, state, input)
  new Mixer(host, district, screens)
  document.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-key="pause"]')) input.press('pause')
  })
  const timer = new T.Timer()
  timer.connect(document)
  let acc = 0
  function tick() {
    input.poll()
    timer.update()
    acc += Math.min(0.25, timer.getDelta())
    while (acc >= MOVE.stepS) {
      if (screens.tick()) {
        district.step(MOVE.stepS)
        state.min += MOVE.stepS
      }
      input.edges.clear()
      acc -= MOVE.stepS
    }
    if (screens.mode) return
    const { scene, camera } = district.render(acc / MOVE.stepS)
    renderer.render(scene, camera)
    if (import.meta.env.DEV) {
      canvas.dataset.calls = String(renderer.info.render.calls)
      canvas.dataset.triangles = String(renderer.info.render.triangles)
    }
  }
  return async () => {
    await district.load(host)
    district.enter({ lon: 91.806, lat: 22.303 }, 'start')
    screens.show('title')
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register(host.assets.url('sw.js')).catch(() => {})
    }
    renderer.setAnimationLoop(tick)
  }
}
