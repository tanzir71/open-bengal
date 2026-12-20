// From reference/ui/parts.js and places/dhaka/src/ui/pages.ts, with typed actions and responsive panels.
import { C, icon } from './pixel'
import { LOGO } from './logo'
export const glyph = (id: string) => icon(id as Parameters<typeof icon>[0])
export const title = (t: string, c = '') => `<span class="t-title ${c}">${t}</span>`
export const body = (t: string, c = 'mut') => `<span class="t-body ${c}">${t}</span>`
export const pd = (kind: string, v: number, h: number) =>
  `${v}px ${h}px ${v + (['paper', 'mustard', 'red', 'teal', 'mint'].includes(kind) ? 4 : 0)}px`
export const panel = (kind: string, html: string, cls = 'col g12') =>
  `<div class="p-${kind} ${cls}" style="padding:${pd(kind, 8, 12)}">${html}</div>`
export const btn = (a: string, t: string, kind = 'ink', ic = '') =>
  `<button data-act="${a}" class="btn p-${kind}">${ic ? glyph(ic) : ''}${t}</button>`
export const spr = (f: string) => `<img class="px" src="img/${f}.png" alt="">`
export const logo = (u = 7) =>
  `<svg aria-label="Open Bengal" width="${LOGO.w * u}" height="${LOGO.h * u + 8}" viewBox="0 0 ${LOGO.w} ${LOGO.h + 8 / u}" shape-rendering="crispEdges">${[
    [1, C.ink],
    [0.75, C.red],
    [0, C.paper],
  ]
    .map(([y, c]) => `<path transform="translate(0 ${y})" d="${LOGO.d}" fill="${c}"/>`)
    .join('')}</svg>`
export const wrap = (html: string, cls = '') => `<div class="row wrap g8 ${cls}">${html}</div>`
export const escape = (s: string) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
