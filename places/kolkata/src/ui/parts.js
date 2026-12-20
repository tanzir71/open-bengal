// The parts every screen is built from, as plain HTML strings. Port the markup and classes, not the string building.
import { C, icon, bar, bangla } from './pixel.js'
import { GAME, money } from './game.js'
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
/** The cash tin: today's money, the streak, and how the month is going. month: { n, have, goal, left } */
export const till = ({ today, streak, month }) =>
  put(
    'Cash tin',
    'ink',
    [2, 8],
    'right:24px;top:20px;width:268px',
    `<span class="row sp">${money(today, 'head')}<span class="row g4 must">${icon('flame')}${title('×' + streak)}</span></span><span class="row sp g8">${goalBar(month.have / month.goal, 24)}</span><span class="row sp">${body(`${month.have.toLocaleString('en-IN')} of ${month.goal.toLocaleString('en-IN')}`)}${body(`${month.left} day${month.left > 1 ? 's' : ''} left`, month.low ? 'red' : 'mut')}</span>`,
    'col g4',
  )
export const goalBar = (v, n = 22, w = 8) =>
  `<span class="bar" data-name="Month goal" style="gap:2px">${Array.from({ length: n }, (_, i) => `<i style="width:${w}px;height:8px;background:${i < Math.round(v * n) ? C.mustard : 'rgba(175,184,182,.22)'}"></i>`).join('')}</span>`
const FLAMES = ['Low', 'Mid', 'High']
export const stove = ({ meters, flame = 1, note = '', low = false }) =>
  put(
    'Stove',
    'ink',
    [3, 8],
    'left:24px;bottom:20px',
    `<div class="col" style="gap:2px" data-name="Meters">${meters.map((v, i) => `<span class="row g8" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], 10)}</span>`).join('')}</div><div class="col g4"><span class="row g4" data-name="Flame">${[0, 1, 2].map((i) => `<span style="color:${i <= flame ? (flame === 2 ? C.red : C.mustard) : 'rgba(175,184,182,.28)'}">${icon('flame')}</span>`).join('')}</span>${body(note || FLAMES[flame] + ' flame', low ? 'red' : 'mut')}</div>`,
    'row g20',
  )
/** What is left, as plates or pieces. list: [sprite, count]. Four or fewer is red. */
export const pantry = (list) =>
  put(
    'Stock',
    'ink',
    [2, 4],
    'right:24px;bottom:40px',
    `${[0, 3]
      .map(
        (k) =>
          `<span class="row">${list
            .slice(k, k + 3)
            .map(
              ([s, n]) =>
                `<span class="row" style="width:82px;gap:2px">${spr('item_c_' + s, 48, 36)}<span class="t-title ${n <= 4 ? 'red' : ''}">${n}</span></span>`,
            )
            .join('')}</span>`,
      )
      .join('')}`,
    'col',
  )
/** Food on the tawa. w: places it takes (a roll 1, pav bhaji 2, chowmein 3). t: 0 to 1 toward ready, then above 1 in the good moment. act: the word shown when it is time. n: plates left in a pot. */
export const spot = ({ s, t = 0, act, n, state, w = 1 } = {}, small = false) => {
  const u = small ? 58 : 76,
    width = u * w + (small ? 2 : 4) * (w - 1),
    h = small ? 72 : 84
  if (!s)
    return `<span class="p-slot" data-name="Empty place" style="width:${width}px;height:${h}px;padding:0;opacity:.75"></span>`
  const now = t >= 1,
    k = state === 'late' ? 'red' : now ? 'mint' : 'slot'
  return `<span class="p-${k} col" data-name="Place ${s}" style="position:relative;width:${width}px;height:${h}px;padding:0;align-items:center;justify-content:space-between">${small ? spr('item_c_' + s, 48, 36) : spr('item_m_' + s, 64, 46)}${now ? `<span class="t-body" style="height:20px">${act}</span>` : n ? `<span class="t-title" style="height:20px;line-height:20px">×${n}</span>` : `<span class="row" data-name="Timer" style="gap:2px;height:20px;align-items:center">${Array.from({ length: small ? 6 : 8 }, (_, i, z = small ? 4 : 6) => `<i style="width:5px;height:${i >= z ? 10 : 6}px;background:${i < Math.round(t * z) ? C.mustard : i >= z ? C.mint : 'rgba(175,184,182,.3)'}"></i>`).join('')}</span>`}</span>`
}
export const PLACES = { wok_noodles: 3, bhaji_pan: 2 }
/** Fill the tawa: what is on it, then the empty places, always `places` wide in all. */
export const tops = (list, places = 6, small = false) => {
  const on = list.filter(Boolean).map((q) => ({ w: PLACES[q.s] || 1, ...q })),
    left = places - on.reduce((n, q) => n + q.w, 0)
  if (left < 0) throw new Error('too much on the tawa')
  return (
    on.map((q) => `<span ${q.id ? `data-id="${q.id}"` : ''}>${spot(q, small)}</span>`).join('') +
    Array.from({ length: left }, () => spot({}, small)).join('')
  )
}
const divide = `<i style="width:2px;height:76px;background:${C.raise};display:block"></i>`
/** The one strip in the middle: what you can start, the tawa, and up to three finished plates waiting for someone. */
export const tawa = (
  list,
  { shelf = /** @type {string[]} */ ([]), out = /** @type {number[]} */ ([]), places = 6 } = {},
) =>
  put(
    'Tawa',
    'ink',
    [2, 4],
    'left:50%;transform:translateX(-50%);bottom:20px',
    `<span class="row" data-name="Start">${[
      ['roll', '1'],
      ['chowmein', '2'],
      ['pav_bhaji', '3'],
    ]
      .map(
        ([s, k], i) =>
          `<span class="col" data-name="Start ${s}" data-dish="${['roll', 'chow', 'bhaji'][i]}" style="width:52px;height:84px;align-items:center;justify-content:space-between;${out.includes(i) ? 'opacity:.35' : ''}">${spr('item_c_' + s, 50, 46)}<span class="cap">${k}</span></span>`,
      )
      .join(
        '',
      )}</span>${divide}<span class="row g4" data-name="Places">${tops(list, places)}</span>${divide}<span class="col" data-name="Ready plates" style="width:48px;height:84px;justify-content:center;gap:0">${
      shelf.length
        ? shelf
            .slice(0, 3)
            .map((s) => spr('item_c_' + s, 48, 28))
            .join('')
        : ''
    }</span>`,
    'row g8',
  )
/** 148 px square, 124 px of the city chart inside, centred on a place in game metres. Used while the cart moves. */
export const mini = (x = 0, z = 0) =>
  put(
    'Chart window',
    'ink',
    '4px',
    'right:24px;bottom:40px;width:148px;height:148px',
    `<div style="position:relative;width:124px;height:124px;overflow:hidden;background:${C.shade}"><img class="px abs" data-name="City chart" src="img/chart_2m.png" width="890" height="1870" style="left:${62 - Math.round(x + 400)}px;top:${62 - Math.round(z + 790)}px;max-width:none">${you(52, 50)}</div>`,
    '',
  )
export const you = (l, t) =>
  `<svg class="abs" data-name="You" style="left:${l}px;top:${t}px" width="20" height="24" viewBox="0 0 10 12" shape-rendering="crispEdges"><path d="M4 0h2v2h1v2h1v2h1v2h1v3H7v-1H3v1H0V8h1V6h1V4h1V2h1z" fill="${C.ink}"/><path d="M4 2h2v2h1v2h1v2h1v1H1V8h1V6h1V4h1z" fill="${C.red}"/></svg>`
export const job = (n, t, l, at = 'left:50%;top:20px;transform:translateX(-50%)') =>
  put(
    'Job strip',
    'paper',
    [0, 8],
    at,
    `<span class="t-head teal">${n}</span><span class="col">${title(t)}${body(l, 'mutp')}</span>`,
    'row g12',
  )
/** A small outlined label in the street: what someone wants, a tip, a closing taxi. Never a filled slab. */
export const tag = (html, at, name = 'Tag') => put(name, 'ink', '0 6px', at + ';height:38px', html)
/** What a customer wants, over their head, with how long they will wait. */
export const want = (s, v, at, n = 1, extra = '') =>
  put(
    'Order',
    'ink',
    '0 4px',
    at + ';height:40px',
    `${spr('item_c_' + s, 46, 34)}${n > 1 ? title('×' + n) : ''}${extra}<span class="col" data-name="Patience" style="gap:2px">${[0, 1, 2, 3].map((i) => `<i style="width:6px;height:5px;display:block;background:${3 - i < Math.round(v * 4) ? (v < 0.3 ? C.red : C.mint) : 'rgba(175,184,182,.25)'}"></i>`).join('')}</span>`,
    'row g4',
  )
export const hud = (o) =>
  place(...o.place) +
  till(o.till) +
  stove(o) +
  (o.stock ? pantry(o.stock) : mini(...(o.at || []))) +
  (o.tawa ? tawa(...o.tawa) : o.keys ? keys(o.keys) : '') +
  mark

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
  bar(v, c, n, w, h).replace(/rgba\(175,184,182,.22\)/g, 'rgba(27,34,38,.14)')

// ---------- phone, 844 x 390
export const stick = `<div class="abs p-slot" data-name="Push" style="left:24px;bottom:24px;width:112px;height:112px;opacity:.86"></div><div class="abs p-paper" data-name="Thumb" style="left:66px;bottom:62px;width:44px;height:44px"></div>`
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
  put(
    'Cash tin',
    'ink',
    [0, 4],
    'right:16px;top:10px',
    `${money(o.today)}<span class="row g4 must">${icon('flame')}${title('×' + o.streak)}</span>${goalBar(o.month, 8, 6)}`,
    'row g12',
  ) +
  mark
