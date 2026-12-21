import { imbalance } from '../jobs/bhar'
import { Karai, moment, urgent } from '../jobs/karai'
import { incubation, STATES } from '../jobs/setting'
import { Day, Run } from '../jobs/types'
import { kinds, Night, ready } from '../sim/night'
import { Walk } from '../sim/street'
import { BHAR, KIND, SET } from '../tuning'
import * as P from './parts.js'
import { button, card, line, row, time } from './screens'
const words: Record<string, string[]> = {
  rise: ['up', 'Lift froth'],
  skin: ['flame', 'Fold skin'],
  catch: ['warn', 'Scrape bottom'],
  topup: ['pot', 'Top up'],
  beej: ['beej', 'Add beej'],
}
export const pct = (a: number) => Math.round(a * 100) + '%'
function pan(k: Karai, n: Night) {
  const u = urgent(k),
    e = u ? k.events.find((q) => q.id === u.id) : k.events[0],
    event = u || e
  const show = event
    ? { icon: words[event.what][0], word: words[event.what][1], state: e ? moment(k, e).state : 'perfect' }
    : null
  const band = KIND[k.kind].reduce
  const note =
    k.phase === 'reduce'
      ? ready(k)
        ? KIND[k.kind].sugar
          ? 'E · Sugar now'
          : 'E · Off now'
        : band.map(pct).join('–')
      : k.phase === 'shade'
        ? ready(k)
          ? 'E · Stop now'
          : pct(k.colour) + ' shade'
        : k.phase === 'cool'
          ? 'Beej at 40–46°C'
          : k.phase === 'pour'
            ? Math.floor(k.poured) + ' / ' + k.pots
            : k.phase === 'heat'
              ? Math.round(k.temp) + '°C'
              : 'Poured'
  return (
    '<div data-act="pan-' +
    k.id +
    '">' +
    P.karaiCard({
      ...k,
      litres: +k.litres.toFixed(1),
      temp: Math.round(k.temp),
      event: show,
      band,
      note,
      pick: n.sel === k.id,
      warn: k.phase === 'reduce' && k.left < band[0],
    }) +
    '</div>'
  )
}
export function roomUI(page: string, r: Run, n: Night, d: Day, m: Walk) {
  const place = P.place(
    'The karkhana',
    'Chelopara · ' + (page === 'dawn' || page === 'load' ? '05:00' : time((n.clock / 60) % 24)),
    'চেলোপাড়া',
  )
  const pause = '<div class="abs" style="right:16px;top:16px">' + button('escape', 'Pause') + '</div>'
  if (page === 'batch') {
    const selected = n.kinds[0],
      cost = d.milk.price * n.litres
    return card(
      'Tonight’s batch',
      (r.next?.order
        ? P.title(
            r.next.order.n +
              ' ' +
              r.next.order.kind +
              ' ' +
              r.next.order.size +
              ' by ' +
              time(r.next.order.by),
            'teal',
          )
        : '') +
        P.body('Chelopara · ' + d.season + ' · ' + d.sky + ' · ' + d.milk.supply + ' litres available') +
        row(kinds.map((k) => button('kind-' + k, P.KINDS[k], selected === k ? 'pick' : 'line')).join('')) +
        row(button('less', '−', 'line') + P.title(n.litres + ' L of milk') + button('more', '+', 'line')) +
        (r.own.includes('chula')
          ? row(
              button('second', n.kinds.length === 1 ? 'Use second chula' : 'Use one chula', 'line') +
                (n.kinds.length === 2
                  ? kinds
                      .map((k) => button('other-' + k, P.KINDS[k], n.kinds[1] === k ? 'pick' : 'line'))
                      .join('')
                  : ''),
            )
          : '') +
        (r.own.includes('lactometer') && d.on.some((o) => o.id === 'watered')
          ? button(
              'float',
              n.refuse ? 'Fresh milk requested' : 'Watered milk · Refuse it',
              n.refuse ? 'pick' : 'line',
            )
          : '') +
        line('On account at ' + d.milk.price + ' Tk per litre', cost) +
        P.body(
          'Pot mix · ' + pct(n.mix.cup || 0) + ' cups · ' + pct(n.mix.hari || 0) + ' hari · rest in sora',
        ) +
        row(
          button('mix-auto', 'Suggested', 'line') +
            button('mix-sora', 'All sora', 'line') +
            button('mix-cup', 'All cups', 'line') +
            button('mix-hari', 'All hari', 'line'),
        ) +
        P.body(
          'When the card turns mint, press Space. At ' +
            KIND[selected].reduce.map(pct).join('–') +
            ' left, press E. Cool to 40–46°C for the beej.',
        ) +
        row(button('escape', 'Pause') + button('light', 'Start boiling', 'mustard', 'flame')),
    )
  }
  if (page === 'night') {
    const k = n.pans[n.sel],
      cool = k.phase === 'cool'
    return (
      place +
      pause +
      '<div class="cookBtns col g4">' +
      button(
        ' ',
        urgent(k) ? words[urgent(k)!.what][1] + ' · Space' : 'Tend · Space',
        urgent(k) ? 'mint' : 'ink',
      ) +
      (cool
        ? button('g', 'Fan · Hold G') + button('b', 'Add beej · B')
        : k.phase === 'pour'
          ? ''
          : button(
              'e',
              k.phase === 'shade' ? 'Stop colour · E' : KIND[k.kind].sugar ? 'Sugar · E' : 'Off · E',
              ready(k) ? 'mustard' : 'ink',
            ) + button('f', 'Fire · F')) +
      '</div><div class="cookStrip row g8">' +
      n.pans.map((k) => pan(k, n)).join('') +
      '</div>' +
      (cool ? P.thermo(Math.min(60, k.temp), 'right:24px;top:76px') : '')
    )
  }
  if (page === 'cover')
    return card(
      'Cover the pots',
      P.body('Tonight in Chelopara · ' + d.season + ' · ' + d.sky + '. Aim for 31–38°C.') +
        SET.wrapNames
          .slice(0, r.own.includes('sacks') ? 4 : 3)
          .map((s, i) =>
            button('wrap-' + i, s + ' · ' + incubation(d, i) + '°C', i === n.wrap ? 'pick' : 'line'),
          )
          .join('') +
        button('cover', 'Leave until dawn', 'mustard'),
    )
  if (page === 'lift')
    return place + '<div class="service">' + button('lift', 'Lift the domes · Enter', 'mustard') + '</div>'
  if (page === 'dawn') {
    const b = r.setting!,
      pots = b.pots
    return card(
      'At dawn · ' + b.warm + '°C',
      P.body(
        pots.length +
          ' pots · ' +
          (b.why
            .map((x) =>
              x === 'killed' ? 'Beej added too hot' : x === 'thin' ? 'Milk taken off too early' : x,
            )
            .join(' · ') || 'The batch set in the right temperature range'),
      ) +
        '<div class="rack row g4">' +
        pots
          .map(
            (p) =>
              '<div class="col" title="' +
              p.kind +
              ' ' +
              p.size +
              ' · ' +
              p.state +
              '">' +
              P.spr(P.potS(p), 48, 36) +
              '<i style="height:6px;background:' +
              P.STATE[p.state as keyof typeof P.STATE][0] +
              '"></i></div>',
          )
          .join('') +
        '</div>' +
        row(STATES.map((s) => P.body(pots.filter((p) => p.state === s).length + ' ' + s)).join('')) +
        row(
          button(
            'keep',
            n.keep ? 'Keep the best for beej' : 'Sell all · Break the line',
            n.keep ? 'pick' : 'line',
          ) + button('load', 'Load the bhar', 'mustard'),
        ),
    )
  }
  const b = m.bhar
  if (r.next?.far || r.next?.order)
    return card(
      r.next.name || 'Big job',
      P.body(r.stock.length + ' pots packed · Helper included') +
        button('walk', 'Leave for the job', 'mustard'),
    )
  const modes = row(
    button('foot', 'Bhar', !r.mode || r.mode === 'foot' ? 'pick' : 'line') +
      (r.own.includes('van') ? button('van', 'Van', r.mode === 'van' ? 'pick' : 'line') : '') +
      (r.own.includes('shop') ? button('shop', 'Counter', r.mode === 'shop' ? 'pick' : 'line') : ''),
  )
  if (r.mode && r.mode !== 'foot')
    return card(
      'Ready for the day',
      modes +
        P.body(r.stock.length + ' pots · ' + n.reserve.length + ' on the rack') +
        button('walk', r.mode === 'shop' ? 'Open the counter' : 'Ride the van', 'mustard'),
    )
  return card(
    'Load the bhar',
    modes +
      P.body('Twelve places on each tray · ' + n.reserve.length + ' on the rack') +
      (['front', 'back'] as const)
        .map((side) =>
          row(
            P.title(side + ' · ' + b[side].length) +
              b[side].map((p) => P.spr(P.potS(p), 48, 36)).join('') +
              button('shift-' + side, 'Move one', 'line'),
          ),
        )
        .join('') +
      P.body('Lean ' + (imbalance(b) * BHAR.imbalance).toFixed(3) + ' rad') +
      row(button('balance', 'Balance') + button('walk', 'Walk your round', 'mustard')),
  )
}
