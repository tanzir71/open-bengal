import { C, panelCss, icon, bar, bangla } from './pixel'
import { dayLine, stairs, marks } from './parts'
import { RIDE } from '../tuning'
import { closest, type Body } from '../sim/motion'
export const el = (id: string) => document.getElementById(id)!
export function html(id: string, s: string) {
  const e = el(id)
  if (e.dataset.key !== s) {
    e.innerHTML = s
    e.dataset.key = s
  }
}
export function button(action: string, text: string, kind = 'paper') {
  return '<button class="btn p-' + kind + '" data-do="' + action + '"><span>' + text + '</span></button>'
}
export function mount() {
  const style = document.createElement('style')
  style.textContent = panelCss()
  document.head.append(style)
  el('ui').innerHTML = `<div id="hud">
 <div id="sign" class="abs p-ink col g4"></div><div id="cash" class="abs p-ink col g4"></div>
 <div id="helm" class="abs p-ink row g12"></div>
 <div id="mini" data-do="m" role="button" aria-label="Chart" class="abs p-ink"><div><img class="px" id="map" alt=""><canvas class="abs px" width="62" height="62" id="far" style="width:124px;height:124px;left:calc(50% - 62px);top:calc(50% - 62px)" hidden></canvas><div id="trace" class="abs"></div><i id="target" hidden></i><svg id="pin" width="20" height="24" viewBox="0 0 10 12" shape-rendering="crispEdges"><path d="M4 0h2v2h1v2h1v2h1v2h1v3H7v-1H3v1H0V8h1V6h1V4h1V2h1z" fill="${C.ink}"/><path d="M4 2h2v2h1v2h1v2h1v1H1V8h1V6h1V4h1z" fill="${C.lamp}"/></svg></div></div>
 <div id="night" class="abs row g8"></div><div id="notice" class="abs"></div><div id="actions" class="row g8"></div><div id="strip" class="row g8"></div>
 <div id="controls"><button class="abs p-ink" id="horn" data-do="g">Horn</button><button class="abs p-ink" id="lamp" data-do="l">Lamp</button><div id="stick" class="abs p-slot"><div id="thumb" class="p-paper"></div></div><button id="gas" class="pad p-go t-title">Ahead</button><button id="brake" class="pad p-ink t-title">Brake</button></div></div><div id="menu"></div>`
}
export function hud(b: Body, g: import('../game').Game) {
  const { run: u } = g,
    h = u.hour % 24
  el('controls').hidden = !!u.camp || !!u.cast
  el('horn').hidden = g.conditions.hazard?.kind === 'elephants' || closest(b)?.spot === 'quiet'
  el('lamp').hidden = closest(b)?.spot === 'quiet' || (g.conditions.hazard?.kind === 'elephants' && !b.light)
  const p = closest(b, 65),
    car = b.ride === 'cng',
    r = RIDE[b.ride],
    speed = Math.round(Math.abs(b.v) * 3.6)
  html(
    'sign',
    `<div class="row g8">${p?.bn ? bangla(p.bn, 14) : ''}<span class="lit t-title">${p?.en ?? (car ? 'Hill road' : 'Kaptai Lake')}</span></div><span class="mut hudtime">${r.en} · Day ${u.day - u.startDay + 1} · ${time(h)} · ${season(u.day).en}</span>${dayLine(h)}`,
  )
  html(
    'cash',
    `<div class="row g8">${icon('coins')}<span class="t-head">Tk ${u.money}</span><button data-do="escape" aria-label="Pause">Ⅱ</button></div><div class="row g8">Joma ${joma(u)} ${marks(u.marks)}</div>`,
  )
  html(
    'helm',
    `<div class="col g4"><span class="row g8">${icon('fuel')}${bar(u.fuel[g.fuel] / r.tank, C.lamp, 8)}</span><span>${u.fuel[g.fuel].toFixed(1)} L · ${r.fuel}</span></div><div class="col"><div class="row g4"><span class="t-head">${speed}</span>km/h</div><span class="wide">${stairs(speed, Math.round(r.cruise * 3.6))}</span></div>`,
  )
  if (!el('map').hasAttribute('src')) (el('map') as HTMLImageElement).src = './img/chart.png'
  el('map').style.left = 'calc(50% - ' + Math.round(b.x / 5) + 'px)'
  el('map').style.top = 'calc(50% - ' + Math.round(b.z / 5) + 'px)'
  el('pin').style.rotate = Math.PI - b.a + 'rad'

  const j = u.job,
    s = g.stage,
    n = u.aboard.people

  if (!u.camp && !u.cast)
    html(
      'actions',
      b.grounded
        ? button('q', 'Q · Pole off', 'go')
        : g.dry
          ? button('h', 'H · Help') +
            (u.reserve?.[g.fuel] ? button('use', 'Use can') : '') +
            (g.at ? button('fuel', 'Fuel', 'go') : '') +
            (car ? '' : button('a', 'Left') + button('d', 'Right'))
          : s?.kind === 'swap' && g.at?.id === s.site
            ? button('e', 'E · Change to boat', 'go')
            : g.at
              ? button('e', j ? 'E · Fuel' : 'E · Stop here', 'go') +
                button('o', b.engine ? 'O · Engine off' : 'O · Start') +
                (!b.engine ? button('c', 'Hold C') : '')
              : !b.engine
                ? button('o', 'O · Start engine')
                : '',
    )
  html(
    'strip',
    j && s
      ? `<div class="p-paper row g8 mission"><span class="col"><span class="t-title">${STAGE[s.kind]} ${s.p.at}</span><span class="mutp">${s.kind === 'release' && b.engine ? 'O · Switch off' : s.kind === 'swap' ? 'Stop and press E' : s.p.who === 'guide' ? 'Meet your guide' : s.kind === 'view' && b.engine ? 'O · Engine off' : s.p.sunrise ? 'Sunrise · Hold C' : s.kind === 'fish' ? (u.jobKg ?? 0).toFixed(1) + '/' + s.p.kg + ' kg' : s.kind === 'camp' ? 'Pitch at dusk' : g.inRing ? Math.ceil(g.stageTime - (u.waitS ?? 0)) + ' s' : u.stage + 1 + '/' + j.stages.length + ' · ' + j.km + ' km'} · Tk ${j.pay}${j.timeLimitS ? ' · ' + Math.ceil(j.timeLimitS - u.jobClockS) + ' s' : ''}</span></span>${n ? '<img class="px" alt="" src="./img/face_' + rider(g) + '.png"><span>' + face(u.comfort) + '<br>+' + tip(j.pay, u.comfort) + '</span>' : ''}</div>`
      : b.cruise
        ? '<span class="p-ink">Cruise</span>'
        : '',
  )
  if (!g.conditions.warning && (g.remain > 0 || (!u.camp && !u.cast)))
    html(
      'notice',
      g.shutter > 0
        ? '<span class="p-ink row">Hold steady · ' + (2 - g.shutter).toFixed(1) + '</span>'
        : g.remain > 0
          ? '<span class="p-ink row">' + g.msg + '</span>'
          : '',
    )
  const far = el('far') as HTMLCanvasElement
  far.hidden = !outside(b.x, b.z)
  if (!far.hidden && g.age - lastFar > 0.5) {
    lastFar = g.age
    farChart(far, g, 10)
  }
  if (lastPath !== g.path) {
    lastPath = g.path
    html('trace', trace(g.path))
  }
  el('trace').style.left = el('map').style.left
  el('trace').style.top = el('map').style.top
  const pin = el('target')
  const target = g.path.at(-1)
  if (s || target) {
    const dx = (target?.[0] ?? s!.x) - b.x,
      dz = (target?.[1] ?? s!.z) - b.z,
      z = Math.max(5, Math.hypot(dx, dz) / (el('mini').clientWidth / 2 - 18))
    pin.style.transform = 'translate(' + dx / z + 'px,' + dz / z + 'px)'
  }
  pin.hidden = !s && !target
  nightHud(g)
  if (g.conditions.warning) {
    html('notice', '<span class="row p-ink">' + g.conditions.warning + '</span>')
    if (g.sky === 'squall') html('night', button('bail', 'Space · Bail'))
    if (g.conditions.hazard?.kind === 'elephants')
      html('night', button('o', b.engine ? 'O · Engine off' : 'O · Start'))
  }
}
import { season } from '../jobs/calendar'
import { nightHud } from './night'
import { rider } from '../render/crew'
import { joma } from '../jobs/run'
import { STAGE } from './text.en'
import { face, tip } from '../jobs/comfort'
export const time = (h: number) =>
  [Math.floor(h) % 24, Math.floor((h % 1) * 60)].map((v) => String(v).padStart(2, '0')).join(':')

import { outside } from '../world/far'
import { farChart, trace } from './chart'
let lastFar = -1
let lastPath: import('../world').Point[] = []
