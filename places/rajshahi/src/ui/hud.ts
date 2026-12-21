// From ../sylhet/src/ui/hud.ts
import * as P from './parts.js'
import { C } from './pixel.js'
import { type Point, type Region, dist } from '../world/map'
import { clearInput, element } from './input'
export const button = (act: string, label: string, kind = 'ink') =>
  `<button class="btn p-${kind}" data-act="${act}">${label}</button>`
export const time = (s: number) =>
  Math.floor(Math.ceil(Math.max(0, s)) / 60) + ':' + String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')
export const menu = (s = '', kind = 'paper') => {
  clearInput()
  element('menu').innerHTML = s ? `<article class="p-${kind}">${s}</article>` : ''
}
export const notice = (t: string) =>
  t ? `<span class="p-ink abs tip" style="padding:2px 6px">${t}</span>` : ''
export const way = (p: Point, to: Point) => {
  const x = to.x - p.x,
    z = to.z - p.z
  return (
    ['↓', '↘', '→', '↗', '↑', '↖', '←', '↙'][(Math.round((Math.atan2(x - z, x + z) * 4) / Math.PI) + 8) % 8] +
    ' ' +
    (dist(p, to) > 100 ? (dist(p, to) / 100).toFixed(1) + ' km' : Math.ceil(dist(p, to)) + ' m')
  )
}
export function mini(p: Point, w: Region, goal: Point, extra = '') {
  const xy = (x: number, z: number) => [
    62 + (x - p.x - (z - p.z)) * 0.177,
    62 + (x - p.x + (z - p.z)) * 0.177,
  ]
  const [gx, gz] = xy(goal.x, goal.z),
    d = Math.max(1, Math.abs(gx - 62) / 54, Math.abs(gz - 62) / 54)
  const lines = w.lines
    .map(
      (l) =>
        `<polyline points="${l.p.map(([x, z]) => xy(x, z).join(',')).join(' ')}" fill="none" stroke="${C.paper}" stroke-width="2"/>`,
    )
    .join('')
  const sections =
    w.near.baguns
      ?.map(
        (s) =>
          `<rect x="${xy(s.x, s.z)[0] - 4}" y="${xy(s.x, s.z)[1] - 4}" width="8" height="8" fill="${C.ink}"/>`,
      )
      .join('') || ''
  return P.mini(
    mapLayer(p, w) +
      `<svg class="abs" style="left:0;top:0" width="124" height="124">${sections}${lines}${extra}<rect x="${58 + (gx - 62) / d}" y="${58 + (gz - 62) / d}" width="8" height="8" fill="${C.mustard}"/></svg>`,
  )
}
// Draw the seasonal shoreline once per loaded region. Move the chart
// underneath its fixed centre arrow between refreshes.
let mapRegion: Region | undefined,
  tex = '',
  mx = 0,
  mz = 0
function mapLayer(p: Point, w: Region) {
  if (w !== mapRegion) {
    mapRegion = w
    mx = p.x
    mz = p.z
    const c = document.createElement('canvas')
    c.width = c.height = 80
    const g = c.getContext('2d')!
    for (let j = 0; j < 80; j++)
      for (let i = 0; i < 80; i++) {
        const x = mx + (i + j - 80) * Math.SQRT1_2 * 8,
          z = mz + (j - i) * Math.SQRT1_2 * 8
        g.fillStyle = w.out(x, z) ? C.ink : w.edge(x, z) > 0 ? C.teal : C.mint
        g.fillRect(i, j, 1, 1)
      }
    tex = c.toDataURL()
  }
  const dx = p.x - mx,
    dz = p.z - mz
  return `<img class="abs px" alt="" src="${tex}" style="width:160px;height:160px;left:${-18 - Math.round((dx - dz) * 0.177)}px;top:${-18 - Math.round((dx + dz) * 0.177)}px">`
}

// Retain live controls across the clock and sway updates, including during a finger press.
const fragments = new Map<string, string>()
let previous = ''
const template = document.createElement('template')
export function updateHud(markup: string) {
  if (previous === markup) return
  previous = markup
  const root = element('hud')
  template.innerHTML = markup
  const keep = new Set<string>()
  let i = 0
  for (const panel of Array.from(template.content.children)) {
    const name = panel.getAttribute('data-name') || panel.id || panel.className.toString() || String(i)
    keep.add(name)
    const html = panel.outerHTML
    if (fragments.get(name) !== html || root.children[i]?.getAttribute('data-hud') !== name) {
      fragments.set(name, html)
      panel.setAttribute('data-hud', name)
      if (root.children[i]) root.children[i].replaceWith(panel)
      else root.append(panel)
    }
    i++
  }
  while (root.childElementCount > i) root.lastElementChild!.remove()
  for (const name of fragments.keys()) if (!keep.has(name)) fragments.delete(name)
}
