// The parts only this game has: the tide strip, the purse, the boat panel, trips, catches. Plain HTML strings; port the markup and classes.
import { C, icon, bar, bangla } from './pixel.js'
import { GAME } from './game.js'
import { put, panel, chip, title, body, mark, keys, meters, stairs, mini, spr } from './parts.js'

const px = (x, y, w, h, c, o = '') => `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${c}"${o}/>`
/**
 * The tide strip, the signature of this game: the next 24 hours on one line. Height of the sea, day and night, the storm if you know of one, and the hour you must be back.
 * s: { clock, tide[180], night[180], storm: [from, to] | null, by, next } with one column for every 8 minutes. The present is column 15. In the game it scrolls.
 */
export function tideStrip(s, { w = 180, h = 22 } = {}) {
  const run = (a, f) => {
    for (let i = 0; i < w;) {
      const v = f(i)
      let k = i
      while (k < w && f(k) === v) k++
      a(i, k - i, v)
      i = k
    }
  }
  let sky = '',
    sea = '',
    top = '',
    st = ''
  run(
    (x, n, v) => {
      sky += px(x, 0, n, h, v ? '#0D1729' : '#34557A')
    },
    (i) => s.night[i],
  )
  const y = (i) => h - 3 - Math.round(((s.tide[i] + 1.3) / 2.6) * 11)
  run(
    (x, n, v) => {
      const [yy, nn] = v.split(',').map(Number)
      sea += px(x, yy + 1, n, h - yy - 1, nn ? '#1F4F6B' : C.teal)
      top += px(x, yy, n, 1, nn ? '#6FA9C4' : C.sky)
    },
    (i) => y(i) + ',' + s.night[i],
  )
  for (const [a, b] of [
    [24, 3],
    [61, 5],
    [97, 2],
    [118, 4],
    [139, 2],
    [158, 5],
    [171, 3],
  ])
    if (s.night[a]) st += px(a, b, 1, 1, '#8FA6BC')
  let storm = ''
  if (s.storm) {
    const a = Math.max(0, s.storm[0]),
      b = Math.min(w, s.storm[1])
    let dots = ''
    for (let i = a; i < b; i++)
      for (let j = 2; j < h; j++) if ((i + j) % 4 === 0) dots += `M${i} ${j}h1v1h-1z`
    storm = `<path d="${dots}" fill="${C.red}"/>` + px(a, 0, b - a, 2, C.red) + px(a, 0, 1, h, C.red)
  }
  const by = s.by ? px(s.by, 1, 1, h - 1, C.mustard) + px(s.by + 1, 1, 5, 4, C.mustard) : '',
    now =
      px(14, 0, 3, h, C.ink) + px(15, 0, 1, h, C.paper) + px(13, 0, 5, 1, C.paper) + px(14, 1, 3, 1, C.paper)
  return `<svg data-name="Tide, 24 hours" aria-label="Tide for the next 24 hours" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" style="display:block;flex:none" shape-rendering="crispEdges">${sky}${st}${sea}${top}${storm}${by}${now}</svg>`
}
export const hm = (t) => {
  const m = Math.round(((t % 1440) + 1440) % 1440)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const tide = (s, o = {}) =>
  put(
    'Tide strip',
    'ink',
    [1, 6],
    `left:50%;top:20px;transform:translateX(-50%);${o.st || ''}`,
    `<span class="col" style="width:68px">${title(s.clock)}${body(o.day || 'Day 4', 'mut')}</span>${tideStrip(s)}<span class="col" style="width:84px"><span class="row ${s.next.rising ? 'skyc' : 'mut'}" style="height:24px">${icon(s.next.rising ? 'tide' : 'ebb')}</span>${body(`${s.next.rising ? 'High' : 'Low'} ${hm(s.next.at)}`, 'mut')}</span>`,
    'row g12',
  )
/** What you are doing, under the tide strip. One line, paper. */
export const task = (t, l, ic = 'flag') =>
  put(
    'Task',
    'paper',
    [0, 8],
    'left:50%;top:88px;transform:translateX(-50%);height:38px',
    `<span class="teal row">${icon(ic)}</span>${title(t)}${body(l, 'mutp')}`,
    'row g12',
  )
/** Long names take two lines, so the sign never reaches the tide strip. */
export const sign = (bn, en, line) =>
  en.length > 13
    ? put(
        'Place sign',
        'ink',
        '6px 8px 1px',
        'left:24px;top:20px',
        `${bangla(bn, 14)}<span class="t-title must">${en}</span>${body(line, 'mut')}`,
        'col g4',
      )
    : put(
        'Place sign',
        'ink',
        '6px 8px 1px',
        'left:24px;top:20px',
        `<div class="row g8" style="align-items:flex-end">${bangla(bn, 18)}<span class="t-title must" style="line-height:20px">${en}</span></div>${body(line, 'mut')}`,
        'col g4',
      )
export const purse = (tk, line) =>
  put(
    'Purse',
    'ink',
    [1, 8],
    'right:24px;top:20px',
    `<span class="row g8" style="justify-content:flex-end"><span class="must row">${icon('coins')}</span>${title(tk)}</span><span class="row" style="justify-content:flex-end">${body(line, 'mut')}</span>`,
    'col',
  )
/** Bottom left: diesel, hull, strength, ice. Then speed, throttle, and one line of state. */
export const helm = (o) =>
  put(
    'Boat panel',
    'ink',
    [2, 8],
    'left:24px;bottom:20px',
    `${meters(o.meters)}<div class="col g8"><span class="row g8" style="align-items:flex-end"><span class="t-head">${o.v}</span><span class="t-body mut" style="line-height:24px">${GAME.unit}</span>${o.sail ? `<span class="skyc row" style="margin-left:6px">${icon('sail')}</span>` : ''}</span>${stairs(o.th ?? o.v * 9)}${body(o.note, o.low ? 'red' : 'mut')}</div>`,
    'row g20',
  )
export const hold = (kg, cap, fresh) =>
  put(
    'Hold',
    'ink',
    [0, 8],
    'left:24px;bottom:150px;height:38px',
    `<span class="mintc row">${icon('fish')}</span>${title(kg)}${body(`of ${cap} kg`, 'mut')}${bar(fresh, C.sky, 6, 6, 10)}`,
    'row g8',
  )
/** Everything on screen while you sail. */
export const hud = (o) =>
  sign(...o.sign) +
  tide(o.s, { day: o.day }) +
  purse(o.tk, o.owe) +
  (o.hold ? hold(...o.hold) : '') +
  helm(o) +
  mini(
    o.map
      ? `<img class="px" data-name="Chart cut" src="img/mini_${o.map}.png" width="124" height="124">`
      : '',
  ) +
  (o.task ? task(...o.task) : '') +
  (o.keys ? keys(o.keys) : '') +
  mark
/** A fish sprite in a fixed box. m: middle size. */
export const fish = (k, m = false, w = m ? 152 : 80, h = m ? 100 : 46) => spr((m ? 'fm_' : 'f_') + k, w, h)
export const note = (ic, t, c = 'mutp') => `<span class="row g4 ${c}">${icon(ic)}${body(t)}</span>`
/** A wave set. n is the one coming: paper. Gone: raised ink. Still to come: sky. */
export const waves = (l, n) =>
  `<span class="row g4" data-name="Wave set" style="align-items:flex-end">${l.map((b, i) => `<svg width="${b ? 48 : 36}" height="34" viewBox="0 0 ${b ? 24 : 18} 17" shape-rendering="crispEdges"><path d="${b ? 'M0 15h3v-3h3V7h3V3h3V1h5v3h2v3h-3V5h-3v4h2v3h4v3h5v2H0z' : 'M0 15h4v-2h3v-2h3V9h3v2h2v2h3v4H0z'}" fill="${i === n ? C.paper : i < n ? C.raise : C.sky}"/></svg>`).join('')}</span>`
