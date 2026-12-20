import { icon, bar, bangla, C } from './pixel'
import { chart } from './chart'
import type { Flight } from '../sim/flight'
import { distance, type Site, type World, type Point } from '../world/world'
import type { Cabin } from '../dispatch/types'
import { HELIS, FLY, LOAD } from '../tuning'
export const $ = (id: string) => document.getElementById(id)!
// Keep interactive DOM nodes and focus stable while clocks and distances change.
const cache = new Map<string, string>()
const template = document.createElement('template')
function sync(el: Node, next: Node) {
  if (el.nodeType === Node.TEXT_NODE) {
    if (el.nodeValue !== next.nodeValue) el.nodeValue = next.nodeValue
    return
  }
  if (el instanceof Element && next instanceof Element) {
    for (const attr of Array.from(el.attributes))
      if (!next.hasAttribute(attr.name)) el.removeAttribute(attr.name)
    for (const attr of next.attributes)
      if (el.getAttribute(attr.name) !== attr.value) el.setAttribute(attr.name, attr.value)
  }
  for (let i = 0; i < next.childNodes.length; i++) {
    const a = el.childNodes[i],
      b = next.childNodes[i]
    if (!a) el.appendChild(b.cloneNode(true))
    else if (a.nodeName !== b.nodeName) el.replaceChild(b.cloneNode(true), a)
    else sync(a, b)
  }
  while (el.childNodes.length > next.childNodes.length) el.lastChild!.remove()
}
export function html(id: string, s: string) {
  if (cache.get(id) === s) return
  const el = $(id)
  if (el.querySelector('button')) {
    template.innerHTML = s
    sync(el, template.content)
  } else el.innerHTML = s
  cache.set(id, s)
}
export const btn = (text: string, action: string, kind = 'ink') =>
  `<button class="btn p-${kind}" data-do="${action}">${text}</button>`
export const panel = (s: string, kind = 'ink') => `<div class="p-${kind} box col g8">${s}</div>`
export const name = (s: { en: string; bn: string }) =>
  `<span class="row g8 wrap"><span class="t-title">${s.en}</span> ${bangla(s.bn, 14)}</span>`
export const hud = $('hud'),
  screen = $('screen')
hud.innerHTML = `<div id="nestbar" hidden class="abs"><span></span></div><div id="place" class="abs p-ink col"></div>
<div id="score" class="abs p-ink row g8"></div>
<div id="calls" class="abs col"></div>
<div id="helm" class="abs p-ink col g4"></div>
<button id="mini" class="abs p-ink" data-do="map" aria-label="Flight map"><canvas width="64" height="64"></canvas></button>
<div id="nav" class="abs"></div><div id="radio" class="abs"></div>
<div id="stick" class="abs p-slot"><span class="p-paper"></span></div>
<div id="touch" class="abs col g4"></div><div id="help" class="abs p-ink row g12">WASD or arrows · Shift altitude · Space brake · M map · Tap destination to guide</div>
<div id="action" class="abs"></div><div id="gun" class="abs"></div><div id="hazard" class="abs"></div><div id="alerts" class="abs"></div>`
const mini = document.querySelector<HTMLCanvasElement>('#mini canvas')!.getContext('2d')!
export let map: HTMLCanvasElement
export function prepareMap(w: World) {
  const [x, z, u, v] = w.front.box
  map = chart(w, x, z, 16, Math.ceil((u - x) / 16), Math.ceil((v - z) / 16))
}
export type Destination = Point & { en: string; id: string; kind: string }
export function instruments(
  w: World,
  f: Flight,
  target: Destination,
  guide: boolean,
  people: number,
  score = '0',
  line = 'Chengi Valley',
  fuel = 1,
  hull = 1,
  load = '',
  tone: string = C.mint,
  cabin?: Cabin,
) {
  const here = w.near(f.x, f.z, 100) ?? w.front,
    h = HELIS[f.key]
  html('place', name(here) + `<span class="mut">${line}</span>`)
  html(
    'score',
    `<span class="t-head">${score}</span>` +
      btn(icon('pause') + '<span class="sr">Pause</span>', 'pause', 'slot'),
  )
  const seatColor = (i: number) => {
    if (i >= people) return C.raise
    if (!cabin || i < cabin.teams * LOAD.teamSize) return C.mint
    if (i < (cabin.teams + cabin.tired) * LOAD.teamSize) return C.muted
    return i < people - cabin.people ? C.red : C.sky
  }
  const seats = Array.from(
    { length: h.seats },
    (_, i) => `<i style="background:${seatColor(i)};margin-left:${i % 5 ? 0 : 4}px"></i>`,
  ).join('')
  html(
    'helm',
    `<div class="row sp g8"><span class="t-title">${h.en}</span><span>${Math.round(f.speed * FLY.shownKmhPerMps)} km/h</span><span style="color:${f.safe || !f.low ? C.sky : C.red}">${f.landed ? 'Landed' : f.low ? 'Low' : 'High'}</span></div>
 <div class="row g4">${icon('fuel')}${bar(fuel, C.mustard, 12)} ${icon('shield')}${bar(hull, C.mint, 5)}</div>
 <div class="row g4 seats">${icon('users')}${seats}<span>${load || people + '/' + h.seats}</span></div>`,
  )
  const dx = target.x - f.x,
    dz = target.z - f.z,
    angle = Math.atan2((dx + dz) * 0.408, (dx - dz) * 0.707)
  const nav = $('nav')
  nav.style.left = 50 + Math.cos(angle) * 31 + '%'
  nav.style.top = 50 + Math.sin(angle) * 29 + '%'
  const d = distance(f, target)
  html(
    'nav',
    btn(
      `<span style="transform:rotate(${angle.toFixed(2)}rad);color:${tone}">${icon('right')}</span>${target.en} <span class="t-body" style="color:${tone}">${guide ? 'Guiding · ' : ''}${d < 100 ? Math.round(d) + ' m' : (d / 100).toFixed(1) + ' km'}</span>`,
      'guide',
      'ink',
    ),
  )
  const [x, z] = w.front.box
  mini.fillStyle = C.muted
  mini.fillRect(0, 0, 64, 64)
  mini.save()
  mini.translate(32, 32)
  mini.rotate(Math.PI / 4)
  mini.drawImage(map, Math.round((x - f.x) / 16), Math.round((z - f.z) / 16))
  for (const s of w.front.sites) {
    mini.fillStyle = s.id === target.id ? tone : C.ink
    mini.fillRect(Math.round((s.x - f.x) / 16) - 2, Math.round((s.z - f.z) / 16) - 2, 5, 5)
  }
  mini.rotate(-f.yaw)
  mini.fillStyle = C.red
  mini.beginPath()
  mini.moveTo(0, 5)
  mini.lineTo(-3, -3)
  mini.lineTo(3, -3)
  mini.fill()
  mini.restore()
  html('touch', btn(f.high ? 'Go low' : 'Go high', 'height', 'teal'))
}
export function nearestSite(w: World, f: Point, kind: string) {
  return w.front.sites
    .filter((s) => s.kind === kind)
    .sort((a: Site, b: Site) => distance(a, f) - distance(b, f))[0]
}
