const defaults: Record<string, string> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'fast',
  ShiftRight: 'fast',
  Space: 'act',
  KeyE: 'act',
  KeyB: 'bike',
  KeyF: 'second',
  KeyC: 'crew',
  KeyG: 'crew',
  KeyM: 'chart',
  Escape: 'pause',
  KeyJ: 'board',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Enter: 'enter',
  KeyT: 'stall',
  KeyR: 'rest',
  KeyH: 'help',
}
export class Input {
  keys = { ...defaults }
  heldSet = new Set<string>()
  edges = new Set<string>()
  x = 0
  z = 0
  binding = ''
  rebind: (key: string, action: string) => void = () => {}
  padKeys = new Set<string>()
  padX = 0
  padZ = 0
  poll() {
    const a = navigator.getGamepads?.()[0]
    if (!a) {
      this.padKeys.clear()
      this.padX = this.padZ = 0
      return
    }
    this.padX = Math.abs(a.axes[0]) > 0.18 ? a.axes[0] : 0
    this.padZ = Math.abs(a.axes[1]) > 0.18 ? a.axes[1] : 0
    const keys = [
      'act',
      'close',
      'second',
      'crew',
      'bike',
      'board',
      'lt',
      'rt',
      'chart',
      'pause',
      'fast',
      'stall',
      'up',
      'down',
      'left',
      'right',
    ]
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]
      if (a.buttons[i]?.pressed) {
        if (!this.padKeys.has(k)) this.press(k)
        this.padKeys.add(k)
      } else this.padKeys.delete(k)
    }
  }
  press(s: string) {
    this.edges.add(s)
  }
  held = (s: string) => this.heldSet.has(s) || this.padKeys.has(s)
  pressed = (s: string) => this.edges.has(s)
  axis = (a: string) =>
    a === 'moveX' || a === 'trolley'
      ? this.padX + this.x + Number(this.held('right')) - Number(this.held('left'))
      : this.padZ + this.z + Number(this.held('down')) - Number(this.held('up'))
  reset = () => {
    this.heldSet.clear()
    this.edges.clear()
    this.x = this.z = 0
  }
  constructor() {
    addEventListener('blur', this.reset)
    addEventListener('keydown', (e) => {
      if (this.binding) {
        e.preventDefault()
        const a = this.binding
        this.binding = ''
        this.rebind(e.code, a)
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      const s = this.keys[e.code]
      if (!s) return
      e.preventDefault()
      if (e.repeat) return
      this.heldSet.add(s)
      this.press(s)
    })
    addEventListener('keyup', (e) => this.heldSet.delete(this.keys[e.code]))
    const root = document.querySelector('#controls')!
    root.innerHTML = '<div class="stick p-slot"><div class="thumb p-paper"></div></div>'
    const stick = root.querySelector<HTMLElement>('.stick')!,
      thumb = stick.firstElementChild as HTMLElement
    let id = -1,
      last = 0
    const steer = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      const b = stick.getBoundingClientRect(),
        x = e.clientX - b.left - b.width / 2,
        z = e.clientY - b.top - b.height / 2,
        k = Math.max(32, Math.hypot(x, z))
      this.x = x / k
      this.z = z / k
      thumb.style.transform = `translate(${Math.round(this.x * 32)}px,${Math.round(this.z * 32)}px)`
    }
    stick.onpointerdown = (e) => {
      id = e.pointerId
      stick.setPointerCapture(id)
      if (e.timeStamp - last < 340) this.heldSet.add('fast')
      last = e.timeStamp
      steer(e)
    }
    stick.onpointermove = steer
    stick.onlostpointercapture = () => {
      id = -1
      this.x = this.z = 0
      this.heldSet.delete('fast')
      thumb.style.transform = ''
    }
  }
}
