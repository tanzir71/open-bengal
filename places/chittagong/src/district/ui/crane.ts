import * as ui from './parts.js'
import { hookInfo } from '../sim/rig'
import type { Shift } from '../jobs/shift'
import { button, pane, hm } from './hud'
export function hookPanel(g: Shift) {
  const h = g.r.sim,
    v = hookInfo(h)
  if (!v) return ''
  const { t, swing, dx, dy, ready } = v
  return pane(`${ui.title(h.rig === 'gantry' ? 'Quay gantry' : 'Ship’s derrick')}
 ${ui.body(`${h.stats.moves} / ${h.goal} moves · ${h.stats.knocks} knocks`)}
 ${ui.body(h.carry ? 'Set down on ' + (t.kind === 'apron' ? 'apron' : 'trailer ' + t.lane) : 'Lift the highest box', 'teal')}
 <div class="row sp">${ui.title((dx < 0 ? '← ' : '→ ') + Math.abs(dx).toFixed(2) + ' m')}${ui.title('↓ ' + Math.max(0, dy).toFixed(1) + ' m')}</div>
 <div class="row sp">${ui.body('Swing ' + swing.toFixed(2) + ' m')}${ui.swing(Math.max(-1, Math.min(1, swing / 1.5)))}</div>
 ${ui.body(h.warn ? 'Gust from the river' : ready ? 'Ready · Press Space' : 'Slow down for the last metre', h.warn ? 'red' : 'mutp')}
 <div class="row g6">${button('act', h.carry ? 'Release' : 'Lock', 'mustard')}${button('second', h.precise ? 'Normal' : 'Fine speed')}</div>
 ${ui.body('A/D trolley · W/S hoist · Shift fine speed')}`)
}
export function sailing(g: Shift) {
  return pane(
    ui.title(g.r.job!.p.ship) +
      ui.body('High water ' + hm(g.r.sim.due)) +
      (g.r.sim.underway
        ? ui.body('Tugs clear · Pilot aboard')
        : button('act', 'Wait for high water', 'mustard')),
  )
}
