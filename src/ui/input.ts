// From places/sylhet/src/ui/input.ts. One captured pointer for walking or truck steering, one for looking.
import type { Journey } from '../road/journey'
export function controls(j: Journey, stage: HTMLElement, hud: HTMLElement, touch: () => void) {
  const thumb = document.createElement('div')
  thumb.id = 'stick'
  thumb.className = 'p-slot'
  thumb.innerHTML = '<span class="p-paper" id="thumb"></span>'
  hud.after(thumb)
  const keys = ['KeyA', 'KeyD', 'KeyW', 'KeyS']
  function move(e: PointerEvent) {
    if (!thumb.hasPointerCapture(e.pointerId)) return
    touch()
    const b = thumb.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2,
      m = Math.max(36, Math.hypot(x, y))
    const a = [-x, x, -y, y]
    keys.forEach((k, i) => (a[i] / m > 0.32 ? j.keys.add(k) : j.keys.delete(k)))
    ;(thumb.firstElementChild as HTMLElement).style.transform = `translate(${(x / m) * 36}px,${(y / m) * 36}px)`
  }
  thumb.onpointerdown = (e) => {
    thumb.setPointerCapture(e.pointerId)
    move(e)
  }
  thumb.onpointermove = move
  thumb.onlostpointercapture = () => {
    keys.forEach((k) => j.keys.delete(k))
    ;(thumb.firstElementChild as HTMLElement).style.transform = ''
  }
  let x = 0,
    y = 0
  stage.onpointerdown = (e) => {
    if (!j.moving || hud.hidden) return
    stage.setPointerCapture(e.pointerId)
    x = e.clientX
    y = e.clientY
  }
  stage.onpointermove = (e) => {
    if (!stage.hasPointerCapture(e.pointerId)) return
    j.look = true
    j.panX = Math.max(-1, Math.min(1, (x - e.clientX) / 120))
    j.panY = Math.max(-1, Math.min(1, (y - e.clientY) / 120))
  }
  stage.onlostpointercapture = () => {
    j.look = false
    j.panX = j.panY = 0
  }
  return () => {
    thumb.hidden = hud.hidden || (j.moving && j.s.truck?.mode !== 'driver')
  }
}
