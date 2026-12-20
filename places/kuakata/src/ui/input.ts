import { commands, options, bindTo, bind } from './settings'
export const down = new Set<string>()
export let steer = 0
export function connect(press: (code: string) => void) {
  const start = (k: string) => {
    if (!down.has(k)) {
      down.add(k)
      press(k)
    }
  }
  const end = (k: string) => {
    down.delete(k)
  }
  const normalize = (k: string) =>
    Object.keys(commands).find((v) => (options.keys[v] || v) === k) ||
    (
      {
        ArrowLeft: 'KeyA',
        ArrowRight: 'KeyD',
        ArrowUp: 'KeyW',
        ArrowDown: 'KeyS',
        ShiftRight: 'ShiftLeft',
      } as Record<string, string>
    )[k] ||
    (commands[k] ? '' : k)
  window.onkeydown = (e) => {
    if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return
    if (bindTo.current) {
      e.preventDefault()
      bind(e.code)
      press('Rebound')
      return
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    const k = normalize(e.code)
    if (commands[k]) e.preventDefault()
    start(k)
  }
  window.onkeyup = (e) => end(normalize(e.code))
  window.onblur = () => {
    down.clear()
    steer = 0
  }
  document.querySelector('#controls')!.innerHTML =
    '<div id="stick" class="p-slot"><div id="thumb" class="p-paper"></div></div><div id="pad" class="row g8"><button class="btn p-ink" data-key="KeyW">Ahead</button></div>'
  const stick = document.getElementById('stick')!,
    thumb = document.getElementById('thumb')!
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    move(e)
  }
  function move(e: PointerEvent) {
    if (!stick.hasPointerCapture(e.pointerId)) return
    steer = Math.max(-1, Math.min(1, (e.clientX - stick.getBoundingClientRect().left - 52) / 32))
    thumb.style.transform = 'translateX(' + steer * 30 + 'px)'
  }
  stick.onpointermove = move
  stick.onlostpointercapture = () => {
    steer = 0
    thumb.style.transform = ''
  }
  let last = -500
  document.addEventListener('pointerup', (e) => {
    const k = (e.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key
    if (k) end(k)
  })
  document.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-key]')
    if (!b) return
    const k = b.dataset.key!
    b.setPointerCapture(e.pointerId)
    b.onlostpointercapture = () => end(k)
    start(k)
    if (!b.isConnected) {
      end(k)
      return
    }
    if (k === 'KeyW') {
      if (e.timeStamp - last < 350) press('ShiftLeft')
      last = e.timeStamp
      b.onpointermove = (p) => {
        const reverse = p.clientY > e.clientY + 20
        end(reverse ? 'KeyW' : 'KeyS')
        start(reverse ? 'KeyS' : 'KeyW')
      }
    }
    b.onlostpointercapture = () => {
      end(k)
      if (k === 'KeyW') end('KeyS')
      b.onpointermove = null
    }
  })
}
let lastMask = 0
const padKeys = [
  'KeyE',
  'ShiftLeft',
  'KeyB',
  'Space',
  'KeyX',
  'KeyF',
  'KeyS',
  'KeyW',
  '',
  'Escape',
  '',
  '',
  'KeyL',
  'KeyR',
  '',
  'KeyC',
]
padKeys[8] = 'KeyM'
export function gamepad(press: (k: string) => void) {
  const pad = navigator.getGamepads?.()[0]
  if (!pad) {
    if (lastMask) {
      down.clear()
      steer = 0
      lastMask = 0
    }
    return
  }
  steer = Math.abs(pad.axes[0]) > 0.12 ? pad.axes[0] : 0
  let mask = 0
  for (let i = 0; i < padKeys.length; i++) {
    const k = padKeys[i],
      bit = 1 << i
    if (!k) continue
    if (pad.buttons[i]?.pressed) {
      mask |= bit
      if (!(lastMask & bit)) {
        down.add(k)
        press(k)
      }
    } else if (lastMask & bit) down.delete(k)
  }
  lastMask = mask
  return pad.axes[2] || 0
}
