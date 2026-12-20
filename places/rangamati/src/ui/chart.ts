import type { Game } from '../game'
import { DRIVE, RIDE } from '../tuning'
import { button, el } from './hud'
import { supply } from '../sim/fuel'
import { route } from '../world/route'
import type { Point } from '../world'
export function chart(g: Game) {
  const r = g.run,
    from = g.atlas.site(r.siteId),
    mode = g.by
  const list = g.atlas
    .reach(from.id, mode, r.level, 60000)
    .filter((q) => !q.to.far || q.m < 8500 || r.found?.includes(String(q.to.id)) || q.to.id === g.stage?.site)
  const selected = list.find((q) => q.to.id === (g.selected ?? g.stage?.site)) ?? list[0]
  const line = (m: number) =>
    (m * DRIVE.kmPerM).toFixed(1) + ' km · ' + ((m * RIDE[g.b.ride].use) / 1000).toFixed(1) + ' L'
  g.selected = selected?.to.id
  const preview = selected ? pathFor(g, selected.to.id) : []
  const v = el('menu')
  v.innerHTML = `<div class="chart p-ink row g12"><div class="mapbox"><div class="plot"><img src="./img/chart.png" class="px" width="1536" height="2304" alt="Kaptai Lake">
 ${trace(preview)}${[from, ...list.map((q) => q.to)]
   .map((p) => {
     const pos = (mode === 'road' ? p.stand : p.moor)!
     const q = r.told.includes(p.id) ? supply(g, p.id) : null
     return `<button class="dot ${p === selected?.to ? 'chosen' : ''}" data-do="to-${p.id}" style="left:${pos[0] / 5}px;top:${pos[1] / 5}px" title="${p.en}">${q ? (q.litres ? 'Fuel' : 'Dry') : ''}</button>`
   })
   .join('')}
 <span class="dot here" style="left:${g.b.x / 5}px;top:${g.b.z / 5}px"></span></div></div>
 <div class="col g8 destinations"><div class="t-head">From ${from.en}</div><span class="lit">${r.fuel[g.fuel].toFixed(1)} L of ${g.fuel}</span>
 <div class="col g4 scroll">${list
   .map(({ to, m }) => {
     const q = r.told.includes(to.id) ? supply(g, to.id) : null
     return `<button class="col p-${to === selected?.to ? 'lamp' : 'slot'}" data-do="to-${to.id}"><span class="t-title">${to.en}${to.far ? ' · River' : ''}</span>${line(m)}${q ? (q.litres ? ' · Tk ' + q.price + '/L' : ' · Dry') : ''}</button>`
   })
   .join('')}</div>
 ${selected ? button('follow', 'Follow · ' + selected.to.en, 'go') : ''}${button('unroute', 'Clear route')}${button('escape', 'Back')}</div></div>`
  const box = v.querySelector('.mapbox')!,
    pos = preview.at(-1) ?? [g.b.x, g.b.z]
  if (selected?.to.far || from.far) {
    box.innerHTML =
      '<canvas class="px" id="riverplot" width="300" height="300" style="width:600px;height:600px"></canvas>'
    farChart(el('riverplot') as HTMLCanvasElement, g, 20, preview)
    box.scrollLeft = 300 - box.clientWidth / 2
    box.scrollTop = 300 - box.clientHeight / 2
  } else {
    box.scrollLeft = pos[0] / 5 - box.clientWidth / 2
    box.scrollTop = pos[1] / 5 - box.clientHeight / 2
  }
  v.querySelector('.p-lamp')?.scrollIntoView({ block: 'nearest' })
}
export function trace(path: Point[]) {
  return (
    '<svg width="1536" height="2304" class="abs trace"><polyline fill="none" stroke="#F0B840" stroke-width="4" points="' +
    path.map((p) => p[0] / 5 + ',' + p[1] / 5).join(' ') +
    '"/></svg>'
  )
}
export function pathFor(g: Game, id: string | number) {
  const p = g.atlas.site(id),
    target = g.by === 'road' ? p.stand : p.moor
  const upper = g.b.z < 0 && g.b.x < 900
  if (g.by === 'water' && upper !== (p.gate === 'chengi')) {
    const port = g.atlas.site(upper ? 'chengi:0' : 29)
    return route(g.b, port.moor!, g.level)
  }
  return target ? route(g.b, target, g.level) : []
}

import { shore, type as terrain } from '../world'
export function farChart(canvas: HTMLCanvasElement, g: Game, unit: number, path = g.path) {
  const ctx = canvas.getContext('2d')!,
    n = canvas.width
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = g.b.x + (i - n / 2) * unit,
        z = g.b.z + (j - n / 2) * unit
      const s = shore(x, z, g.level)
      ctx.fillStyle =
        s > 0
          ? s < 5 && g.run.aboard.guide
            ? '#74B7D6'
            : '#2B7386'
          : terrain(x, z) === 1
            ? '#5f7f5c'
            : '#9aa873'
      ctx.fillRect(i, j, 1, 1)
    }
  ctx.fillStyle = '#F0B840'
  for (const [x, z] of path) ctx.fillRect((x - g.b.x) / unit + n / 2, (z - g.b.z) / unit + n / 2, 1, 1)
  ctx.fillStyle = '#EFECE1'
  ctx.fillRect(n / 2 - 1, n / 2 - 1, 3, 3)
}
