import { holds, bars, stormPanel } from './water'
import { hookPanel, sailing } from './crane'
import { can } from '../jobs/run'
import { yard, stall, chart } from './yard'
import * as ui from './parts.js'
import { clockAt, nextHigh, tideStrip } from '../jobs/clock'
import type { Host } from '../../district'
import type { Player } from '../sim/motion'
import { nearest, type World } from '../world/types'
export const hm = (min: number) => {
  const c = clockAt(min)
  return String(c.hour).padStart(2, '0') + ':' + String(c.minute).padStart(2, '0')
}
export const button = (key: string, label: string, kind = 'paper') =>
  `<button data-key="${key}" class="btn p-${kind}">${label}</button>`
import { type Shift, distance } from '../jobs/shift'
import { TITLE, LINE, STAGE, SLOT } from './text.en'
import { metres } from '../world/types'
import { seasonOf } from '../jobs/run'
import { SHIFT, LASH } from '../tuning'
const pics: Record<string, string> = {
  lash: 'lasher',
  haul: 'prime_mover',
  sampan: 'sampan',
  deliver: 'trailer_40',
  stack: 'yard_crane',
  rail: 'flat_wagon',
  hook: 'quay_crane',
  turnround: 'feeder',
  lighter: 'lighter',
  signal: 'signal_mast',
}
export const pane = (html: string, k = 'paper') =>
  `<section class="side">${ui.panel(k, [8, 10], html, 'col g8')}</section>`
function sailingTime(now: number, at: number) {
  const days = clockAt(at).day - clockAt(now).day
  return hm(at) + (days ? ' +' + days + 'd' : '')
}
function board(g: Shift) {
  const { r, h } = g
  const cards = g.offers
    .map(
      (
        j,
        i,
      ) => `<button class="offer row g12 p-${i === g.selected ? 'pick' : 'line'}" data-key="${i + 1}"><span class="t-head teal">${i + 1}</span>
 <img alt="" class="px" src="${h.assets.url('ctg-port/ui/c_' + pics[j.type] + '.png')}">
 <span class="col g4">${ui.title(TITLE[j.type](j))}${ui.body(LINE[j.type](j), 'mutp')}
 <span class="row g12">${ui.taka(j.pay)}${ui.body(Math.ceil(j.expectedS / 60) + ' min · ' + (j.tryout ? 'Try-out' : SLOT[j.slot]) + (j.highWater ? ' · Sails ' + sailingTime(r.min, j.highWater.min) : ''), 'mutp')}</span></span></button>`,
    )
    .join('')
  return `<div class="board offers col g12"><div class="row sp"><h2 class="t-big">Jobs</h2>${ui.punches(r.punches)}${ui.taka(r.money)}</div>${cards}
 <div class="row g8">${button('act', 'Take job ' + (g.selected + 1), 'mustard')}${g.alert ? '' : button('rest', 'Other offers') + button('close', 'Leave')}</div>${ui.body(g.alert ? 'Cyclone signal · All other work is on hold.' : 'The sardar posts new jobs after each shift. Ships sail at high water.', 'mut')}</div>`
}
function deck(g: Shift) {
  const d = g.r.sim
  const rows = d.stacks
    .map(
      (a: any[], b: number) =>
        `<div class="row g4">${ui.body(b + 1)}${a
          .map((v, i) => {
            const k = b * d.across + i
            return `<button class="cell ${k === d.cursor ? 'selected' : ''}" data-key="cell${k}">${ui.cell(v.open ? 'in' : 'box', v.open ? '✓' : String(v.rods + v.locks), 34, 28)}</button>`
          })
          .join('')}</div>`,
    )
    .join('')
  const v = d.stacks.flat()[d.cursor]
  return pane(`${ui.title('Deck · ' + d.stats.opened + ' of ' + d.bays * d.across + ' open')}${rows}
 ${ui.body(`${v.rods} rods · ${v.locks} locks · ${d.stats.lifts} lifted`)}
 ${ui.body(d.me.on ? `Working · ${Math.ceil(d.me.busy)} s` : d.danger ? `Box overhead in ${Math.ceil(LASH.dangerWarnS - d.danger)} s` : 'Tap a stack to open it. Step clear for the lift.', d.danger ? 'red' : 'mutp')}
 <div class="row g4">${button('act', 'Open', 'mustard')}${button('clear', 'Step clear')}${button('second', d.auto ? 'Stop auto' : 'Auto')}</div>${can(g.r).sendGang ? button('crew', d.sent ? 'Recall the gang' : 'Send the gang') : ''}`)
}
export function hud(g: Shift) {
  const { r, h, w, p, s } = g,
    t = r.min,
    n = h.needs.get(),
    place =
      s && ['lash', 'haul', 'hook', 'stack', 'sail', 'cross', 'load'].includes(s.kind)
        ? w.places[s.site]
        : nearest(w, p),
    j = r.job
  const sign = ui.placeTide(place.en, `${seasonOf(r)} · Day ${clockAt(t).day} · ${hm(t)}`, '', [
    tideStrip(t, r.phase),
    0,
    null,
    j?.highWater ? 'Sails ' + sailingTime(r.min, j.highWater.min) : 'High ' + hm(nextHigh(t, r.phase).min),
  ])
  if (g.page === 'stall') return sign + stall(g)
  if (g.page === 'chart') return chart(g)
  if (g.page === 'board') return sign + board(g)
  if (g.page === 'paid')
    return (
      sign +
      pane(
        `${ui.title('Tally slip')}${ui.rule}${ui.body(g.note)}${ui.taka(r.money)}${ui.punches(r.punches, 1)}${j ? button('close', 'Resume shift', 'mustard') : button('board', 'Next shift', 'mustard') + button('close', 'Walk away')}`,
      )
    )
  const map = `<img alt="" class="abs px" width="2304" height="2560" src="${h.assets.url('ctg-port/ui/chart_2x.png')}" style="left:${Math.round(62 - p.x / 4)}px;top:${Math.round(62 - p.z / 4)}px">${g.aim ? `<i class="abs goal-dot" style="left:${Math.min(116, Math.max(2, 58 + (g.aim.x - p.x) / 4))}px;top:${Math.min(116, Math.max(2, 58 + (g.aim.z - p.z) / 4))}px"></i>` : ''}`
  let side = '',
    strip = '',
    buttons = '',
    guide = ''
  const dest = g.aim
  if (dest) {
    const dx = dest.x - p.x,
      dz = dest.z - p.z
    const compass = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']
    const dir = compass[(Math.round((Math.atan2(dx + dz, dx - dz) * 4) / Math.PI) + 8) % 8]
    const m = metres(w, p, dest)
    guide = `${dir} ${g.target} · ${m > 999 ? (m / 1000).toFixed(1) + ' km' : m + ' m'}`
  }
  if (s && j) {
    const line = guide || STAGE[s.kind](s)
    const progress =
      s.kind === 'haul'
        ? [g.tally.moves + ' / ' + s.p.n, g.tally.moves / s.p.n]
        : s.kind === 'transfer'
          ? [Math.ceil(SHIFT.transferS - r.stageProgress) + ' s', r.stageProgress / SHIFT.transferS]
          : null
    strip = ui.task(r.jobIndex + 1, TITLE[j.type](j), line, progress)
    if (s.kind === 'lash') side = deck(g)
    if (s.kind === 'hook') side = hookPanel(g)
    if (s.kind === 'sail') side = sailing(g)
    if (s.kind === 'load') side = holds(g)
    if (s.kind === 'bar') side = bars(g)
    if (s.kind === 'unload') buttons = button('act', 'Tie up and unload', 'mustard')
    if (s.kind === 'storm') side = stormPanel(g)
    if (s.kind === 'stack') side = yard(g)
    if (s.kind === 'board') buttons = button('act', 'Meet them', 'mustard')
    if (s.kind === 'cross') buttons = button('second', r.sim.engine ? 'Row' : 'Engine')
    if (s.kind === 'reverse') buttons = button('reset', 'Line up again')
    if (s.kind === 'go') buttons = button('bus', 'Port bus · 8 s')
  }
  if (!s)
    buttons =
      button('board', 'J · Jobs', 'mustard') +
      button('stall', 'T · Stall') +
      button('boat', p.mode === 'sampan' ? 'Ashore' : 'Sampan')
  if (!s && p.mode === 'sampan') buttons += button('second', p.cargo ? 'Row' : 'Engine')
  if ((!s && p.mode !== 'sampan') || s?.kind === 'go')
    buttons += button('bike', p.mode === 'bike' ? 'B · Walk' : 'B · Bicycle')
  if (side && s && ['stack', 'load', 'bar', 'storm'].includes(s.kind))
    side = side.replace('class="side"', 'class="side tall"')
  const mode =
    p.mode === 'hook'
      ? 'Crane'
      : p.mode === 'lighter'
        ? 'Lighter'
        : p.mode === 'sampan'
          ? 'Sampan'
          : p.mode === 'truck'
            ? p.cargo
              ? 'Laden'
              : 'Empty'
            : p.mode === 'bike'
              ? 'Bicycle'
              : p.mode === 'deck'
                ? 'On deck'
                : 'On foot'
  const info = ui.state({
    meters: [n.energy, n.fuel],
    speed: Math.abs(p.speed) * 9,
    v: Math.round(Math.abs(p.speed) * 3.6),
    unit: 'km/h',
    note: g.hint || mode,
  })
  return (
    sign +
    ui.score(r.score, r.streak) +
    info +
    ui.mini(map).replace('data-name="Chart window"', 'data-name="Chart window" data-key="chart"') +
    strip +
    side +
    `<div class="pause">${button('chart', 'Map')} ${button('pause', 'Pause')}</div><div class="actions row g8">${buttons}</div>` +
    (g.till > r.min && g.note ? `<div class="toast">${ui.chip('ink', ui.body(g.note))}</div>` : '') +
    ui.keys(
      p.mode === 'hook'
        ? [
            ['A D', 'Trolley'],
            ['W S', 'Hoist'],
            ['Space', 'Lock'],
          ]
        : p.mode === 'deck'
          ? [
              ['Arrows', 'Select'],
              ['Space', 'Open'],
              ['F', 'Auto'],
            ]
          : p.mode === 'truck'
            ? [
                ['W S', 'Drive'],
                ['A D', 'Steer'],
              ]
            : [
                ['WASD', 'Move'],
                ['Shift', 'Faster'],
              ],
    )
  )
}
