// From reference/ui/screens.js 09 and 10, using live driver histories and gap timing.
import { driver, offers, mount, type Mode } from '../road/truck'
import type { Journey } from '../road/journey'
import { DRIVE, TRUST } from '../road/tuning'
import { body, btn, title, panel, wrap, spr } from './parts'
import { bar, C } from './pixel'
import { clock } from './travel'
export function truckUI(j: Journey) {
  let list: ReturnType<typeof offers> = []
  function screen(to?: string) {
    list = offers(j, to)
    return panel(
      'ink',
      title('At the tea stall · ' + j.here.en, 'must') +
        body(
          'Help for a meal, pay to rest on the sacks or drive after three trips. Dhaka trucks run from 22:00 to 06:00.',
        ) +
        list
          .map(({ p, d, id, load }) => {
            const trust = j.s.trust[id],
              dest = j.net.by[p.legs[0].to]
            const a = 'mount:' + id + '-'
            return panel(
              'paper',
              wrap(
                spr('v_truck') +
                  `<span class="col g4">${title(d.name + ', ' + d.age + ' · ' + dest.en)}${body(load + ' · ' + clock(p.legs[0].leave), 'mutp')}${body('Trust ' + trust.toFixed(1) + ' / ' + TRUST.wheelAt, 'teal')}</span>`,
              ) +
                wrap(
                  btn(a + 'helper', 'Help', 'teal') +
                    btn(a + 'sacks', 'Sacks · Tk ' + p.tk) +
                    (trust >= TRUST.wheelAt ? btn(a + 'driver', 'Drive', 'mustard') : ''),
                ),
            )
          })
          .join('') +
        (list.length ? '' : body('No trucks due today.')) +
        btn('back', 'Walk away'),
      'col g8 textcard',
    )
  }
  function take(v: string) {
    const [n, m] = v.split('-'),
      o = list.find((x) => x.id === Number(n))
    return o && mount(j, o.p, o.id, o.load, m as Mode)
  }
  return { screen, take }
}
export function truckHud(j: Journey) {
  const { truck: t, event: e, elapsed } = j.s
  if (!t || t.mode === 'sacks') return ''
  const gap = e?.kind === 'gap'
  const prompt = gap
    ? elapsed / e.secs < DRIVE.gapShare
      ? 'Clear now'
      : 'Hold back'
    : e?.kind === 'rain'
      ? 'Cover the load'
      : e?.kind === 'shift'
        ? 'Load shifting'
        : t.load
  return (
    title(driver(t.id).name + ' · ' + prompt, 'must') +
    bar(gap ? elapsed / e.secs : t.ropes, gap ? C.mustard : C.mint, 14) +
    body('Ropes ' + Math.round(t.ropes * 100) + '% · Load ' + Math.round(t.whole * 100) + '%') +
    wrap(
      (gap && t.mode === 'helper' ? btn('hold', 'A Hold') + btn('wave', 'D Go', 'mustard') : '') +
        btn('ropes', 'R Tighten') +
        (t.mode === 'driver' ? btn('horn', 'H Horn') : ''),
    )
  )
}
