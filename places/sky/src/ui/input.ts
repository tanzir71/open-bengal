import { PAD } from '../tuning'
import { guideVector } from '../sim/flight'
import { codeFor } from './preferences'
import { clamp, type World, type Point } from '../world/world'
import type { Flight } from '../sim/flight'
import { $ } from './parts'
export const keys = new Set<string>()
let sx = 0,
  sy = 0
export function controls(act: (action: string) => void) {
  addEventListener('keydown', (e) => {
    if (
      e.defaultPrevented ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    )
      return
    if (codeFor(e.code) === 'Space') e.preventDefault()
    if (e.repeat) return
    keys.add(codeFor(e.code))
    act(
      (
        {
          ShiftLeft: 'height',
          ShiftRight: 'height',
          Escape: 'pause',
          KeyM: 'map',
          Space: 'space',
          KeyE: 'act',
          KeyQ: 'drop',
          KeyL: 'lamp',
        } as Record<string, string>
      )[codeFor(e.code)] || codeFor(e.code),
    )
  })
  addEventListener('keyup', (e) => keys.delete(codeFor(e.code)))
  addEventListener('blur', () => keys.clear())
  document.addEventListener('click', (e) => {
    const action = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do
    if (action) act(action)
  })
  const el = $('stick')
  const move = (e: PointerEvent) => {
    if (!el.hasPointerCapture(e.pointerId)) return
    const box = el.getBoundingClientRect()
    sx = clamp((e.clientX - box.left - 55) / 38, -1, 1)
    sy = clamp((e.clientY - box.top - 55) / 38, -1, 1)
    el.firstElementChild!.setAttribute('style', `transform:translate(${sx * 32}px,${sy * 32}px)`)
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    move(e)
  }
  el.onpointermove = move
  el.onlostpointercapture = () => {
    sx = sy = 0
    el.firstElementChild!.removeAttribute('style')
  }
}
export function steer(f: Flight, w: World, goal?: Point) {
  const has = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  let x = sx + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
    y = sy + has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp')
  const manual = !!(x || y || keys.has('Space'))
  if (keys.has('Space')) x = y = 0
  else if (goal && !manual) {
    const v = guideVector(f, goal, w)
    x = v.x
    y = v.y
  }
  return { x, y, manual }
}
export const trigger = { held: false, mouse: false, x: 0, y: 0, padX: 0, padY: 0 }
addEventListener('pointerdown', (e) => {
  const fire = (e.target as HTMLElement).closest('[data-do="fire"]')
  if (
    fire ||
    ((e.target as HTMLElement).closest('#hud') &&
      e.pointerType === 'mouse' &&
      e.button === 0 &&
      !(e.target as HTMLElement).closest('button,a,.box'))
  ) {
    trigger.held = true
    trigger.mouse = !fire
    trigger.x = e.clientX
    trigger.y = e.clientY
  }
})
addEventListener('pointermove', (e) => {
  if (trigger.mouse) {
    trigger.x = e.clientX
    trigger.y = e.clientY
  }
})
for (const ev of ['pointerup', 'pointercancel', 'blur'])
  addEventListener(ev, () => {
    trigger.held = trigger.mouse = false
  })
const lastButtons = new Set<number>()
let hadPad = false
export function gamepad(act: (s: string) => void) {
  const pad = navigator.getGamepads?.()[0]
  if (!pad) {
    if (hadPad) {
      trigger.padX = trigger.padY = sx = sy = 0
      keys.delete('Space')
      keys.delete('KeyF')
      lastButtons.clear()
      hadPad = false
    }
    return
  }
  hadPad = true
  const dead = (v: number) => (Math.abs(v) > PAD.deadZone ? v : 0)
  sx = dead(pad.axes[0])
  sy = dead(pad.axes[1])
  trigger.padX = dead(pad.axes[2])
  trigger.padY = dead(pad.axes[3])
  for (const [index, command] of Object.entries({
    0: 'height',
    1: 'space',
    2: 'act',
    3: 'drop',
    5: 'KeyF',
    9: 'map',
    12: 'Digit1',
    13: 'lamp',
    14: 'Digit2',
    15: 'Digit3',
  })) {
    const i = Number(index)
    if (pad.buttons[i]?.pressed) {
      if (!lastButtons.has(i)) act(command)
      if (i === 1 || i === 5) keys.add(i === 1 ? 'Space' : 'KeyF')
      lastButtons.add(i)
    } else if (lastButtons.delete(i)) keys.delete(i === 1 ? 'Space' : command)
  }
}
