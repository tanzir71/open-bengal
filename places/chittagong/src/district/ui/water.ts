import type { Shift } from '../jobs/shift'
import { can, clockOf } from '../jobs/run'
import { button, pane } from './hud'
import * as ui from './parts.js'
import * as l from '../sim/lighter'
import * as storm from '../sim/storm'
import { LIGHTER, STORM } from '../tuning'
import { tideStrip } from '../jobs/clock'
export function holds(g: Shift) {
  const d = g.r.sim
  const rows = ['Fore', 'Mid', 'Aft']
    .map(
      (name, i) => `<div class="row g8 sp">${ui.body(name)}
 ${[2 * i, 2 * i + 1].map((a) => button('hold' + a, Math.round(d.holds[a]) + ' t', a === d.zone ? 'teal' : 'paper')).join('')}</div>`,
    )
    .join('')
  return pane(`${ui.title(d.cargo + ' · ' + Math.round(l.loaded(d)) + ' / ' + d.target + ' t')}
 ${ui.body('Port ← Choose a hold → Starboard', 'mutp')}${rows}
 ${ui.body(`List ${l.list(d).toFixed(1)}° · Trim ${l.trim(d).toFixed(1)}° · ${d.stats.claims} spills`)}
 ${ui.body('Next grab in ' + Math.ceil(d.nextGrab) + ' s')}
 <div class="row g6">${button('second', 'Call grab', 'mustard')}${can(g.r).sendCrew ? button('crew', d.trim ? 'Stop trimming' : 'Send crew to trim') : ''}</div>`)
}
export function bars(g: Shift) {
  const r = g.r,
    d = r.sim,
    chart = l.bars(r.min, d.draft, d.chart, r.phase),
    dark = clockOf(r).night && !can(r).nightBar
  const now = chart[d.index]
  return pane(`${ui.title('Draft ' + d.draft + ' m · Need ' + now.needM + ' m')}
 ${chart.map((a: any, i: number) => ui.row(a.en + ' · ' + a.depthM + ' m', i < d.index ? 'Clear' : a.open ? 'Open' : 'Shut', a.open ? 'teal' : 'red')).join('')}
 ${ui.tideLine(tideStrip(r.min, r.phase), 0, d.draft + LIGHTER.clearanceM - d.chart[d.index].chartM)}
 ${ui.body(dark ? 'Wait for sunrise' : d.travel > 0 ? 'Under way · ' + Math.ceil(d.travel) + ' s' : now.changeInMin ? `${now.open ? 'Closes' : 'Opens'} in ${now.changeInMin} min` : 'Clear all tide')}
 ${d.travel > 0 ? '' : (dark ? '' : button('act', 'Cross ' + now.en, 'mustard')) + button('second', dark ? 'Wait for dawn' : 'Wait for tide')}`)
}
const jobs: Record<string, string> = {
  crane: 'Pin crane',
  stack: 'Lower stack',
  shed: 'Shut shed',
  lines: 'Release ship',
  lighter: 'Move lighter upriver',
}
export function stormPanel(g: Shift) {
  const d = g.r.sim
  const rows = d.tasks
    .map(
      (a: storm.Task, i: number) =>
        `<button class="row sp t-body work ${i === d.selected ? 'active' : ''}" data-key="task${i}"><span>${jobs[a.kind]} · ${STORM.weight[a.kind as keyof typeof STORM.weight]}</span><span>${d.mine === a.id ? 'You ' : d.crewId === a.id ? 'Crew ' : ''}${a.done >= a.need ? 'Safe' : !storm.isOpen(d, a) ? (a.onlyAfter && a.onlyAfter > d.t ? 'In ' + Math.ceil(a.onlyAfter - d.t) + ' s' : 'Closed') : Math.ceil(a.need - a.done) + ' s'}</span></button>`,
    )
    .join('')
  return pane(`${ui.title(`Alert ${d.alert} · ${Math.round(storm.secured(d) * 100)}% safe`)}
 ${ui.body(`${d.alert === 3 ? 'Alert 4 in ' + Math.ceil(d.to4 - d.t) + ' s · ' : ''}Landfall in ${Math.ceil(d.land - d.t)} s`, 'red')}
 ${ui.body('Secure 75%. Higher numbers count more.')}<div class="work-list col g4">${rows}</div>
 <div class="row g6">${button('act', d.trip > 0 ? 'Travelling…' : 'Go to work', 'mustard')}${can(g.r).sendCrew ? button('crew', 'Send crew') : ''}</div>`)
}
