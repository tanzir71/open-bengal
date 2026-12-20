// From reference/ui/screens.js 11–13 and 21. Entrances are derived solely from the role folders.
import type { Journey } from '../road/journey'
import { BORDER, FERRY, CROSS as C } from '../road/tuning'
import { port } from '../road/crossings'
import { btn, body, title, wrap, panel } from './parts'
export function crossingCard(j: Journey) {
  const s = j.s
  const to = port(s.stop)
  if (!s.crossing) return ''
  const end = j.net.by[to].en
  if (s.crossing === 'ferry')
    return panel(
      'ink',
      title('Ferry to ' + end) + body(Math.ceil(FERRY.crossMin - s.crossedMin) + ' minutes to landing'),
    )
  if (s.crossing === 'walk') return panel('ink', title('Walking to ' + end))
  const boats = j.doors
    .filter((d) => d.c.icon === 'ship')
    .map((d) => btn('enter:' + d.c.id, 'Take the nouka', 'ink', 'ship'))
    .join('')
  if (s.crossing === 'ghat')
    return panel(
      'paper',
      title('Ferry to ' + end) +
        body('25 min wait · 30 min crossing. Your bus goes too.', 'mutp') +
        wrap(btn('ferry', 'Board · Tk ' + FERRY.tk, 'mustard') + boats + btn('ashore', 'Stay ashore')),
    )
  const wait = j.hour < BORDER.open[0] || j.hour >= BORDER.open[1]
  return panel(
    'paper',
    title(j.here.en + ' to ' + end) +
      body('Open 06:00 to 18:00 · 55 min in line', 'mutp') +
      body('Tk ' + j.life.purse.Tk + ' · ₹' + j.life.purse['₹'] + (s.stamp ? ' · Passport stamped' : ''), 'teal') +
      wrap(
        (s.stamp
          ? btn('cross', 'Walk across', 'mustard')
          : btn('stamp', wait ? 'Wait and show passport' : 'Show passport', 'mustard')) +
          btn('exchange', 'Tk ' + C.changeTk + ' for ₹' + Math.floor(C.changeTk / BORDER.tkPerRupee)) +
          btn('ashore', 'Stay here'),
      ),
  )
}
export function signs(j: Journey) {
  if (j.moving || j.s.crossing) return ''
  const near = j.near
  return (
    j.doors
      .map((d, i) =>
        btn('enter:' + d.c.id, (d === near ? 'E · ' : '') + d.c.job, !i && !j.ticket ? 'mustard' : 'ink', d.c.icon),
      )
      .join('') +
    (!j.ticket && port(j.here.id) ? btn('gate', j.here.kind === 'border' ? 'Border' : 'Ferry', 'teal') : '')
  )
}
