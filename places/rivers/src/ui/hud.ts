import { panelCss, bangla, C, bar, icon } from './pixel'
import { aim } from '../sim/combat'
import { codeFor } from './preferences'
import { Traffic } from '../sim/traffic'
import { Run } from '../jobs/run'
import { Boat, controls } from '../sim/boat'
import { World, nearest, rivers, clamp } from '../world/world'
import { BOATS } from '../tuning'
export const el = (id: string) => document.getElementById(id)!
export const menu = el('menu'),
  hud = el('hud')
const style = document.createElement('style')
style.textContent = panelCss()
document.head.append(style)
export const key = (k: string, a: string) => `<span class="key"><span class="cap">${k}</span>${a}</span>`
hud.innerHTML = `<div id="sign" class="abs p-ink col g4"></div>
<div id="score" class="abs p-ink row g12"><span id="points" class="t-head"><span style="opacity:.28">00000</span>0</span><span id="streak" class="row g4 must t-title">${icon('zap')}×1</span></div>
<div id="helm" class="abs p-ink row g20"><div id="needs" class="col"></div><div class="col g6"><span class="row g8"><span class="t-head" id="speed"></span><span class="mut">km/h</span></span><div class="row" id="stairs" style="gap:2px;align-items:end"></div><span id="keel" class="mut"></span></div></div>
<div id="mini" class="abs p-ink"><div id="map"><svg id="arrow" width="20" height="24" viewBox="0 0 10 12" shape-rendering="crispEdges"><path d="M4 0h2v2h1v2h1v2h1v2h1v3H7v-1H3v1H0V8h1V6h1V4h1V2h1z" fill="${C.ink}"/><path d="M4 2h2v2h1v2h1v2h1v1H1V8h1V6h1V4h1z" fill="${C.mustard}"/></svg></div></div>
<button class="btn p-ink abs" id="pause" aria-label="Pause" data-act="pause">${icon('pause')}</button>
<div id="tag" class="abs p-ink center t-title" hidden></div>
<div id="warning" class="abs p-red row g6" hidden></div>
<button id="action" class="abs btn p-mustard" hidden></button>
<div id="keys" class="abs center row g16 p-ink">${key('A D', 'Steer') + key('W S', 'Throttle') + key('Shift', 'Cruise') + key('Space', 'Hold')}</div>
<button id="stick" class="p-ink" aria-label="Steer"><span id="knob" class="p-paper"></span></button>
<button id="throttle" class="p-mustard col t-title">Go<span class="t-body">↓ Rev</span></button>`
const need = [
  ['fuel', C.mustard],
  ['water', C.sky],
  ['food', '#EA8552'],
  ['hull', C.mint],
] as const
export function needs(values: number[]) {
  el('needs').innerHTML = values
    .map(
      (v, i) =>
        `<span class="row g8 ${v < 0.2 ? 'blink' : ''}" style="color:${v < 0.2 ? C.red : need[i][1]}">${icon(need[i][0])}${bar(v, need[i][1], innerWidth < 900 ? 6 : 10, 6, 10)}</span>`,
    )
    .join('')
}
needs([1, 1, 1, 1])
export function updateHUD(b: Boat, w: World, run: Run, traffic: Traffic) {
  needs(Object.values(run.needs))
  el('points').innerHTML =
    '<span style="opacity:.28">' +
    '0'.repeat(Math.max(0, 6 - String(run.score).length)) +
    '</span>' +
    run.score
  el('streak').innerHTML = icon('zap') + '×' + Number(run.streak.toFixed(2))
  el('tag').hidden = traffic.until <= run.clockS
  el('tag').textContent = traffic.message
  const warn = traffic.warning
  el('warning').hidden = !warn
  if (warn) {
    const left = warn.x - b.x < warn.z - b.z
    el('warning').style.left = left ? '0' : 'auto'
    el('warning').style.right = left ? 'auto' : '0'
    el('warning').innerHTML = icon('warn') + warn.key.replaceAll('_', ' ')
  }
  el('action').hidden = !traffic.fouled
  if (traffic.fouled) el('action').textContent = 'Hold E · Cut free ' + Math.ceil(traffic.fouled) + ' s'

  const p = nearest(b.x, b.z),
    r = rivers.find((r) => r.id === w.reg('riverId', b.x, b.z)) || p
  const d = Math.hypot(b.x - p.mooring[0], b.z - p.mooring[1])
  el('sign').innerHTML =
    `<div class="row g8">${bangla(r.bn, innerWidth < 1050 ? 14 : 18)}<span class="t-title must">${r.en}</span></div><span class="mut">${p.en} · ${(d / 100).toFixed(1)} km</span>`
  el('speed').textContent = String(Math.round(Math.abs(b.speed) * 3.6))
  el('stairs').innerHTML = Array.from(
    { length: 10 },
    (_, i) =>
      `<i style="width:6px;height:${8 + i * 2}px;background:${i < Math.round((Math.abs(b.speed) * 10) / BOATS[b.key].cruise) ? (i < 5 ? C.mint : C.mustard) : C.raise}"></i>`,
  ).join('')
  el('keel').textContent = b.grounded
    ? 'Grounded · reverse'
    : (b.cruising ? 'Cruise · ' : '') + b.depth.toFixed(1) + ' m under keel'
  el('keel').className = b.depth < 0.3 ? 'red' : 'mut'
  el('map').style.backgroundPosition = `calc(50% + ${928 - b.x / 32}px) calc(50% + ${1216 - b.z / 32}px)`
  el('arrow').style.transform = `rotate(${Math.PI - b.yaw}rad)`
}
let using = false,
  tap = false,
  bailing = false
el('action').onpointerdown = (e) => {
  el('action').setPointerCapture(e.pointerId)
  using = tap = true
}
el('action').onlostpointercapture = () => (using = false)
const down = new Set<string>()
let steer = 0,
  gas = 0,
  hold = false,
  last = 0
export function release() {
  down.clear()
  using = tap = bailing = false
  steer = gas = 0
  hold = controls.cruise = false
  el('knob').style.transform = ''
}
addEventListener('blur', release)
addEventListener('keydown', (e) => {
  if (hud.hidden) return
  down.add(codeFor(e.code))
  if (codeFor(e.code) === 'KeyE' && !e.repeat) tap = true
  if (codeFor(e.code).startsWith('Shift') && !e.repeat) controls.cruise = !controls.cruise
})
addEventListener('keyup', (e) => down.delete(codeFor(e.code)))
for (const id of ['stick', 'throttle']) {
  const item = el(id)
  function move(e: PointerEvent) {
    if (!item.hasPointerCapture(e.pointerId)) return
    const r = item.getBoundingClientRect(),
      x = clamp((e.clientX - r.left - r.width / 2) / 32, -1, 1),
      y = clamp((e.clientY - r.top - r.height / 2) / 32, -1, 1)
    if (id === 'stick') {
      steer = x
      hold = y > 0.8
      el('knob').style.transform = `translate(${x * 26}px,${y * 26}px)`
    } else gas = y > 0.82 ? -1 : 1
  }
  item.onpointerdown = (e) => {
    item.setPointerCapture(e.pointerId)
    move(e)
    if (id === 'throttle') {
      if (performance.now() - last < 350) controls.cruise = !controls.cruise
      last = performance.now()
    }
  }
  item.onpointermove = move
  item.onlostpointercapture = () => {
    if (id === 'stick') {
      steer = 0
      hold = false
      el('knob').style.transform = ''
    } else gas = 0
  }
}
let previous = 0
export function poll() {
  const game = navigator.getGamepads?.()[0]
  const buttons =
    (game?.buttons[1]?.pressed ? 1 : 0) |
    (game?.buttons[9]?.pressed ? 2 : 0) |
    (game?.buttons[12]?.pressed ? 4 : 0)
  const pressed = buttons & ~previous
  previous = buttons
  if (pressed & 1) controls.cruise = !controls.cruise
  if (pressed & 2) el('mini').click()
  if (pressed & 4) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' }))
  const hit = (...codes: string[]) => Number(codes.some((k) => down.has(k)))
  controls.turn =
    steer ||
    hit('KeyD', 'ArrowRight') - hit('KeyA', 'ArrowLeft') ||
    (game && Math.abs(game.axes[0]) > 0.12 ? game.axes[0] : 0)
  controls.throttle =
    gas ||
    hit('KeyW', 'ArrowUp') - hit('KeyS', 'ArrowDown') ||
    (game?.buttons[7]?.value || 0) - (game?.buttons[6]?.value || 0)
  controls.bail = bailing || down.has('KeyB') || !!game?.buttons[3]?.pressed
  controls.fire = down.has('KeyF') || aim.touch || aim.mouse || !!game?.buttons[5]?.pressed
  const ax = game?.axes[2] || 0,
    az = game?.axes[3] || 0
  aim.manual = aim.mouse || Math.hypot(ax, az) > 0.3
  if (aim.manual && !aim.mouse) aim.yaw = Math.atan2(ax + az * 1.732, -ax + az * 1.732)
  controls.use = tap || using || down.has('KeyE') || !!game?.buttons[2]?.pressed
  tap = false
  controls.brake = hold || down.has('Space') || !!game?.buttons[0]?.pressed
  if (controls.throttle < 0 || controls.brake) controls.cruise = false
}
export function bindBail() {
  el('bail').onpointerdown = (e) => {
    el('bail').setPointerCapture(e.pointerId)
    bailing = true
  }
  el('bail').onlostpointercapture = () => (bailing = false)
}
