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
export const mark = `<a class="mark" data-name="Watermark" href="${GAME.mark.href}" rel="noopener">${GAME.mark.text}</a>`
export const logo = (u = 7) =>
  `<svg data-name="Logo" aria-label="${GAME.name}" width="${LOGO.w * u}" height="${LOGO.h * u + 8}" viewBox="0 0 ${LOGO.w} ${LOGO.h + 8 / u}" style="display:block" shape-rendering="crispEdges">${[
    [1, C.ink],
    [0.75, C.red],
    [0, C.paper],
  ]
    .map(([y, c]) => `<path transform="translate(0 ${y})" d="${LOGO.d}" fill="${c}"/>`)
    .join('')}</svg>`

// ---------- controls
export const btn = (t, kind = 'mustard', ic, act) =>
  `<button class="btn p-${kind}" data-name="Button ${t}"${act ? ` data-act="${act}"` : ''}>${ic ? icon(ic) : ''}<span>${t}</span></button>`
const key = (k, a) => `<span class="key"><span class="cap">${k}</span><span class="t-body">${a}</span></span>`
export const keys = (l, at = 'left:50%;transform:translateX(-50%);bottom:20px') =>
  put('Keys', 'ink', [0, 4], at, l.map(([k, a]) => key(k, a)).join(''), 'row g16')

// ---------- pictures
/** A sprite at its own size, centred in a box. Never scale sprites: one sprite pixel is always 2 px. */
export const spr = (f, w, h, st = '') =>
  `<span data-name="${f}" style="display:flex;flex:none;align-items:center;justify-content:center;width:${w}px;height:${h}px;${st}"><img class="px" data-name="${f}" src="./img/${f}.png"></span>`
/** A real frame from the engine behind the interface. */
export const ground = (name, colour = '#6d8f88') =>
  name
    ? `<img class="bg" data-name="Engine frame" src="./img/bg_${name}.jpg">`
    : `<div class="bg" data-name="Engine frame" style="background:${colour}"></div>`
/** The sprite for a pot: kind and size, or tied. */
export const potS = (p, sz = 'c') =>
  `item_${sz}_${p.tied ? p.size + '_tied' : p.size === 'cup' ? 'cup_' + (p.kind === 'tok' ? 'shada' : p.kind) : p.size === 'hari' ? 'hari_' + (p.kind === 'tok' ? 'shada' : p.kind) : 'sora_' + p.kind}`
export const STATE = {
  firm: [C.mint, 'Firm'],
  set: [C.paper, 'Set'],
  soft: [C.mustard, 'Soft'],
  runny: [C.red, 'Runny'],
  sour: [C.sky, 'Sour'],
  turning: [C.mustard, 'Turning'],
  cracked: [C.red, 'Cracked'],
}
export const KINDS = { shada: 'Shada', lal: 'Lal', tok: 'Tok' },
  SIZES = { cup: 'Cup', sora: 'Sora', hari: 'Hari' }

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
export const goalBar = (v, n = 22, w = 8) =>
  `<span class="bar" data-name="Month" style="gap:2px">${Array.from({ length: n }, (_, i) => `<i style="width:${w}px;height:8px;background:${i < Math.round(Math.min(1, v) * n) ? C.mustard : 'rgba(175,184,182,.22)'}"></i>`).join('')}</span>`
/** The tin: today's taka, the streak, and the month against the rent and the gowala's account. month: { have, due, left } */
export const tin = ({ today, streak, month }) =>
  put(
    'Tin',
    'ink',
    [2, 8],
    'right:24px;top:20px;width:268px',
    `<span class="row sp">${money(today, 'head')}<span class="row g4 must">${icon('zap')}${title('×' + streak)}</span></span><span class="row sp g8">${goalBar(month.have / month.due, 24)}</span><span class="row sp">${body(`${month.have.toLocaleString('en-IN')} of ${month.due.toLocaleString('en-IN')}`)}${body(`${month.left} day${month.left > 1 ? 's' : ''} left`, month.low ? 'red' : 'mut')}</span>`,
    'col g4',
  )
/** Shoulders and beej, bottom left. line: days the beej has run unbroken. */
export const needs = ({ shoulders, beej, line, note = '', low = false }) =>
  put(
    'Needs',
    'ink',
    [3, 8],
    'left:24px;bottom:20px',
    `<div class="col" style="gap:2px" data-name="Meters">${[shoulders, beej].map((v, i) => `<span class="row g8" style="color:${v <= 0.2 ? C.red : GAME.meters[i][1]}">${icon(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], 10)}</span>`).join('')}</div><div class="col g4"><span class="row g4" data-name="Beej line">${title(line, 'must')}${body(line === 1 ? 'day' : 'days', 'mut')}</span>${body(note || 'Beej line', low ? 'red' : 'mut')}</div>`,
    'row g16',
  )
/** The bhar while you walk: the two trays, how far they swing, and the line where a pot jumps. sway and limit in the same unit. */
export const bharGauge = ({ front, back, sway, limit = 1, steady = false }) => {
  const n = 15,
    at = Math.round((sway / limit) * 7),
    cells = Array.from({ length: n }, (_, i) => {
      const d = i - 7,
        on = at >= 0 ? d >= 0 && d <= at : d <= 0 && d >= at,
        edge = Math.abs(d) === 7
      return `<i style="width:8px;height:${edge ? 18 : 12}px;background:${edge ? C.red : on ? (Math.abs(at) >= 5 ? C.red : Math.abs(at) >= 3 ? C.mustard : C.mint) : 'rgba(175,184,182,.22)'}"></i>`
    }).join('')
  const tray = (l, nm) =>
    `<span class="col g2" data-name="${nm}" style="align-items:center;width:84px">${spr('item_c_sora_tied', 48, 34)}<span class="row g4">${title(l.n)}${body(nm, 'mut')}</span></span>`
  return put(
    'Bhar',
    'ink',
    [3, 8],
    'left:50%;transform:translateX(-50%);bottom:20px',
    `${tray(front, 'Front')}<span class="col g4" style="align-items:center"><span class="bar" data-name="Swing" style="gap:2px;align-items:center">${cells}</span>${body(steady ? 'Holding it steady' : front.n === back.n ? 'Even' : front.n > back.n ? `Front heavy by ${front.n - back.n}` : `Back heavy by ${back.n - front.n}`, steady ? 'must' : Math.abs(front.n - back.n) > 2 ? 'red' : 'mut')}</span>${tray(back, 'Back')}`,
    'row g12',
  )
}
/** 148 px square, 124 px of the town chart inside, centred on a place in game metres. */
export const mini = (x = 0, z = 0) =>
  put(
    'Chart window',
    'ink',
    '4px',
    'right:24px;bottom:40px;width:148px;height:148px',
    `<div style="position:relative;width:124px;height:124px;overflow:hidden;background:${C.shade}"><img class="px abs" data-name="Town chart" src="./img/chart_2m.png" width="780" height="820" style="left:${62 - Math.round(x + 490)}px;top:${62 - Math.round(z + 410)}px;max-width:none">${you(52, 50)}</div>`,
    '',
  )
export const you = (l, t) =>
  `<svg class="abs" data-name="You" style="left:${l}px;top:${t}px" width="20" height="24" viewBox="0 0 10 12" shape-rendering="crispEdges"><path d="M4 0h2v2h1v2h1v2h1v2h1v3H7v-1H3v1H0V8h1V6h1V4h1V2h1z" fill="${C.ink}"/><path d="M4 2h2v2h1v2h1v2h1v1H1V8h1V6h1V4h1z" fill="${C.red}"/></svg>`
/** What is left on the bhar, grouped: [pot, count]. The chosen group has the mustard border. Four or fewer is red. */
export const stock = (list, pick = -1) =>
  put(
    'Pots',
    'ink',
    [2, 4],
    'left:50%;transform:translateX(-50%);bottom:20px',
    list
      .map(
        ([p, n, k], i) =>
          `<span class="${i === pick ? 'p-pick' : ''} col" data-name="${KINDS[p.kind]} ${SIZES[p.size]}" style="width:78px;height:${i === pick ? 92 : 84}px;align-items:center;justify-content:space-between;padding:${i === pick ? '2px 0 0' : '0'}">${spr(potS(p), 50, 36)}<span class="row g4">${title(n, n <= 4 ? 'red' : i === pick ? 'inkc' : '')}${body(SIZES[p.size], i === pick ? 'mutp' : 'mut')}</span><span class="cap" style="${i === pick ? '' : 'opacity:.85'}">${k}</span></span>`,
      )
      .join(''),
    'row g2',
  )
/** A small outlined label in the world: what someone wants, a tip, a bump coming. Never a filled slab. */
export const tag = (html, at, name = 'Tag') => put(name, 'ink', '0 6px', at + ';height:38px', html)
/** What a buyer wants, over their head: the pot, how many, a string if it must be tied for a journey, and how long they will wait. */
export const want = (p, v, at, n = 1, extra = '') =>
  put(
    'Want',
    'ink',
    '0 4px',
    at + ';height:40px',
    `${spr(potS(p), 46, 34)}${n > 1 ? title('×' + n) : ''}${p.tie ? `<span class="row" style="color:${C.mustard}">${icon('flag', 16)}</span>` : ''}${extra}<span class="col" data-name="Patience" style="gap:2px">${[0, 1, 2, 3].map((i) => `<i style="width:6px;height:5px;display:block;background:${3 - i < Math.round(v * 4) ? (v < 0.3 ? C.red : C.mint) : 'rgba(175,184,182,.25)'}"></i>`).join('')}</span>`,
    'row g4',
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
export const hud = (o) =>
  place(...o.place) +
  tin(o.tin) +
  needs(o.needs) +
  (o.chart ? mini(...o.chart) : '') +
  (o.bhar ? bharGauge(o.bhar) : o.stock ? stock(...o.stock) : o.keys ? keys(o.keys) : '') +
  mark

// ---------- the karai at night
const PH = {
  heat: 'Heating',
  reduce: 'Boiling down',
  shade: 'Darkening',
  cool: 'Cooling',
  pour: 'Pouring',
  done: 'Covered',
}
/** One karai: the milk as a column with the recipe's band, the phase, the thing that needs a hand now, and the heat. */
export const karaiCard = (k) => {
  const cells = 16,
    fill = Math.round(k.left * cells),
    band = k.band.map((v) => Math.round(v * cells)),
    now = k.event
  const col = `<span class="col" data-name="Milk left" style="gap:2px;flex-direction:column-reverse">${Array.from({ length: cells }, (_, i) => `<i style="display:block;width:22px;height:6px;background:${i < fill ? (i >= band[0] && i < band[1] ? C.mint : C.paper) : i >= band[0] && i < band[1] ? 'rgba(140,198,160,.28)' : 'rgba(175,184,182,.18)'}"></i>`).join('')}</span>`
  const ev = now
    ? panel(
        now.state === 'late' ? 'red' : now.state === 'coming' ? 'slot' : 'mint',
        [2, 8],
        `${icon(now.icon)}<span class="col">${title(now.word)}${body(now.state === 'coming' ? 'Coming' : now.state === 'perfect' ? 'Now' : now.state === 'good' ? 'Now' : 'Too late', now.state === 'coming' ? 'mut' : '')}</span>`,
        'row g8',
        'height:56px',
      )
    : panel('slot', [2, 8], body('Nothing needs you', 'mut'), 'row', 'height:56px;opacity:.75')
  return panel(
    k.pick ? 'pick' : 'ink',
    [4, 8],
    `${col}<span class="col g6" style="width:212px"><span class="row sp">${title(KINDS[k.kind] + ' doi')}${body(k.litres + ' L', k.pick ? 'mutp' : 'mut')}</span><span class="row sp">${body(PH[k.phase], k.pick ? 'mutp' : 'mut')}<span class="row g4" data-name="Heat">${[0, 1, 2].map((i) => `<span style="color:${i <= k.heat ? (k.heat === 2 ? C.red : C.mustard) : 'rgba(175,184,182,.28)'}">${icon('flame', 16)}</span>`).join('')}</span></span>${ev}<span class="row sp">${body(k.phase === 'cool' ? `${k.temp}°C` : `${Math.round(k.left * 100)}% left`, k.pick ? '' : '')}${body(k.note || '', k.warn ? 'red' : k.pick ? 'mutp' : 'mut')}</span></span>`,
    'row g12',
    'align-items:stretch',
  )
}
export const karaiStrip = (list, at = 'right:24px;bottom:20px') =>
  `<div class="abs row g8" data-name="Karai" style="${at};align-items:flex-end">${list.map(karaiCard).join('')}</div>`
/** A thermometer for the beej: the finger-warm window, where the milk is now. */
export const thermo = (t, at) => {
  const lo = 30,
    hi = 60,
    h = 220,
    y = (v) => Math.round(h - ((v - lo) / (hi - lo)) * h)
  return put(
    'Thermometer',
    'ink',
    [4, 8],
    at,
    `<span style="position:relative;width:28px;height:${h}px;display:block" data-name="Scale"><i style="position:absolute;left:8px;top:0;width:12px;height:${h}px;background:rgba(175,184,182,.2)"></i><i style="position:absolute;left:4px;top:${y(46)}px;width:20px;height:${y(40) - y(46)}px;background:${C.mint}"></i><i style="position:absolute;left:4px;top:${y(52)}px;width:20px;height:4px;background:${C.red}"></i><i style="position:absolute;left:8px;top:${y(t)}px;width:12px;height:${h - y(t)}px;background:${C.paper}"></i></span><span class="col" style="height:${h}px;justify-content:space-between">${body('60°')}${body('52° kills', 'red')}${body('40-46°', 'must')}${body('30°', 'mut')}</span>`,
    'row g8',
  )
}

// ---------- cards
export const faces = (list) =>
  `<span class="row g6">${list.map(([f, on]) => `<span class="p-${on ? 'mint' : 'slot'}" style="width:52px;height:52px;padding:0;display:flex;justify-content:center;align-items:flex-end;${on ? '' : 'opacity:.5'}">${on && f ? `<img class="px" data-name="${f}" src="./img/${f}.png" style="margin-bottom:-4px">` : ''}</span>`).join('')}</span>`
export const stats = (o) =>
  o.map(([v, l]) => `<span class="col g4"><span class="t-head">${v}</span>${body(l, 'mutp')}</span>`).join('')
export const bigScore = (t, w = 270) =>
  `<span style="position:relative;height:66px;width:${w}px;display:block">${[
    [8, C.ink],
    [4, C.red],
    [0, C.mustard],
  ]
    .map(([y, c]) => `<span class="abs t-hero" style="left:0;top:${y}px;color:${c}">${t}</span>`)
    .join('')}</span>`
export const barOnPaper = (v, c = C.teal, n = 10, w = 8, h = 10) =>
  bar(v, c, n, w, h).replace(/rgba\(175,184,182,.22\)/g, 'rgba(27,34,38,.14)')

// ---------- phone, 844 x 390
export const stick = `<div class="abs p-slot" data-name="Walk" style="left:24px;bottom:24px;width:112px;height:112px;opacity:.86"></div><div class="abs p-paper" data-name="Thumb" style="left:66px;bottom:62px;width:44px;height:44px"></div>`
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
    'Tin',
    'ink',
    [0, 4],
    'right:16px;top:10px',
    `${money(o.today)}<span class="row g4 must">${icon('zap')}${title('×' + o.streak)}</span>${goalBar(o.month, 8, 6)}`,
    'row g12',
  ) +
  mark
