import { potPrice } from '../jobs/generator'
import { daysLeft, dues } from '../jobs/run'
import { Day, Kind } from '../jobs/types'
import { View } from '../render/view'
import type { Events } from '../sim/events'
import { Market, Receipt, chalk, code, stock, waiting } from '../sim/market'
import { Run, Walk, dist, nearest } from '../sim/street'
import { BHAR, BOARD, DAY, KIND, REASON, SEASONS, SERVE, STREET, WALK } from '../tuning'
import { GAME, money } from './game.js'
import * as P from './parts.js'
import { bangla } from './pixel.js'
import { text } from './text.en'
export const button = (act: string, label: string, kind = 'ink', ic = '') => P.btn(label, kind, ic, act)
export const row = (s: string) => '<div class="row g8">' + s + '</div>'
export const card = (head: string, html: string) =>
  '<section class="cover"><div class="p-paper card col g12"><span class="t-head">' +
  head +
  '</span>' +
  html +
  '</div></section>'
export const title = (resume: boolean, persist: boolean) =>
  P.ground('title') +
  '<section class="home">' +
  bangla(GAME.native, 20, 3) +
  '<h1 aria-label="Doi Pata">' +
  P.logo(8) +
  '</h1>' +
  P.title(text.tagline) +
  '<nav class="col g8">' +
  (resume ? button('resume', 'Resume', 'mustard', 'play') : '') +
  button('new', 'New run', resume ? 'ink' : 'mustard', resume ? '' : 'play') +
  button('runs', 'Past runs') +
  row(button('settings', 'Settings') + button('credits', 'Credits')) +
  '</nav>' +
  (!persist ? P.body(text.noSave, 'must') : '') +
  '<div class="credit mut">© OpenStreetMap contributors</div></section>'
export function setup(who: string, season: string, seed: string) {
  return (
    P.ground('title') +
    card(
      'New run',
      P.body(text.intro) +
        row(
          ['m', 'f']
            .map(
              (v, i) =>
                '<button class="choice col g4 p-' +
                (who === v ? 'pick' : 'line') +
                '" data-act="who-' +
                v +
                '">' +
                P.spr('who_doiwal' + (i ? 'i' : 'a'), 116, 120) +
                P.title(i ? 'Cotton sari' : 'Lungi, gamcha') +
                '</button>',
            )
            .join(''),
        ) +
        P.title('First month', 'teal') +
        row(
          SEASONS.map((s, i) =>
            button(
              'season-' + s,
              s[0].toUpperCase() + s.slice(1),
              season === s ? 'pick' : 'line',
              ['fog', 'star', 'sun', 'rain'][i],
            ),
          ).join(''),
        ) +
        row(
          button('seed', seed, 'slot', 'reload') +
            button('title', 'Back', 'line') +
            button('start', 'Light the first fire', 'mustard', 'play'),
        ),
    )
  )
}
export const pause = (day: boolean) =>
  card(
    'Paused',
    P.body(
      day
        ? 'WASD to walk · Shift to lean · Space to steady · E to set down or lift'
        : 'Space to tend · E to take off · F for heat · Hold G to fan',
    ) +
      row(
        (day ? button('close', 'Count the tin') : '') +
          button('settings', 'Settings') +
          button('title', 'Title') +
          button('play', 'Back to play', 'mustard', 'play'),
      ),
  )
export function hud(r: Run, m: Walk, v: View, s: Market, _day: Day, fx: Events, reserve: number) {
  const p = r.pose,
    d = nearest(p, v.w.town.districts),
    b = m.bhar,
    small = innerWidth <= 1120 || innerHeight < 550
  const clock = time(r.hour + s.sec / DAY.hourS),
    today = r.today.sales + r.today.tips,
    month = { have: r.money, due: dues(r) + r.account, left: daysLeft(r), low: false },
    streak = r.streak.toFixed(2)
  const sign = small
    ? P.phoneHud({
        name: d.name,
        native: d.bn,
        line: d.name + ' · ' + clock,
        today,
        streak,
        month: month.have / month.due,
      }).replace(P.mark, '')
    : P.place(d.name, clock + ' · ' + nearest(p, v.w.town.pitches).name, d.bn) +
      P.tin({ today, streak, month })
  const controls =
    button('escape', 'Pause') +
    button('c', 'Slate · C') +
    (r.plan.far ? '' : button('chart', 'Map · M')) +
    (r.mode === 'shop'
      ? button('close', 'Close shop')
      : button(
          'e',
          (m.down ? 'Lift' : 'Set down') + (m.wait ? ' ' + Math.ceil(m.wait) + 's' : '  E'),
          m.wait ? 'slot' : 'paper',
        ))
  let tags = ''
  const warning = fx.dog
    ? 'Dog · Space to shoo'
    : fx.crows
      ? 'Crows · Cover the pots'
      : fx.round
        ? 'Cover the pots · Committee round'
        : fx.atGate >= 0 && (fx.gate || fx.warning)
          ? fx.gate
            ? 'Rail gate down'
            : 'Gate in ' + Math.ceil(fx.warning) + 's'
          : fx.gustS >= STREET.gustS - 3
            ? 'Gust · Steady'
            : fx.rival
              ? 'Factory cups nearby · Offer tastes'
              : fx.dug
                ? 'Roadworks'
                : fx.wet
                  ? 'Rain'
                  : ''
  if (warning) tags += P.tag(P.body(warning, 'must'), 'left:50%;top:25%;transform:translateX(-50%)')
  for (const h of v.near) {
    const len = dist(h, p)
    if (!h.hit && !m.down && len < WALK.warningM)
      tags += P.tag(
        P.body(
          (h.type === 'breaker' ? 'Breaker' : 'Pothole') +
            ' · ' +
            Math.min(3, Math.ceil(len / BHAR.mps)) +
            's',
          'red',
        ),
        v.project(h, 0.5),
      )
  }
  if (s.lineS > 0)
    tags += P.tag(P.body(s.line), 'left:50%;top:32%;transform:translateX(-50%);white-space:nowrap')
  for (const car of v.traffic.cars)
    if (car.eta > 0 && car.eta <= 3 && !m.down)
      tags += P.tag(
        P.body(car.model.split('_')[0] + ' · ' + Math.ceil(car.eta) + 's', 'red'),
        v.project(car, 2.6),
      )
  let strip = ''
  const order = r.plan.order
  if (m.down) {
    const list = stock(r),
      c = s.queue.find(waiting)
    strip =
      '<div class="strip p-ink row g4">' +
      list
        .map(
          ({ p, n }, i) =>
            '<button class="col choice ' +
            (s.choice === code(p) ? 'p-pick' : '') +
            '" data-act="' +
            (i + 1) +
            '">' +
            P.spr(P.potS(p), 48, 34) +
            P.body(i + 1 + ' · ' + p.kind) +
            P.body(n + ' ' + p.size) +
            '<i style="height:6px;width:44px;background:' +
            P.STATE[p.state as keyof typeof P.STATE][0] +
            '"></i></button>',
        )
        .join('') +
      (!list.length ? button('close', 'Sold out · Count the tin', 'mustard') : '') +
      '</div>'
    const buyers = s.queue.filter(waiting)
    if (buyers.length)
      tags +=
        '<div class="orders row g4">' +
        buyers
          .map(
            (q) =>
              '<div data-act="buyer-' +
              q.id +
              '">' +
              P.want(
                q,
                q.wait / q.patienceS,
                'position:relative',
                q.n,
                P.body(q.status === 'unsure' ? 'Taste?' : q.kind + ' ' + q.size),
              ) +
              '</div>',
          )
          .join('') +
        '</div>'
    if (c)
      strip +=
        '<div class="service row g4">' +
        button('t', 'Taste · T') +
        button('enter', s.busy > 0 ? 'Serving…' : 'Hand over · Enter', 'mustard') +
        '</div>'
    else if (r.stock.length)
      strip += '<div class="service p-ink row">' + P.body('Waiting for customers') + '</div>'
  }
  if (m.down && r.helper)
    strip += '<div class="abs" style="right:24px;top:34%">' + button('h', 'Helper · H') + '</div>'
  if (order && !order.done)
    strip +=
      '<div class="order row g4 p-ink">' +
      P.body(r.today.order + '/' + order.n + ' ' + order.kind + ' ' + order.size + ' by ' + time(order.by)) +
      (m.down && s.district === r.plan.district ? button('deliver', 'Count one', 'mustard') : '') +
      '</div>'
  if (s.tie) {
    const t = s.tie
    strip += card(
      'Tie for the road',
      P.body('Press Space as the marker crosses each knot.') +
        '<div class="tie">' +
        [1, 2, 3]
          .map(
            (i) => '<i class="' + (t.marks.includes(i) ? 'hit' : '') + '" style="left:' + i * 25 + '%"></i>',
          )
          .join('') +
        '<b style="left:' +
        (t.elapsed / SERVE.tieS) * 100 +
        '%"></b></div>' +
        button(' ', 'Tie · Space', 'mustard'),
    )
  }
  return (
    tags +
    sign +
    strip +
    P.needs({ shoulders: r.shoulders / 100, beej: r.beej.strength, line: r.beej.line }) +
    (m.down
      ? ''
      : '<div data-act="chart-map">' +
        P.mini(p.x, p.z) +
        '</div>' +
        (r.mode === 'van'
          ? P.tag(P.body('Van · ' + r.stock.length + ' pots'), 'bottom:32px;left:44%')
          : P.bharGauge({
              front: { n: b.front.length },
              back: { n: b.back.length },
              sway: b.a,
              limit: BHAR.limit,
              steady: m.steady,
            }))) +
    '<div class="tools row g4">' +
    controls +
    '</div><div class="pads">' +
    (reserve && dist(p, v.w.town.home) < 10 ? button('restock', 'Rack · ' + reserve) : '') +
    (!m.down
      ? button(' ', 'Steady · Space', m.steady ? 'mint' : 'ink')
      : button('cover-pots', fx.covered ? 'Uncover' : 'Cover') + button('cha', 'Cha · 10 Tk')) +
    '</div>'
  )
}
export const time = (h: number) =>
  String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0')
export const line = (a: string, b: number) => row(P.body(a, 'mutp') + money(b))
export function slate(r: Run, s: Market, d: Day) {
  const labels = {
    rain: 'Rain cover',
    festival: 'Celebration',
    travel: 'Travellers',
    lastFew: 'Last pots',
    oldBeej: 'Beej line',
    firm: 'Firm doi',
    alone: 'Only seller',
  }
  const why = chalk(
    r,
    d,
    s,
    r.stock.find((p) => p.state === 'firm'),
  )
  return card(
    'Price slate',
    P.body('Price per sora · Click − or + to change a chalk mark') +
      (['shada', 'lal', 'tok'] as Kind[])
        .map((k) =>
          row(
            P.spr('item_c_sora_' + k, 48, 36) +
              P.title(P.KINDS[k]) +
              button('less-' + k, '−', 'line') +
              P.goalBar((r.board[k] + 1) / 6, 6, 12) +
              button('more-' + k, '+', 'line') +
              money(Math.round(KIND[k].price * BOARD[r.board[k]])),
          ),
        )
        .join('') +
      P.body(
        why.why.map((k) => labels[k] + ' +' + Math.round(REASON[k] * 100) + '%').join(' · ') ||
          'Usual prices today',
        'teal',
      ) +
      P.body(
        stock(r)
          .map(
            (g) =>
              g.p.kind + ' ' + g.p.size + ' ' + Math.round(potPrice(g.p) * BOARD[r.board[g.p.kind]]) + ' Tk',
          )
          .join(' · '),
      ) +
      button('c', 'Done', 'mustard'),
  )
}
export function closeCard(r: Run, t: Receipt) {
  return card(
    'Counting the tin · Day ' + r.day,
    line(t.today.pots + (t.today.pots === 1 ? ' pot sold' : ' pots sold'), t.today.sales) +
      line('Tips', t.today.tips) +
      line('Spent', t.today.spent) +
      line('Milk on account', t.today.milk) +
      P.rule +
      line('Earned today', t.profit) +
      line('In your pocket', r.money) +
      P.body(t.today.walked + ' walked away · ' + t.today.lost + ' pots lost') +
      row(button('share', 'Save PNG') + button('next', t.month ? 'Month account' : 'Tea stall', 'mustard')),
  )
}
export const ended = (r: Run) =>
  card(
    'The last round',
    P.body('Three months came up short. Kamal has stopped bringing milk.') +
      line('Earned over ' + r.day + ' days', r.earned) +
      row(
        button('title', 'Title') +
          button('export', 'Export') +
          button('share', 'Save PNG') +
          button('again', 'Same seed again', 'mustard'),
      ),
  )
export const past = (l: Record<string, any>[]) =>
  card(
    'Past runs',
    P.body(
      'The best 50 runs in this browser. Safari may clear saved data after seven days of browser use away. Export a backup. Import adds finished runs only.',
    ) +
      row(button('title', 'Back') + button('import', 'Import') + button('export', 'Export', 'mustard')) +
      (l.length
        ? l
            .map((a, i) =>
              line(
                i +
                  1 +
                  '. ' +
                  String(a.seed)
                    .replace(/[^\w-]/g, '')
                    .slice(0, 36) +
                  ' · ' +
                  Number(a.days) +
                  ' days',
                Number(a.score),
              ),
            )
            .join('')
        : P.body('Finish a run to see it here.')),
  )
