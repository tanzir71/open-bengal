import { C } from './pixel'
import { GAME } from './game'
import { LOGO } from './logo'
export const rule = `<div data-name="Perforation" style="height:2px;overflow:hidden"><svg width="1200" height="2" viewBox="0 0 600 1" style="display:block" shape-rendering="crispEdges"><path fill="${C.ink}" d="${Array.from({ length: 120 }, (_, i) => `M${i * 5} 0h2v1h-2z`).join('')}"/></svg></div>`
export const logo = (u = 7) =>
  `<svg data-name="Logo" aria-label="${GAME.name}" width="${LOGO.w * u}" height="${LOGO.h * u + 8}" viewBox="0 0 ${LOGO.w} ${LOGO.h + 8 / u}" style="display:block" shape-rendering="crispEdges">${[
    [1, C.ink],
    [0.75, C.weave],
    [0, C.paper],
  ]
    .map(([y, c]) => `<path transform="translate(0 ${y})" d="${LOGO.d}" fill="${c}"/>`)
    .join('')}</svg>`
export const dayLine = (h: number) =>
  `<span class="row" data-name="Day line" style="gap:2px;height:10px;align-items:flex-end">${Array.from(
    { length: 24 },
    (_, i) => {
      const day = i >= 6 && i < 18,
        now = Math.floor(h) === i
      return `<i style="width:4px;height:${now ? 10 : 4}px;background:${now ? C.paper : i < h ? (day ? C.lamp : C.sky) : day ? 'rgba(240,184,64,.3)' : 'rgba(116,183,214,.28)'}"></i>`
    },
  ).join('')}</span>`
export const marks = (n: number, s = 14) =>
  `<span class="row" data-name="Marks" style="gap:4px">${[0, 1, 2].map((i) => `<i style="display:block;width:${s}px;height:${s}px;border:2px solid ${i < n ? C.red : 'currentColor'};background:${i < n ? C.red : 'rgba(0,0,0,0)'};opacity:${i < n ? 1 : 0.45}"></i>`).join('')}</span>`
export const stairs = (v: number, top = 60) =>
  `<span class="row" data-name="Throttle" style="align-items:flex-end;gap:2px;height:26px">${Array.from({ length: 10 }, (_, i) => `<i style="width:6px;height:${8 + i * 2}px;background:${i < Math.round((v / top) * 10) ? (i < 6 ? C.go : i < 8 ? C.lamp : C.red) : 'rgba(169,175,200,.22)'}"></i>`).join('')}</span>`
