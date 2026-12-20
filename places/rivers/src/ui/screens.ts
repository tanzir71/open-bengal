import { LOGO } from './logo'
import { ICONS } from './icons'
import { C, icon, bangla, pixelLine } from './pixel'
import { menu, hud, release } from './hud'
import type { Summary } from '../jobs/run'
import { TITLE } from '../tuning'
export const esc = (s: unknown) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const btn = (a: string, label: string, skin = 'ink', ic?: keyof typeof ICONS) =>
  `<button class="btn ${skin === 'plain' ? skin : 'p-' + skin}" data-act="${a}">${ic ? icon(ic) : ''}<span>${esc(label)}</span></button>`
export const row = (body: string) => '<div class="row g8">' + body + '</div>'
export const titleLogo = `<svg class="logo" aria-label="${TITLE}" width="${LOGO.w * 7}" height="${LOGO.h * 7 + 8}" viewBox="0 0 ${LOGO.w} ${LOGO.h + 1.2}" shape-rendering="crispEdges">${[C.ink, C.red, C.paper].map((c, i) => `<path transform="translate(0 ${[1, 0.75, 0][i]})" d="${LOGO.d}" fill="${c}"/>`).join('')}</svg>`
export function screen(kind: string, body: string) {
  release()
  hud.hidden = kind !== 'play'
  menu.hidden = !hud.hidden
  menu.className = kind
  menu.innerHTML = body
}
export function sheet(head: string, body: string) {
  screen('panel', `<div class="sheet p-paper col g12"><div class="t-head">${esc(head)}</div>${body}</div>`)
}
export function title(saved: boolean, persistent: boolean) {
  screen(
    'title',
    `<div id="front" class="col g8">
 <span class="must">${bangla('তেরো নদী', 20, 3)}</span>${titleLogo}
 ${persistent ? '' : '<span class="p-ink">Storage unavailable. Cannot save.</span>'}
 ${saved ? btn('resume', 'Resume', 'mustard', 'play') : ''}
 ${btn('new', 'New run', saved ? 'plain' : 'mustard', saved ? undefined : 'play')}
 ${btn('history', 'Past runs', 'plain')}
 ${btn('settings', 'Settings', 'plain')}
 </div><span class="abs mut" id="credit">Map data: OpenStreetMap contributors, EC JRC/Google, ESA WorldCover</span>`,
  )
}
export function card(r: Summary) {
  const w = Math.min(400, innerWidth * 0.76),
    h = innerHeight <= 540 ? 68 : 132
  const X = r.track.map((p) => p[0]),
    Z = r.track.map((p) => p[1])
  const scale = Math.max(
    32,
    (Math.max(...X) - Math.min(...X)) / (w - 20),
    (Math.max(...Z) - Math.min(...Z)) / (h - 18),
  )
  const x = (Math.min(...X) + Math.max(...X)) / 2 / scale - w / 2,
    z = (Math.min(...Z) + Math.max(...Z)) / 2 / scale - h / 2
  return `<section id="card" class="col p-ink g6"><div class="row sp"><span class="t-head">${TITLE}</span>${bangla('তেরো নদী', 14)}</div>
 <div class="t-hero must">${r.score}</div>
 ${
   r.track.length
     ? `<div id="trace"><img class="px abs" src="./img/chart_1x.png" width="${59392 / scale}" height="${77824 / scale}" style="left:${-x}px;top:${-z}px">${pixelLine(
         r.track.map(([a, b]) => [a / scale - x, b / scale - z]),
         3,
         C.mustard,
         w,
         h,
       )}</div>`
     : ''
 }
 <div class="t-title">${Number(r.km)} km · ${Number(r.jobs)} jobs · ${Number(r.home)} home</div><div class="mut">${esc(r.seed)} · ${esc(r.endedAt)}</div>
 <a class="mark" href="https://tanziro.com" target="_blank" rel="noopener">tanziro.com</a></section>`
}
