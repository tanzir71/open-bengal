// The parts every screen is built from, as plain HTML strings. Port the markup and classes, not the string building.
import { C, icon, bar, bangla } from './pixel.js'
import { GAME } from './game.js'
import { LOGO } from './logo.js'

// ---------- panels
/** Bevelled panels have a 4 px lip at the bottom, so their visible face sits 2 px high. */
export const BEVEL = ['paper', 'mustard', 'red', 'teal', 'mint']
/** Panel padding. [v, h] centres the content on the visible face: flat panels get v above and below, bevelled ones 4 px more below. A string is used as is. */
export const pd = (kind, p) =>
  Array.isArray(p) ? `${p[0]}px ${p[1]}px ${p[0] + (BEVEL.includes(kind) ? 4 : 0)}px` : p
/** A panel placed on the screen. Name every panel: the name becomes the Figma layer. */
export const put = (name, kind, pad, at, html, cls = 'row g8') =>
  `<div class="abs p-${kind} ${cls}" data-name="${name}" style="padding:${pd(kind, pad)};${at}">${html}</div>`
/** A panel inside another. */
export const panel = (kind, pad, html, cls = 'row g8', st = '') =>
  `<div class="p-${kind} ${cls}" style="position:relative;padding:${pd(kind, pad)};${st}">${html}</div>`
/** A one-line chip, 38 px high like a button. Text always sits in a flex row: bare inline text picks up stray line height. */
export const chip = (kind, html, st = '') =>
  `<div class="p-${kind} row g8" style="position:relative;height:38px;padding:${BEVEL.includes(kind) ? '0 6px 4px' : '0 6px'};${st}">${html}</div>`

// ---------- text
export const title = (t, c = '') => `<span class="t-title ${c}">${t}</span>`
export const body = (t, c = '') => `<span class="t-body ${c}">${t}</span>`
export const rule = `<div data-name="Perforation" style="height:2px;overflow:hidden"><svg width="1200" height="2" viewBox="0 0 600 1" style="display:block" shape-rendering="crispEdges"><path fill="${C.ink}" d="${Array.from({ length: 120 }, (_, i) => `M${i * 5} 0h2v1h-2z`).join('')}"/></svg></div>`
/** The site link. Goes last on every screen, so nothing covers it. */
export const mark = `<a class="mark" data-name="Watermark" href="${GAME.mark.href}" target="_blank" rel="noopener">${GAME.mark.text}</a>`
export const logo = (u = 7) =>
  `<svg data-name="Logo" aria-label="${GAME.name}" width="${LOGO.w * u}" height="${LOGO.h * u + 8}" viewBox="0 0 ${LOGO.w} ${LOGO.h + 8 / u}" style="display:block" shape-rendering="crispEdges">${[
    [1, C.ink],
    [0.75, C.red],
    [0, C.paper],
  ]
    .map(([y, c]) => `<path transform="translate(0 ${y})" d="${LOGO.d}" fill="${c}"/>`)
    .join('')}</svg>`

// ---------- controls
export const btn = (t, kind = 'mustard', ic) =>
  `<button class="btn p-${kind}" data-name="Button ${t}">${ic ? icon(ic) : ''}<span>${t}</span></button>`
const key = (k, a) => `<span class="key"><span class="cap">${k}</span><span class="t-body">${a}</span></span>`
export const keys = (l, at = 'left:50%;transform:translateX(-50%);bottom:20px') =>
  put('Keys', 'ink', [0, 4], at, l.map(([k, a]) => key(k, a)).join(''), 'row g16')

// ---------- pictures
/** A sprite at its own size, centred in a box. Never scale sprites: one sprite pixel is always 2 px. */
export const spr = (f, w, h, st = '') =>
  `<span data-name="${f}" style="display:flex;flex:none;align-items:center;justify-content:center;width:${w}px;height:${h}px;${st}"><img class="px" data-name="${f}" src="img/${f}.png"></span>`
/** A real frame from the engine behind the interface. Falls back to a flat colour until there is one. */
export const ground = (name, colour = '#6d8f88') =>
  name
    ? `<img class="bg" data-name="Engine frame" src="img/bg_${name}.jpg">`
    : `<div class="bg" data-name="Engine frame" style="background:${colour}"></div>`

// ---------- HUD: four corner pieces and one strip, nothing else
export const place = (name, line, native = '') =>
  put(
    'Place sign',
    'ink',
    native ? '6px 8px 1px' : [1, 8],
    'left:24px;top:20px',
    `<div class="row g8" style="align-items:flex-end">${native ? bangla(native, 18) : ''}<span class="t-title must" style="line-height:${native ? 20 : 24}px">${name}</span></div>${body(line, 'mut')}`,
    'col g4',
  )
export const score = (n, x) =>
  put(
    'Score',
    'ink',
    [1, 6],
    'right:24px;top:20px',
    `<span class="t-head"><span style="opacity:.28">${'0'.repeat(Math.max(0, 6 - String(n).length))}</span>${n}</span><span class="row g4 must">${icon('zap')}${title('×' + x)}</span>`,
    'row g12',
  )
export const meters = (l, n = 10) =>
  `<div class="col" style="gap:2px" data-name="Meters">${l.map((v, i) => `<span class="row g8" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], n)}</span>`).join('')}</div>`
export const stairs = (v) =>
  `<span class="row" data-name="Throttle" style="align-items:flex-end;gap:2px;height:26px">${Array.from({ length: 10 }, (_, i) => `<i style="width:6px;height:${8 + i * 2}px;background:${i < Math.round(v / 10) ? (i < 5 ? C.mint : i < 8 ? C.mustard : C.red) : 'rgba(163,189,181,.22)'}"></i>`).join('')}</span>`
export const helm = (o) =>
  put(
    'Helm',
    'ink',
    [2, 8],
    'left:24px;bottom:20px',
    `${meters(o.meters)}<div class="col g8"><span class="row g8" style="align-items:flex-end"><span class="t-head">${o.v}</span><span class="t-body mut" style="line-height:24px">${GAME.unit}</span></span>${stairs(o.v)}${body(o.note, o.low ? 'red' : 'mut')}</div>`,
    'row g20',
  )
/** 148 px square, 124 px map inside. map: an <img> or any 124 px content. */
export const mini = (map = '') =>
  put(
    'Chart window',
    'ink',
    '4px',
    'right:24px;bottom:40px;width:148px;height:148px',
    `<div style="position:relative;width:124px;height:124px;overflow:hidden;background:${C.teal}">${map}<svg class="abs" data-name="You" style="left:52px;top:50px" width="20" height="24" viewBox="0 0 10 12" shape-rendering="crispEdges"><path d="M4 0h2v2h1v2h1v2h1v2h1v3H7v-1H3v1H0V8h1V6h1V4h1V2h1z" fill="${C.ink}"/><path d="M4 2h2v2h1v2h1v2h1v1H1V8h1V6h1V4h1z" fill="${C.red}"/></svg></div>`,
    '',
  )
export const job = (n, t, l, at = 'left:50%;top:20px;transform:translateX(-50%)') =>
  put(
    'Job strip',
    'paper',
    [0, 8],
    at,
    `<span class="t-head teal">${n}</span><span class="col">${title(t)}${body(l, 'mutp')}</span>`,
    'row g12',
  )
/** A small outlined label in the world: a stalled enemy, a close pass. Never a filled slab. */
export const tag = (html, at, name = 'Tag') => put(name, 'ink', '0 6px', at + ';height:38px', html)
export const hud = (o) =>
  place(...o.place) + score(o.score, o.x) + helm(o) + mini(o.map) + (o.keys ? keys(o.keys) : '') + mark

// ---------- cards
/** People aboard, or any set of slots. [sprite, state]: 1 filled, 0 empty. */
export const faces = (list) =>
  `<span class="row g6">${list.map(([f, on]) => `<span class="p-${on ? 'mint' : 'slot'}" style="width:52px;height:52px;padding:0;display:flex;justify-content:center;align-items:flex-end;${on ? '' : 'opacity:.5'}">${on && f ? `<img class="px" data-name="${f}" src="img/${f}.png" style="margin-bottom:-4px">` : ''}</span>`).join('')}</span>`
export const stats = (o) =>
  o.map(([v, l]) => `<span class="col g4"><span class="t-head">${v}</span>${body(l, 'mutp')}</span>`).join('')
/** Arcade number with a red and an ink edge. Once per game: the final score. */
export const bigScore = (t, w = 270) =>
  `<span style="position:relative;height:66px;width:${w}px;display:block">${[
    [8, C.ink],
    [4, C.red],
    [0, C.mustard],
  ]
    .map(([y, c]) => `<span class="abs t-hero" style="left:0;top:${y}px;color:${c}">${t}</span>`)
    .join('')}</span>`
/** Bar for paper cards: the empty blocks are dark instead of pale. */
export const barOnPaper = (v, c = C.teal, n = 10, w = 8, h = 10) =>
  bar(v, c, n, w, h).replace(/rgba\(163,189,181,.22\)/g, 'rgba(14,42,46,.14)')

// ---------- phone, 844 x 390
export const stick = `<div class="abs p-slot" data-name="Steer" style="left:24px;bottom:24px;width:112px;height:112px;opacity:.86"></div><div class="abs p-paper" data-name="Thumb" style="left:66px;bottom:62px;width:44px;height:44px"></div>`
export const pad = (ic, t, at, k = 'ink') =>
  `<div class="abs p-${k} col" data-name="Touch ${t}" style="padding:${pd(k, [2, 0])};width:72px;height:72px;align-items:center;justify-content:center;${at}">${icon(ic)}${body(t)}</div>`
export const phoneHud = (o) =>
  put(
    'Place sign',
    'ink',
    [0, 4],
    'left:16px;top:10px',
    `${o.native ? bangla(o.native, 14) : title(o.name)}${body(o.line, 'mut')}`,
    'row g12',
  ) +
  put('Score', 'ink', [0, 4], 'right:16px;top:10px', title(o.score) + title('×' + o.x, 'must'), 'row g12') +
  put(
    'Needs',
    'ink',
    [0, 4],
    'left:50%;transform:translateX(-50%);bottom:10px',
    `<span class="t-title" style="min-width:34px">${o.v}</span>${o.meters.map((v, i) => `<span class="row g4" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], 4)}</span>`).join('')}`,
    'row g12',
  ) +
  mark

// ---------- made for this game
/** Bottom left while you play: your energy and diesel, then what you are doing now. o.v and o.unit: the big number. o.gauge: [icon, 0 to 1, colour], what you carry or how hard you swing. */
export const state = (o) =>
  put(
    'State',
    'ink',
    [2, 8],
    'left:24px;bottom:20px',
    `${meters(o.meters)}<div class="col g6"><span class="row g8" style="align-items:flex-end"><span class="t-head">${o.v}</span><span class="t-body mut" style="line-height:24px">${o.unit}</span></span>${o.gauge ? `<span class="row g8" style="color:${o.gauge[2]}">${icon(o.gauge[0])}${o.gauge[3] === 'swing' ? swing(o.gauge[1]) : bar(o.gauge[1], o.gauge[2], 12)}</span>` : stairs(o.speed ?? 0)}${body(o.note, o.low ? 'red' : 'mut')}</div>`,
    'row g20',
  )
/** Top middle: the job. right: what decides it, a number over a bar. */
export const task = (n, t, l, right) =>
  put(
    'Job strip',
    'paper',
    [0, 8],
    'left:50%;top:20px;transform:translateX(-50%)',
    `<span class="t-head teal">${n}</span><span class="col">${title(t)}${body(l, 'mutp')}</span>${right ? `<span data-name="Divider" style="width:2px;height:40px;background:${C.shade}"></span><span class="col" style="align-items:flex-end;gap:5px">${title(right[0])}${barOnPaper(right[1], right[2] || C.teal, 14, 6, 10)}</span>` : ''}`,
    'row g12',
  )
/** Something off the edge of the screen. */
export const edgeTag = (side, sprite, t, l, at, hot = 1) =>
  put(
    'Off screen ' + t,
    hot ? 'red' : 'ink',
    [0, 6],
    `${side}:0;${at}`,
    `${side === 'left' ? icon('left') : ''}${spr(sprite, 88, 64)}<span class="col">${title(t)}${body(l, hot ? '' : 'mut')}</span>${side === 'right' ? icon('right') : ''}`,
    'row g8',
  )
/** Dots on the chart window. l: [[x, y, colour]] in px. */
export const dots = (l) =>
  l
    .map(
      ([x, y, c]) =>
        `<span class="abs" data-name="Dot" style="left:${x}px;top:${y}px;width:10px;height:10px;background:${C.ink};padding:2px"><i style="display:block;width:6px;height:6px;background:${c}"></i></span>`,
    )
    .join('')
export const miniOf = (k, l = []) =>
  mini(`<img class="px" data-name="Chart" src="img/mini_${k}.png" width="124" height="124">${dots(l)}`)
export const row = (a, b, c = '') => `<span class="row sp">${body(a, 'mutp')}${title(b, c)}</span>`
export const taka = (n, c = '') =>
  `<span class="row g4 ${c}">${icon('coins')}${title(Number(n).toLocaleString('en-US'))}</span>`

/** The tide, 12 hours from now, one column a quarter hour. h: heights in metres. need: a depth line, as a height of tide, for a bar or a berth. */
/** @param {number[]} h @param {number} [now] @param {number|null} [need] */
export const tideLine = (h, now = 0, need = null, w = 4, H = 26) => {
  const top = 5
  return `<span class="row" data-name="Tide" style="align-items:flex-end;gap:0;height:${H}px;position:relative">${h.map((v, i) => `<i style="display:block;width:${w}px;height:${Math.max(2, Math.round(((v / top) * H) / 2) * 2)}px;background:${i === now ? C.mustard : i < now ? 'rgba(163,189,181,.3)' : need !== null && v < need ? 'rgba(88,176,208,.45)' : C.sky}"></i>`).join('')}${need !== null ? `<span class="abs" data-name="Need" style="left:0;right:0;bottom:${Math.round(((need / top) * H) / 2) * 2}px;height:2px;border-top:2px dashed ${C.paper}"></span>` : ''}</span>`
}
/** Top left while you play: where you are, the time, and the tide that every ship works to. t: [heights, now, need, words]. */
export const placeTide = (name, line, native, t) =>
  put(
    'Place sign',
    'ink',
    '6px 8px 6px',
    'left:24px;top:20px',
    `${native ? `<span class="must" style="opacity:.85">${bangla(native, 14)}</span>` : ''}<span class="t-title must">${name}</span>${body(line, 'mut')}<div class="row g8" style="padding-top:2px"><span style="color:${C.sky}">${icon('tide')}</span>${tideLine(t[0], t[1], t[2])}${body(t[3], 'mut')}</div>`,
    'col g4',
  )
/** Your gate pass: three punches and the port takes it. n: punches so far. */
export const punches = (n, onPaper = 0) =>
  `<span class="row g4" data-name="Gate pass">${[0, 1, 2].map((i) => `<span style="color:${i < n ? C.red : onPaper ? 'rgba(14,42,46,.2)' : 'rgba(163,189,181,.3)'}">${icon(i < n ? 'close' : 'pass')}</span>`).join('')}</span>`
/** How far the load swings under the crane, -1 to 1. The middle blocks are safe to land in. */
export const swing = (v, n = 15) => {
  const k = Math.round(((v + 1) / 2) * (n - 1)),
    m = (n - 1) / 2
  return `<span class="row" data-name="Swing" style="gap:2px;align-items:center">${Array.from(
    { length: n },
    (_, i) => {
      const d = Math.abs(i - m),
        c = d <= 1 ? C.mint : d <= 4 ? C.mustard : C.red
      return `<i style="display:block;width:6px;height:${i === k ? 18 : i === m ? 14 : 10}px;background:${i === k ? c : 'rgba(163,189,181,.22)'}"></i>`
    },
  ).join('')}</span>`
}
/** A box in a bay or on a deck. k: 'box', 'next' (called next), 'cold' (reefer), 'in' (on the trailer), 'hold' (customs) or '' for empty. */
const CELL = {
  box: [C.shade, C.ink],
  next: [C.mustard, C.ink],
  cold: [C.sky, C.ink],
  in: [C.mint, C.ink],
  hold: [C.red, C.paper],
  dug: ['rgba(226,80,47,.25)', C.ink],
}
export const cell = (k, t = '', w = 44, h = 26) =>
  k
    ? `<span class="row" data-name="Box ${t}" style="justify-content:center;width:${w}px;height:${h}px;background:${CELL[k][0]};color:${CELL[k][1]};box-shadow:inset 0 -2px 0 rgba(14,42,46,.25)"><span class="t-body">${t}</span></span>`
    : `<span data-name="Empty" style="display:block;width:${w}px;height:${h}px;border:2px dotted rgba(14,42,46,.25)"></span>`
