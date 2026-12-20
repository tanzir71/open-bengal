import { translate } from './settings'
const held = new Set<string>()
let ax = 0,
  az = 0,
  drag = -1
const step = (a: string, b: string) => Number(held.has(a) || held.has(b))
export function direction() {
  const x = ax + step('d', 'arrowright') - step('a', 'arrowleft'),
    z = az + step('s', 'arrowdown') - step('w', 'arrowup')
  return {
    x: (z + x) * 0.707,
    z: (z - x) * 0.707,
    do: held.has('e'),
    run: held.has('shift'),
    wind: held.has('q'),
  }
}
export function listen(action: (key: string) => void) {
  const clear = () => {
    held.clear()
    ax = az = 0
    drag = -1
  }
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) {
      if (e.key === 'Enter') action('enter')
      return
    }
    if (
      e.target instanceof HTMLButtonElement &&
      ['Enter', ' '].includes(e.key) &&
      !document.body.matches('.play,.binding')
    )
      return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const raw = e.key.toLowerCase()
    if (document.body.className === 'binding') {
      e.preventDefault()
      action('key:' + raw)
      return
    }
    const key = translate(raw)
    if ([' ', 'arrowdown', 'arrowup', 'arrowleft', 'arrowright', 'enter'].includes(key)) e.preventDefault()
    if (key === 'tab' && document.body.matches('.play,.compare')) e.preventDefault()
    held.add(key)
    if (!e.repeat || key === 'a' || key === 'd') action(key)
  })
  addEventListener('keyup', (e) => {
    const k = translate(e.key.toLowerCase())
    held.delete(k)
    if (k === 'tab') action('release')
  })
  addEventListener('blur', clear)
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (a?.dataset.act && a.dataset.act !== 'escape') action(a.dataset.act)
  })
  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-hold]')
    if (!el) return
    const key =
      ({ run: 'shift', do: 'e', wind: 'q' } as Record<string, string>)[el.dataset.hold!] || el.dataset.hold!
    el.setPointerCapture(e.pointerId)
    held.add(key)
    action(key)
    el.onlostpointercapture = () => held.delete(key)
  })
  let mouse = 0
  const ground = document.getElementById('world')!
  function steer(e: PointerEvent) {
    if (e.pointerId !== mouse) return
    const x = e.clientX - innerWidth / 2,
      y = e.clientY - innerHeight / 2
    const l = Math.max(32, Math.hypot(x, y * 1.73))
    ax = x / l
    az = (y * 1.73) / l
  }
  ground.onpointerdown = (e) => {
    if (e.pointerType === 'mouse') {
      ground.setPointerCapture(e.pointerId)
      mouse = e.pointerId
      steer(e)
    }
  }
  ground.onpointermove = steer
  ground.onlostpointercapture = () => {
    mouse = ax = az = 0
  }
  let padHeld = new Set<string>()
  function gamepad() {
    const pad = navigator.getGamepads?.()[0]
    if (!pad) return
    const dead = (n: number) => (Math.abs(n) > 0.2 ? n : 0)
    ax = dead(pad.axes[0])
    az = dead(pad.axes[1])
    const keys: Record<number, string> = {
      0: 'e',
      1: ' ',
      2: 'f',
      3: 'tab',
      4: 'q',
      7: 'shift',
      9: 'escape',
      12: 'm',
      13: 'b',
    }
    for (const [i, k] of Object.entries(keys)) {
      const down = pad.buttons[+i]?.pressed
      if (down && !padHeld.has(k)) {
        held.add(k)
        padHeld.add(k)
        action(k)
      }
      if (!down && padHeld.has(k)) {
        held.delete(k)
        padHeld.delete(k)
        if (k === 'tab') action('release')
      }
    }
    requestAnimationFrame(gamepad)
  }
  addEventListener('gamepadconnected', gamepad)
  document.addEventListener(
    'touchstart',
    (e) => {
      if (
        e.touches.length === 2 &&
        document.body.className === 'play' &&
        Array.from(e.touches).every((t) => t.target === ground)
      )
        action('escape')
    },
    { passive: true },
  )
  const stick = document.querySelector<HTMLElement>('#stick')!,
    knob = stick.firstElementChild as HTMLElement
  const move = (e: PointerEvent) => {
    if (e.pointerId !== drag) return
    const r = stick.getBoundingClientRect()
    ax = (e.clientX - r.left - r.width / 2) / 32
    az = (e.clientY - r.top - r.height / 2) / 32
    const l = Math.max(1, Math.hypot(ax, az))
    ax /= l
    az /= l
    knob.style.translate = `${ax * 26}px ${az * 26}px`
  }
  stick.onpointerdown = (e) => {
    drag = e.pointerId
    stick.setPointerCapture(drag)
    move(e)
  }
  stick.onpointermove = move
  stick.onlostpointercapture = () => {
    ax = az = 0
    knob.style.translate = ''
    drag = -1
  }
}
