import { button as btn, html } from './hud'
import { tight, value } from '../jobs/fishing'
import { season } from '../jobs/calendar'
import { shore, road } from '../world'
import type { Game } from '../game'
import { bar, C } from './pixel'
export function nightHud(g: Game) {
  const { run: r, b } = g,
    c = r.camp,
    cast = r.cast
  const open = !season(r.day).ban,
    ready = Math.abs(b.v) < 1.4
  let text = '',
    actions = ''
  if (c) {
    text =
      (c.near ? 'Elephants nearby · Stay together · ' : '') +
      (c.fire ? 'Fire ' + c.fire.toFixed(1) + ' h' : 'Fire out') +
      ' · ' +
      r.wood +
      ' wood · Meals ' +
      c.food +
      '/' +
      Math.ceil((c.guests + 1) / 2)
    actions =
      btn('e', 'E · Wood') +
      btn('meal', 'Eat · ' + r.food) +
      (open ? btn('f', 'F · Fish') : '') +
      btn('z', 'Z · Sleep', 'go') +
      btn('leave', 'Pack')
  } else if (cast) {
    text =
      (!b.light || b.engine
        ? 'Too much noise or no light'
        : bar(cast.crowd, C.sky) + ' ' + bar(tight(cast), C.lamp)) +
      ' · ' +
      r.fish.toFixed(1) +
      ' kg'
    actions = btn('lift', 'Space · Lift', 'go') + btn('leave', 'Put away')
  } else if (ready) {
    if (g.inRing && (g.stage?.kind === 'camp' || g.stage?.kind === 'fish') && !g.afterDusk)
      actions += btn('wait-dusk', 'Wait until dusk')
    if (g.afterDusk) {
      if (Math.abs(shore(b.x, b.z, g.level)) < 38 || g.at) actions += btn('camp', 'T · Camp')
      if (open && g.by === 'water') actions += btn('net', 'F · Fish')
    } else if (!g.at && r.wood < 4 && (Math.abs(shore(b.x, b.z, g.level)) < 38 || road(b.x, b.z) < 10))
      actions += btn('gather', 'Wood · 6 s')
    if (r.fish || r.rui)
      text = r.fish.toFixed(1) + ' kg · Tk ' + value(r.fish, r.hour % 24, r.ice, r.rui) + ' at landing'
  }
  if (c || cast) html('actions', actions)
  if (!g.conditions.warning || (g.sky !== 'squall' && g.conditions.hazard?.kind !== 'elephants'))
    html('night', !c && !cast ? actions : '')
  if (text && !g.conditions.warning && g.remain <= 0)
    html('notice', '<span class="row g8 p-ink">' + text + '</span>')
}
