import { Day, Plan, Run } from '../jobs/types'
import { fare } from '../sim/events'
import { Receipt } from '../sim/market'
import { HELPER, UPGRADES } from '../tuning'
import { Town } from '../world'
import { money } from './game.js'
import { body, rule, spr, title } from './parts.js'
import { button, card, line, row, time } from './screens'
const parts = {
  bell: ['Hawker’s bell', 'hand_bell'],
  sacks: ['Two sacks', 'jute_sack'],
  lactometer: ['Milk float', 'lactometer'],
  umbrella: ['Umbrella', 'umbrella_black'],
  potter: ['Potter’s clay', 'sora_stack'],
  chula: ['Second chula', 'chula'],
  icebox: ['Ice box', 'ice_box'],
  van: ['Pedal van', 'doi_van'],
  shop: ['Counter', 'doi_shop'],
}
export function bazar(r: Run) {
  return card(
    'The bazar',
    row(money(r.money) + button('back', 'Back to the board', 'mustard')) +
      Object.entries(UPGRADES)
        .sort((a, b) => a[1].cost - b[1].cost)
        .map(([id, u]) => {
          const [label, pic] = parts[id as keyof typeof parts],
            owned = r.own.includes(id)
          return (
            '<button class="row g8 p-' +
            (owned ? 'mint' : 'line') +
            '" data-act="buy-' +
            id +
            '">' +
            spr('item_c_' + pic, 58, 52) +
            '<span class="col g4" style="flex:1;text-align:left">' +
            title(label) +
            body(u.does) +
            '</span>' +
            (owned ? title('Yours') : money(u.cost)) +
            '</button>'
          )
        })
        .join(''),
  )
}
const twists: Record<string, string> = {
  exam: 'Exam week',
  haat: 'Haat day',
  trains: 'Extra trains',
  coaches: 'Extra coaches',
  wedding: 'A wedding',
  watered: 'Milk to check',
  shortmilk: 'Short milk',
  potsdear: 'Dear pots',
  rival: 'Factory cups',
  round: 'Committee round',
  dogs: 'Street dog',
  crows: 'Crows',
  dug: 'Roadworks',
}
export function board(t: Town, r: Run, d: Day, plans: Plan[], choice: number) {
  const district = (id: string) => t.districts.find((p) => p.id === id)?.name ?? id
  return card(
    'Tomorrow at the tea stall',
    row(
      title('Day ' + (r.day + 1) + ' · ' + (d.ramadan ? 'Ramadan' : d.season) + ' · ' + d.sky) +
        money(r.money),
    ) +
      body(
        d.on
          .filter((o) => o.id !== 'watered' || r.own.includes('lactometer'))
          .map((o) => twists[o.id] + (o.at ? ' at ' + district(o.at) : ''))
          .join(' · ') || 'A quiet day in town',
        'teal',
      ) +
      plans
        .map(
          (p, i) =>
            '<button class="row g8 p-' +
            (i === choice ? 'pick' : 'line') +
            '" style="padding:4px 8px;text-align:left" data-act="' +
            (i + 1) +
            '">' +
            spr(i ? 'item_c_tea_stall' : 'item_c_bhar_loaded', 56, 48) +
            '<span class="col g4" style="flex:1">' +
            title(i + 1 + ' · ' + (p.name || (!i ? 'Your own round' : 'Busy in ' + district(p.district)))) +
            body(
              time(p.hours[0]) +
                '–' +
                time(p.hours[1]) +
                ' · ' +
                p.batch.litres +
                ' L · ' +
                (p.order
                  ? p.order.n + ' ' + p.order.kind + ' ' + p.order.size + ' by ' + time(p.order.by) + ' · '
                  : '') +
                (p.far ? p.far : p.route.map((q) => t.pitches[q].name).join(' → ') || district(p.district)),
            ) +
            '</span>' +
            money(p.est.take) +
            '</button>',
        )
        .join('') +
      body('Estimates after ingredients. The whole town stays open.') +
      row(
        button('bazar', 'Bazar') +
          button(
            'hire',
            r.helper ? 'Helper hired' : 'Helper · ' + HELPER.wage + ' Tk',
            r.helper ? 'pick' : 'line',
          ) +
          button('beej', 'Buy beej · 120 Tk', 'line'),
      ) +
      row(
        button('escape', 'Pause') +
          button('own-way', 'My own way', 'line') +
          button('take', 'Take this plan', 'mustard'),
      ),
  )
}
export function monthCard(r: Run, t: Receipt) {
  const b = t.month!
  return card(
    'Month ' + Math.ceil(r.day / 8),
    line('Milk account', b.milk) +
      line('Rent and home', b.rent) +
      line('Total due', b.due) +
      rule +
      (b.ok ? line('Sent home', b.home || 0) : line('Short', b.short)) +
      line('In the tin', r.money) +
      body(
        b.ok
          ? 'Kamal will bring milk again tomorrow.'
          : r.marks
            ? 'Kamal will carry the balance. ' + r.marks + ' more short months will end the run.'
            : 'Kamal has closed the account.',
        b.ok ? 'teal' : 'red',
      ) +
      button('next', r.over ? 'See the run' : 'Tea stall', 'mustard'),
  )
}
export function chart(t: Town, r: Run, id: number) {
  const p = t.pitches[id],
    q = r.pose,
    f = fare(t, q, id)
  const pin = (x: number, z: number) => 'left:' + (x + 490) / 7.8 + '%;top:' + (z + 410) / 8.2 + '%'
  return card(
    'Town chart',
    '<div class="row g12 maprow"><div class="map"><img class="px" width="390" height="410" src="./img/chart_4m.png">' +
      t.pitches
        .map(
          (a) =>
            '<button aria-label="' +
            a.name +
            '" class="pin ' +
            (a.id === id ? 'chosen' : '') +
            '" style="' +
            pin(a.x, a.z) +
            '" data-act="pin-' +
            a.id +
            '"></button>',
        )
        .join('') +
      '<i class="pin here" style="' +
      pin(q.x, q.z) +
      '"></i></div><div class="col g8 mapkey">' +
      title(p.name) +
      body(t.districts.find((a) => a.id === p.district)?.name + ' · ' + f.metres + ' m') +
      row(button('prev', '‹', 'line') + button('next', '›', 'line')) +
      '<select aria-label="Place">' +
      t.pitches
        .map(
          (a) =>
            '<option value="' + a.id + '" ' + (a.id === id ? 'selected' : '') + '>' + a.name + '</option>',
        )
        .join('') +
      '</select>' +
      button('ride', 'Rickshaw · ' + f.cost + ' Tk', 'mustard') +
      button('m', 'Back') +
      body('Red marks your position. Select a dot to see the fare. Map © OpenStreetMap contributors.') +
      '</div></div>',
  )
}
