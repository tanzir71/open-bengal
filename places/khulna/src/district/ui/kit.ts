import { panel, body, title, barOnPaper } from './parts.js'
import { icon, C, panelCss } from './pixel.js'
export * from './parts.js'
export { icon, C }
export function setup() {
  if (!document.querySelector('#frames')) {
    const s = document.createElement('style')
    s.id = 'frames'
    s.textContent = panelCss()
    document.head.append(s)
  }
}
export const names: Record<string, string> = {
  dherosh: 'Okra',
  egg_duck: 'Duck eggs',
  egg_hen: 'Hen eggs',
  lau: 'Bottle gourd',
  begun: 'Aubergine',
  lal_shak: 'Red amaranth',
  shosha: 'Cucumber',
  puishak: 'Malabar spinach',
  mula: 'Radish',
  korola: 'Bitter gourd',
  shim: 'Hyacinth bean',
  kumra: 'Pumpkin',
  rosh: 'Sap for boiling',
}
export const label = (k: string): string =>
  k.endsWith('_old')
    ? 'Overgrown ' + label(k.slice(0, -4))
    : names[k] || k.charAt(0).toUpperCase() + k.slice(1).replaceAll('_', ' ')
export const time = (m: number) =>
  [Math.floor(m / 60) % 24, Math.floor(m % 60)].map((n) => String(n).padStart(2, '0')).join(':')
export const button = (k: string, t: string, style = 'paper', ic = '') =>
  '<button class="btn p-' +
  style +
  '" data-action="' +
  k +
  '">' +
  (ic ? icon(ic) : '') +
  '<span>' +
  t +
  '</span></button>'
export const card = (name: string, content: string, style = 'paper') =>
  panel(
    style,
    [8, 12],
    '<header class="row sp g16"><span class="t-head">' +
      name +
      '</span>' +
      button('close', 'Close', 'ink') +
      '</header>' +
      content,
    'col g12 sheet',
  )
export const meter = (i: string, name: string, v: number, c = C.teal) =>
  '<div class="row g8">' +
  icon(i) +
  '<span class="col grow"><span class="row sp">' +
  title(name) +
  body(Math.round(v * 100) + '%') +
  '</span>' +
  barOnPaper(v, c, 16, 8, 10) +
  '</span></div>'
export const item = (ic: string, k: string, t: string, l: string) =>
  '<button data-action="' +
  k +
  '" class="item row g12">' +
  icon(ic) +
  '<span class="col grow g4">' +
  title(t) +
  body(l, 'mut') +
  '</span></button>'
const htmlCache = new WeakMap<HTMLElement, string>()
export function replace(el: HTMLElement, html: string) {
  if (htmlCache.get(el) === html) return
  const top = el.firstElementChild?.scrollTop || 0
  htmlCache.set(el, html)
  el.innerHTML = html
  if (top && el.firstElementChild) el.firstElementChild.scrollTop = top
}
