export const keys: Record<string, string> = {
  up: 'KeyW',
  left: 'KeyA',
  down: 'KeyS',
  right: 'KeyD',
  act: 'KeyE',
  second: 'KeyF',
  release: 'KeyR',
  run: 'ShiftLeft',
  lamp: 'KeyL',
  bell: 'Space',
  today: 'Tab',
  jobs: 'KeyJ',
  chart: 'KeyM',
  pause: 'Escape',
}
export class Controls {
  down = new Set<string>()
  hits = new Set<string>()
  pad = new Set<string>()
  x = 0
  z = 0
  hold(name: string) {
    this.hits.add(name)
    this.down.add(name)
  }
  tap(name: string) {
    this.hits.add(name)
  }
  clear() {
    this.hits.clear()
    this.down.clear()
    this.pad.clear()
    this.x = this.z = 0
  }
  held = (name: string) => this.down.has(name) || this.pad.has(name)
  pressed = (name: string) => this.hits.has(name)
  axis = (name: string) =>
    name === 'moveX'
      ? this.x + Number(this.held('right')) - Number(this.held('left'))
      : this.z + Number(this.held('down')) - Number(this.held('up'))
  constructor() {
    const action = (code: string) =>
      (
        ({
          ArrowUp: 'up',
          ArrowDown: 'down',
          ArrowLeft: 'left',
          ArrowRight: 'right',
          ShiftRight: 'run',
        }) as Record<string, string>
      )[code] || Object.keys(keys).find((k) => keys[k] === code)
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.target instanceof HTMLInputElement) return
      const k = action(e.code)
      if (k) {
        if (k === 'today' && document.querySelector('#overlay:not(:empty)')) return
        e.preventDefault()
        if (!e.repeat) this.hold(k)
      }
    })
    window.addEventListener('keyup', (e) => {
      const k = action(e.code)
      if (k) this.down.delete(k)
    })
    window.addEventListener('blur', () => this.clear())
    const root = document.querySelector('#controls')!
    root.innerHTML =
      '<div id="stick" class="p-slot"><i class="p-paper"></i></div><button data-hold="second" class="btn p-ink">F</button><button data-hold="act" class="btn p-mustard">E</button>'
    const stick = root.querySelector<HTMLElement>('#stick')!,
      thumb = stick.firstElementChild as HTMLElement
    let id = -1
    const drag = (e: PointerEvent) => {
      if (id !== e.pointerId) return
      const r = stick.getBoundingClientRect(),
        x = e.clientX - r.left - r.width / 2,
        z = e.clientY - r.top - r.height / 2,
        l = Math.max(42, Math.hypot(x, z))
      this.x = x / l
      this.z = z / l
      thumb.style.transform = 'translate(' + this.x * 40 + 'px,' + this.z * 40 + 'px)'
      if (Math.hypot(x, z) > 44) this.hold('run')
      else this.down.delete('run')
    }
    stick.onpointerdown = (e) => {
      id = e.pointerId
      stick.setPointerCapture(id)
      drag(e)
    }
    stick.onpointermove = drag
    stick.onlostpointercapture = () => {
      id = -1
      this.x = this.z = 0
      this.down.delete('run')
      thumb.style.transform = ''
    }
    root.querySelectorAll<HTMLElement>('[data-hold]').forEach((b) => {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        this.hold(b.dataset.hold!)
      }
      b.onlostpointercapture = () => this.down.delete(b.dataset.hold!)
    })
  }
  poll() {
    const pad = navigator.getGamepads?.()[0]
    if (!pad) return
    const names = [
      'act',
      'second',
      'release',
      'lamp',
      'left',
      'right',
      '',
      '',
      'today',
      'pause',
      'run',
      'bell',
      'up',
      'down',
      'left',
      'right',
    ]
    names.forEach((k, i) => {
      if (!k) return
      if (pad.buttons[i]?.pressed) {
        if (!this.pad.has(k)) this.hits.add(k)
        this.pad.add(k)
      } else this.pad.delete(k)
    })
    this.x = Math.abs(pad.axes[0]) > 0.15 ? pad.axes[0] : 0
    this.z = Math.abs(pad.axes[1]) > 0.15 ? pad.axes[1] : 0
  }
}
