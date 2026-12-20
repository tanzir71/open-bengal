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
export const title = (t, c = '') => `<span class="t-title ${c}" style="white-space:nowrap">${t}</span>`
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

// ---------- the woven band. It means time and nothing else: the loom, the ride, the land book
const sv = (w, h, u, d, st = '') =>
  `<svg data-name="Weave" width="${w * u}" height="${h * u}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="display:block;${st}">${d.map(([c, p]) => `<path fill="${c}" d="${p}"/>`).join('')}</svg>`
const dots = (w, h, f) => {
  let d = ''
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w;) {
      if (!f(x, y)) {
        x++
        continue
      }
      let k = x
      while (k < w && f(k, y)) k++
      d += `M${x} ${y}h${k - x}v1h-${k - x}z`
      x = k
    }
  return d
}
const md = (a, n) => ((a % n) + n) % n,
  dia = (x, y, r) => Math.abs(x) + Math.abs(y) <= r
const KALKA = [
  '........###.',
  '......##...#',
  '.....#..##.#',
  '....#..#..#.',
  '...#..#.....',
  '..#..#.##...',
  '.#..#.####..',
  '#...#.####.#',
  '#...#..##..#',
  '#....#....#.',
  '.#....####..',
  '..#......#..',
  '...######...',
]
/** Six real jamdani patterns, as tests on a grid. Used on the cloth and when a motif is found. */
export const WEAVE = {
  panna: (x, y) => {
    const a = md(x, 8) - 4,
      b = md(y, 8) - 4
    return (dia(a, b, 2) && !(a === 0 && b === 0)) || dia(md(x + 4, 8) - 4, md(y + 4, 8) - 4, 0)
  },
  jalar: (x, y) =>
    md(x + y, 14) === 0 ||
    md(x - y, 14) === 0 ||
    (dia(md(x, 14) - 7, md(y, 14), 2) && !dia(md(x, 14) - 7, md(y, 14), 0)) ||
    dia(md(x, 14) - 7, md(y, 14) - 14, 2),
  tersa: (x, y) => {
    const i = Math.floor(y / 6),
      a = md(x - i * 6, 18) - 5,
      b = md(y, 6) - 3
    return dia(a, b, 2) && (Math.abs(a) !== 1 || b === 0 || Math.abs(b) === 1) && !(a === 0 && b === 0)
  },
  kalka: (x, y) => {
    const i = Math.floor(y / 16),
      a = md(x + (i % 2) * 8, 16) - 2,
      b = md(y, 16) - 1
    return KALKA[b]?.[a] === '#'
  },
  butidar: (x, y) => {
    const i = Math.floor(y / 8),
      a = md(x + (i % 2) * 8, 16) - 8,
      b = md(y, 8) - 4
    return (
      (a === 0 && Math.abs(b) < 3 && b !== 0) ||
      (b === 0 && Math.abs(a) < 3 && a !== 0) ||
      (Math.abs(a) === 2 && Math.abs(b) === 2)
    )
  },
  mayur: (x, y) => {
    const t = Math.abs(md(x, 16) - 8),
      b = md(y + t, 12)
    return b < 2 || (b === 6 && md(x, 4) === 0) || dia(md(x, 16) - 8, md(y + 6, 12) - 3, 1)
  },
}
export const weave = (name, w, h, u = 2, fg = C.mustard, st = '') =>
  sv(w, h, u, [[fg, dots(w, h, WEAVE[name])]], st)
/** The band itself. n stops; open: which; at: where you are; to: where the shuttle points. Vertical when tall. */
export const band = (
  len,
  { tall = false, open = [0, 1, 2, 3, 4, 5], at = -1, to = -1, n = 6, pad = 0 } = {},
) => {
  const W = Math.round(len / 2),
    H = 13,
    step = n > 1 ? (W - pad * 2) / n : 0,
    cx = (i) => Math.round(pad + step * (i + 0.5)),
    P = { e: '', g: '', t: '', r: '', o: '' },
    cell = (k, x, y, w = 1) => {
      P[k] += tall ? `M${y} ${x}h1v${w}h-1z` : `M${x} ${y}h${w}v1h-${w}z`
    }
  for (let x = 0; x < W; x++) {
    for (const y of [0, 12]) cell('e', x, y)
    if (md(x, 4) === 0) for (const y of [2, 10]) cell('g', x, y)
    if (md(x, 4) === 2) for (const y of [1, 3, 9, 11]) cell('g', x, y)
  }
  for (let x = 0; x < W; x++) if (md(x, 6) < 4) cell('t', x, 6)
  for (let i = 0; i < n; i++)
    for (let y = -5; y <= 5; y++)
      for (let x = -5; x <= 5; x++) {
        if (!dia(x, y, 5)) continue
        const on = open.includes(i),
          rim = Math.abs(x) + Math.abs(y) === 5,
          k = rim ? 'o' : i === at ? 'r' : on && Math.abs(x) + Math.abs(y) !== 3 ? 't' : 'x'
        if (k === 'x') {
          P.x = (P.x || '') + (tall ? `M${y + 6} ${cx(i) + x}h1v1h-1z` : `M${cx(i) + x} ${y + 6}h1v1h-1z`)
        } else cell(k === 'o' && !on ? 'g' : k, cx(i) + x, y + 6)
      }
  const l = [
    [C.raise, tall ? `M0 0h13v${W}h-13z` : `M0 0h${W}v13h-${W}z`],
    [C.shade, P.e],
    ['#59659A', P.g],
    [C.mustard, P.t],
    [C.ink, P.x || ''],
    [C.red, P.r],
    [C.paper, P.o],
  ]
  if (to >= 0) {
    const x = cx(to)
    l.push([C.paper, tall ? `M5 ${x - 1}h3v3h-3z` : `M${x - 1} 5h3v3h-3z`])
  }
  return tall ? sv(13, W, 2, l) : sv(W, 13, 2, l)
}

// ---------- HUD: four corner pieces and one strip, nothing else
/** The year leads: it is the place. */
export const place = (year, name, line) =>
  put(
    'Place sign',
    'ink',
    [1, 8],
    'left:24px;top:20px',
    `<span class="t-head must">${year}</span><span class="col">${title(name)}${body(line, 'mut')}</span>`,
    'row g12',
  )
export const score = (n, x, purse) =>
  put(
    'Score',
    'ink',
    [1, 6],
    'right:24px;top:20px',
    `<span class="t-head"><span style="opacity:.28">${'0'.repeat(Math.max(0, 6 - String(n).length))}</span>${n}</span><span class="row g4 must">${icon('zap')}${title('×' + x)}</span>`,
    'row g12',
  ) +
  (purse
    ? put(
        'Purse',
        'ink',
        [0, 4],
        'right:24px;top:72px;height:38px',
        `${icon('coins')}${title(purse[0])}${body(purse[1], 'mut')}`,
      )
    : '')
export const meters = (l, n = 10) =>
  `<div class="col" style="gap:2px" data-name="Meters">${l.map((v, i) => `<span class="row g8" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], n)}</span>`).join('')}</div>`
/** Five knots: how much you have stirred time. Red from three, when the menders come. */
export const knots = (v, w = 12) =>
  `<span class="row" data-name="Stir" style="gap:4px;color:${v >= 3 ? C.red : C.muted}">${icon('mender')}${Array.from({ length: 5 }, (_, i) => `<svg width="${w}" height="${w}" viewBox="0 0 6 6" shape-rendering="crispEdges"><path fill="${i < Math.round(v) ? (v >= 3 ? C.red : C.mustard) : 'rgba(174,183,214,.28)'}" d="M2 0h2v1h1v1h1v2h-1v1h-1v1h-2v-1h-1v-1h-1v-2h1v-1h1z"/></svg>`).join('')}</span>`
export const helm = (o) =>
  put(
    'Helm',
    'ink',
    [2, 8],
    'left:24px;bottom:20px',
    `${meters(o.meters)}<div class="col g6"><span class="row g8" style="align-items:flex-end"><span class="t-head">${o.v}</span><span class="t-body mut" style="line-height:24px">${GAME.unit}</span></span>${knots(o.stir)}${body(o.note, o.low ? 'red' : 'mut')}</div>`,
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
export const job = (ic, t, l, at = 'left:50%;top:20px;transform:translateX(-50%)') =>
  put(
    'Job strip',
    'paper',
    [0, 8],
    at,
    `<span class="teal">${icon(ic)}</span><span class="col">${title(t)}${body(l, 'mutp')}</span>`,
    'row g12',
  )
/** A small outlined label in the world: a stalled enemy, a close pass. Never a filled slab. */
export const tag = (html, at, name = 'Tag') => put(name, 'ink', '0 6px', at + ';height:38px', html)
export const hud = (o) =>
  place(...o.place) +
  score(o.score, o.x, o.purse) +
  helm(o) +
  mini(o.map) +
  (o.keys ? keys(o.keys) : '') +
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
  bar(v, c, n, w, h).replace(/rgba\(174,183,214,.22\)/g, 'rgba(27,35,66,.14)')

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
    `${title(o.year, 'must')}${body(o.line, 'mut')}`,
    'row g12',
  ) +
  put('Score', 'ink', [0, 4], 'right:16px;top:10px', icon('coins') + title(o.purse), 'row g8') +
  put(
    'Needs',
    'ink',
    [0, 4],
    'left:50%;transform:translateX(-50%);bottom:10px',
    `<span class="t-title" style="min-width:34px">${o.v}</span>${o.meters.map((v, i) => `<span class="row g4" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], 4)}</span>`).join('')}${knots(o.stir)}`,
    'row g12',
  ) +
  mark
