// From reference/ui screens 07, 08, 14 and 15 with live prices, deadlines and receipts.
import type { Journey } from '../road/journey'
import { jobs } from '../road/work'
import { btn, title, body, spr, glyph, wrap, panel } from './parts'
import { WORK, TRAVEL as T } from '../road/tuning'
import { dayAndTime, ROLES } from '../life/roles'
const where = { hand: 'On your lap', roof: 'On the roof', load: 'Truck load' }
const goods = (size: keyof typeof where) =>
  spr('item_c_' + (size === 'hand' ? 'tiffin' : size === 'roof' ? 'crate' : 'sacks'))
export function work(j: Journey, history: boolean) {
  const s = j.s,
    c = s.cargo,
    r = s.receipt,
    name = (id: string) => j.net.by[id].en
  const footer = wrap(btn('back', 'Back') + (history ? '' : btn('history', 'Past journeys')))
  const local = j.moving ? [] : j.doors
  const featured = local
    .map(
      ({ c }, i) =>
        `<button class="fare row g12 p-${i === 0 ? 'mustard' : 'paper'}" data-act="trade:${c.id}">${glyph(c.icon)}
      <span class="col g6">${title(c.job)}${body(c.goal, '')}</span>${title(j.life.seen[c.id] ? 'Resume' : 'Play')}</button>`,
    )
    .join('')
  const elsewhere = ROLES.filter((c) => !local.some((d) => d.c === c))
    .map((c) => btn('trade:' + c.id, c.job + ' · ' + c.place, 'ink', c.icon))
    .join('')
  const heading =
    wrap(title(j.moving ? 'Work on the road' : 'Work in ' + j.here.en, 'must') + body(dayAndTime(s.t)), 'sp') + featured
  const board = (deliveries: string) =>
    panel(
      'ink',
      heading +
        title('Deliveries') +
        deliveries +
        footer +
        (elsewhere ? title(local.length ? 'Trades elsewhere' : 'Trades') + wrap(elsewhere, 'trade-jobs') : ''),
      'col g12 jobs',
    )

  if (history)
    return panel(
      'ink',
      title('Past journeys', 'must') +
        body(Math.floor(s.km) + ' km · ' + s.seen.length + ' stops · ' + s.done + ' deliveries') +
        s.best
          .map((b) =>
            panel(
              'paper',
              title(b.job.en + ' · Tk ' + b.paid) +
                body(name(b.job.from) + ' to ' + name(b.job.to) + ' · ' + b.took + ' min', 'mutp'),
            ),
          )
          .join('') +
        footer,
      'col g12 textcard',
    )
  if (r)
    return panel(
      'paper',
      title('Delivered · ' + r.job.en) +
        body(name(r.job.from) + ' to ' + name(r.job.to), 'mutp') +
        title(r.took <= r.job.within ? 'On time' : r.job.fresh ? 'Spoiled' : 'Late', 'teal') +
        body(r.took + ' of ' + r.job.within + ' minutes · ' + Math.round(r.whole * 100) + '% intact', 'mutp') +
        title('Pay Tk ' + r.paid + ' · Fares Tk ' + r.fares) +
        title('In your purse · Tk ' + j.life.purse.Tk) +
        wrap(btn('more', 'More work', 'mustard') + btn('back', 'Walk away')),
      'col g12 textcard',
    )
  if (c)
    return board(
      wrap(goods(c.job.size) + title(c.job.en + ' to ' + name(c.job.to))) +
        title('Due ' + dayAndTime(c.start + c.job.within) + ' · Tk ' + c.job.tk, 'must') +
        body(where[c.job.size] + ' · ' + c.job.kg + ' kg · ' + c.job.km + ' km') +
        (!j.ticket
          ? wrap(
              (c.job.size === 'load' ? '' : btn('board:' + c.job.to, 'Buy a seat', local.length ? 'ink' : 'mustard')) +
                (!j.net.crosses(s.stop, c.job.to) ? btn('truck:' + c.job.to, 'Find a truck') : ''),
            )
          : body('Get down at ' + name(c.job.to))),
    )
  const list = !j.moving
    ? jobs(j)
        .map(
          (o, i) => `<button class="fare p-paper row g12" data-act="job:${i}">${goods(o.size)}
  <span class="col g4">${title(o.en + ' to ' + name(o.to))}${body(where[o.size] + ' · ' + o.kg + ' kg · ' + o.km + ' km', 'mutp')}
  ${body(o.slot + ' · within ' + Math.floor(o.within / 60) + ' h ' + (o.within % 60) + ' min', 'teal')}</span>${title('Tk ' + o.tk)}</button>`,
        )
        .join('')
    : body('Get down at a stop to pick up a delivery.')
  return board(list)
}
export function encounter(j: Journey) {
  const s = j.s,
    e = s.event
  if (s.tea)
    return panel(
      'paper',
      title('Tea break · ' + Math.ceil(s.dwell) + ' min') +
        wrap(
          btn('meal', 'Rice and daal · Tk ' + T.mealTk) +
            btn('food', 'Tea · Tk ' + T.foodTk) +
            btn('water', 'Water · Tk ' + T.waterTk),
        ),
    )
  if (!e || ['rain', 'shift', 'gap'].includes(e.kind)) return ''
  const line: Record<string, string> = {
    hawker: 'Eggs! Cold water!',
    seatmate: 'Take a lunch box to my brother in ' + j.net.by[j.dest].en + '?',
    fog: 'Fog on the road',
    crossing: 'Waiting for the train',
    puncture: 'A flat tyre',
  }
  const actions =
    e.kind === 'hawker'
      ? btn('egg', 'Egg · Tk ' + WORK.eggTk) + btn('water', 'Water · Tk ' + T.waterTk)
      : e.kind === 'seatmate' && !s.cargo
        ? btn('errand', 'Take it', 'mustard') + btn('pass', 'Pass')
        : e.kind === 'puncture'
          ? btn('lamp', 'Hold the lamp', 'mustard')
          : ''
  return panel('paper', title(line[e.kind] + ' · ' + Math.ceil(e.secs - s.elapsed) + ' s') + wrap(actions))
}
export function cargo(j: Journey) {
  const c = j.s.cargo
  return c ? wrap(goods(c.job.size) + body(c.job.en + ' · ' + where[c.job.size], 'pap')) : ''
}
