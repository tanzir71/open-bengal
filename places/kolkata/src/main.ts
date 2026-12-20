import { Sound } from './audio/street'
import { backup, restore, share } from './ui/export'
import { Timer } from 'three'
import { loadWorld } from './world'
import { Game } from './sim/game'
import { screen, overlay } from './ui/screens'
import { angle } from './sim/street'
import { T } from './tuning'
import { View } from './render/view'
import { panelCss } from './ui/pixel.js'
import './ui/style.css'
const style = document.createElement('style')
style.textContent = panelCss()
document.head.append(style)
const hud = document.querySelector<HTMLElement>('#hud')!,
  menu = document.querySelector<HTMLElement>('#menu')!,
  tags = document.querySelector<HTMLElement>('#tags')!
async function boot() {
  const w = await loadWorld('./world/'),
    st = new Game(w),
    view = new View(st)
  await Promise.all([view.init(), document.fonts.load('700 18px "Anek Bangla"')])
  if (import.meta.env.DEV) Object.assign(window, { game: st, view })
  const sound = new Sound()
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  const pressed = new Set<string>()
  let drag = -1,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0
  let dirty = true
  function act(key: string) {
    if (key === 'share') {
      void share(st)
      return
    }
    if (key === 'export') {
      backup(st)
      return
    }
    if (key === 'import') {
      restore(st, update)
      return
    }
    if (st.playing && st.open && (key === ' ' || key.startsWith('item:')) && st.opts.sound) sound.tap()
    st.action(key)
    dirty = true
    update()
  }
  const mapped = (k: string) => st.opts.bindings[k] ?? k
  window.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (st.opts.sound || st.opts.music) sound.unlock()
    const raw = e.key.toLowerCase()
    if (st.remap) {
      e.preventDefault()
      if (raw !== 'escape' && /^(?:[a-z0-9 ]|shift|arrow(up|left|right|down))$/.test(raw)) {
        const map = st.opts.bindings,
          old = Object.keys(map).find((k) => map[k] === st.remap) ?? st.remap
        map[old] = mapped(raw)
        map[raw] = st.remap
        st.saves.saveSettings(st.opts)
      }
      st.remap = ''
      st.revision++
      update()
      return
    }
    if (raw === 'tab' || ['alt', 'control', 'meta'].includes(raw)) return
    if (raw === 'enter' && document.activeElement instanceof HTMLButtonElement) return
    const key = mapped(raw)
    pressed.add(key)
    if (!e.repeat) act(key)
    if (key === ' ') e.preventDefault()
  }
  window.onkeyup = (e) => pressed.delete(mapped(e.key.toLowerCase()))
  window.onblur = () => {
    pressed.clear()
    drag = -1
  }
  window.onpointerdown = (e) => {
    if (st.opts.sound || st.opts.music) sound.unlock()
    if ((e.target as Element).closest('a,#menu')) return
    const key = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act
    const el = (e.target as Element).closest<HTMLElement>('[data-id],[data-dish]')
    if (el) {
      act(el.dataset.id ? 'item:' + el.dataset.id : 'dish:' + el.dataset.dish)
      return
    }
    if (key) {
      if (key === 'shift' || key === ' ') pressed.add(key)
      else act(key)
      if (key === ' ' && st.open) act(' ')
      return
    }
    if (st.playing && st.open) {
      act(' ')
      return
    }
    if (e.clientX < innerWidth * 0.55) {
      drag = e.pointerId
      x = e.clientX
      y = e.clientY
      dx = dy = 0
    }
  }
  window.onpointermove = (e) => {
    if (e.pointerId === drag) {
      dx = e.clientX - x
      dy = e.clientY - y
    }
  }
  window.onpointerup = window.onpointercancel = (e) => {
    if (e.pointerId === drag) drag = -1
    else {
      pressed.delete('shift')
      pressed.delete(' ')
    }
  }
  window.onclick = (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (el && (el.closest('#menu') || e.detail === 0)) act(el.dataset.act!)
  }
  const has = (a: string, b = a) => pressed.has(a) || pressed.has(b)
  const padKeys = ['e', '3', '1', '2', 'f', 'q', ' ', 'shift', 'm', 'escape', '', '', 't', 'c', 's', 'x']
  let padMask = 0
  function step(dt: number) {
    let drive = +has('w', 'arrowup') - +has('s', 'arrowdown'),
      turn = +has('d', 'arrowright') - +has('a', 'arrowleft')
    if (drag >= 0 && Math.hypot(dx, dy) > 8) {
      const d = angle(Math.atan2(dx + dy * 1.73, -dx + dy * 1.73) - st.cart.yaw)
      drive = Math.cos(d) > 0.2 ? 1 : 0
      turn = Math.min(1, Math.max(-1, -d * 3))
    }
    const pad = navigator.getGamepads?.()[0]
    if (pad) {
      turn = Math.abs(pad.axes[0]) > 0.22 ? pad.axes[0] : turn
      drive = Math.abs(pad.axes[1]) > 0.22 ? -pad.axes[1] : drive
      let bits = 0
      for (let i = 0; i < padKeys.length; i++)
        if (pad.buttons[i]?.pressed) {
          bits |= 1 << i
          if (!(padMask & (1 << i)))
            act(i === 0 && st.open && st.page === 'play' ? ' ' : i === 3 && !st.open ? 'v' : padKeys[i])
        }
      padMask = bits
    } else padMask = 0
    st.advance(dt, drive, turn, has('shift') || !!(padMask & 128), has(' ') || !!(padMask & 64))
  }
  let last = '',
    lastOverlay = '',
    lastPage = ''
  const buffer = document.createElement('template')
  function patch(target: HTMLElement, html: string) {
    buffer.innerHTML = html
    const nodes = target.childNodes
    let i = 0
    for (const next of Array.from(buffer.content.childNodes)) {
      const prior = nodes[i++]
      if (!prior) target.append(next)
      else if (!prior.isEqualNode(next)) prior.replaceWith(next)
    }
    while (nodes.length > i) target.lastChild!.remove()
  }
  function update() {
    if (lastPage !== (st.page === 'play' ? st.page : st.page + st.revision)) {
      const scroll = menu.dataset.page === st.page ? menu.querySelector('.card')?.scrollTop : 0
      document.body.classList.toggle('clear', st.opts.clear)
      document.body.classList.toggle('reduced', st.opts.reduced)
      lastPage = st.page === 'play' ? st.page : st.page + st.revision
      menu.dataset.page = st.page
      menu.innerHTML = screen(st)
      if (scroll && menu.querySelector('.card')) menu.querySelector('.card')!.scrollTop = scroll
      hud.innerHTML = tags.innerHTML = lastOverlay = last = ''
    }
    if (st.page !== 'play') return
    const [html, over] = overlay(st, view)
    if (last !== html) patch(hud, (last = html))
    if (lastOverlay !== over) patch(tags, (lastOverlay = over))
  }
  const timer = new Timer()
  timer.connect(document)
  let acc = 0,
    due = 0,
    slow = 0
  function loop(ms: number) {
    timer.update(ms)
    const dt = Math.min(timer.getDelta(), T.maxFrameSeconds)
    acc += dt
    if (dt > 0.06 && st.playing && ++slow === 5) view.simplify()
    while (acc >= T.stepSeconds) {
      step(T.stepSeconds)
      acc -= T.stepSeconds
    }
    if (st.page === 'play' || dirty || lastPage !== st.page + st.revision || ms < 2400) {
      view.draw(acc / T.stepSeconds, dt)
      dirty = false
    }
    if (ms >= due) {
      sound.tick(st)
      update()
      due = ms + 65
    }
    requestAnimationFrame(loop)
  }
  window.addEventListener('resize', () => {
    dirty = true
    st.revision++
  })
  menu.innerHTML = ''
  requestAnimationFrame(loop)
}
boot().catch((e) => {
  console.error(e)
  document.querySelector('#load')!.textContent = 'Could not load the street. Enable WebGL 2 and reload.'
})
