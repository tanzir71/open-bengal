// From reference/ui screens 05 and 06, needs from places/dhaka/src/ui/hud.ts and stable controls from places/sky/src/ui/parts.ts.
import type { Journey } from '../road/journey'
import { dayAndTime } from '../life/roles'
import { bangla, bar } from './pixel'
import { crossingCard, signs } from './crossings'
import { cargo, encounter } from './work'
import { truckHud } from './trucks'
import { GAME } from './game'
import { btn, title, body, panel, wrap, spr, glyph } from './parts'
import { RIDES, TRAVEL as T } from '../road/tuning'
import type { Plan } from '../road/rides'
import './travel.css'
export const clock = (t: number) => dayAndTime(t).split(' · ')[1]
export function travelUI(j: Journey, hud: HTMLElement) {
  const drawn = new Map<string, string>()
  let options: Plan[] = [],
    last = '',
    next = 0
  const name = (id: string) => j.net.by[id].en
  const roadOptions = (to?: string) => {
    options = j.routes(to)
    return options
      .map((p, i) => {
        const l = p.legs[0],
          end = p.legs.at(-1)!.to
        const line =
          p.legs.map((l) => RIDES[l.ride.kind].en).join(' → ') +
          (l.ride.key.includes(':through:') ? ' · Through booking' : '')
        return `<button class="fare row g12 p-paper" data-act="buy:${i}">${spr(l.ride.kind === 'coach' ? 'v_bus_red' : 'v_bus_green')}
      <span class="col g4">${title(clock(l.leave) + ' · ' + name(end))}${body(line + ' · ' + Math.round(j.net.km(j.here.id, end)) + ' km', 'mutp')}
      ${body((p.legs.length > 1 ? 'Change at ' + name(l.to) + ' · ' : '') + 'Arrive ' + clock(p.arrive), 'teal')}</span>${title('Tk ' + p.tk)}</button>`
      })
      .join('')
  }
  function terminal(to = '') {
    const stops = j.net.stops.filter((s) => s.id !== j.s.stop).sort((a, b) => a.en.localeCompare(b.en))
    const list = stops.map((s) => `<option value="${s.id}" ${s.id === to ? 'selected' : ''}>${s.en}</option>`).join('')
    return panel(
      'ink',
      wrap(title(j.here.en + ' · ' + clock(j.s.t), 'must') + title('Tk ' + j.life.purse.Tk), 'sp') +
        `<select aria-label="Destination" class="t-title" id="destination"><option value="">Leaving soon</option>${list}</select>` +
        (roadOptions(to) || body('No departures in the next 12 hours. Choose a destination or wait.')) +
        wrap(btn('wait', 'Wait an hour') + btn('back', 'Walk away')),
      'col g8 board',
    )
  }
  function map(to: string) {
    if (j.ticket || !to || to === j.s.stop) return ''
    return title('Go by coach or local bus', 'must') + roadOptions(to)
  }
  function buy(i: number) {
    return options[i] && j.buy(options[i])
  }
  function controls() {
    if (j.s.roadside)
      return wrap(
        btn('down', 'Climb back on', 'mustard', 'truck') + btn('photo', 'Photo') + btn('pause', 'Pause'),
        'actions',
      )
    if (j.s.crossing)
      return wrap(
        (j.s.crossing === 'ferry' ? btn('sleep', 'Rest', 'ink', 'moon') : '') + btn('pause', 'Pause'),
        'actions',
      )
    const a = j.ticket
      ? btn('down', j.s.down ? 'Stay aboard' : 'Get down', 'ink', 'pin')
      : btn('board', 'Departures', j.doors.length ? 'ink' : 'mustard', 'ticket')
    const truck = j.s.truck
    return wrap(
      a +
        btn('work', 'Work', 'ink', 'bag') +
        (!truck && !j.ticket ? btn('truck', 'Truck', 'ink', 'truck') : '') +
        (truck?.mode === 'driver'
          ? ''
          : btn(
              'sleep',
              j.s.sleep ? 'Wake up' : j.s.dwell ? 'Leave now' : j.ticket ? 'Sleep' : 'Rest',
              'ink',
              'moon',
            )) +
        (!j.moving
          ? btn('food', 'Tea · Tk ' + T.foodTk, 'ink', 'food') + btn('water', 'Water · Tk ' + T.waterTk, 'ink', 'water')
          : truck?.mode === 'sacks'
            ? ''
            : btn('look', 'Look', 'ink', 'map')) +
        btn('photo', 'Photo') +
        btn('pause', 'Pause', 'ink', 'pause'),
      'actions',
    )
  }
  function update(t: number, force = false) {
    if (!force && t < next) return
    next = t + 250
    const s = j.s,
      r = j.ride,
      c = j.life.purse
    const key = [s.stop, s.roadside, s.crossing, j.ticket?.ride.key, s.down, s.sleep, !!s.dwell].join()
    if (force || last !== key) {
      last = key
      drawn.clear()
      hud.innerHTML =
        panel(
          'ink',
          wrap(bangla(j.here.bn, 14) + title(j.here.en, 'must')) + '<span id="time" class="t-body"></span>',
          'col g6 sign',
        ) +
        '<div id="doors" class="row g6 wrap"></div><div id="event"></div><div id="truck" class="p-ink col g6"></div><div id="trip"></div><div id="needs" class="p-ink col g4"></div>' +
        controls()
    }
    const set = (id: string, html: string) => {
      if (drawn.get(id) === html) return
      drawn.set(id, html)
      hud.querySelector('#' + id)!.innerHTML = html
    }
    set('doors', s.roadside ? '' : signs(j))
    set('event', s.roadside ? '' : j.s.crossing ? crossingCard(j) : encounter(j))
    set('truck', s.roadside ? '' : truckHud(j))
    set('time', dayAndTime(s.t) + ' · Tk ' + c.Tk)
    set(
      'needs',
      s.needs
        .map(
          (v, i) =>
            `<span class="row g8" aria-label="${GAME.meters[i][0]}">${glyph(GAME.meters[i][0])}${bar(v, GAME.meters[i][1], 8)}</span>`,
        )
        .join(''),
    )
    if (j.ticket && !s.roadside && !s.crossing) {
      const left = Math.max(0, r.km - r.d / 100)
      set(
        'trip',
        panel(
          'paper',
          title(
            (s.dwell ? 'At ' + j.here.en : 'To ' + name(r.to)) +
              ' · ' +
              (s.dwell ? Math.ceil(s.dwell) + ' min' : Math.ceil(left) + ' km'),
          ) +
            body(
              j.where +
                ' · ' +
                clock(s.t + Math.max(0, j.s.tickets.at(-1)!.arrive - s.t)) +
                ' · ' +
                Math.round(r.v * 0.6) +
                ' km/h',
              'mutp',
            ) +
            bar(s.dwell ? 1 : r.d / (r.km * 100), '#1e7a78', 18, 10, 6).replaceAll('#E2502F', '#1e7a78') +
            cargo(j),
          'col g4',
        ),
      )
    } else set('trip', '')
    hud.classList.toggle('tired', s.needs.includes(0))
  }
  return { terminal, map, buy, update }
}
