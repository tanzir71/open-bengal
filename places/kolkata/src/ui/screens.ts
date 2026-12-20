import { route } from '../world/path'
import { runningFare } from '../sim/game'
import { tops, spr } from './parts.js'
import { UPGRADES } from '../tuning'
import { reasons } from '../jobs/generator'
import { edge } from '../sim/events'
import { weather, REASON } from '../tuning'
import { BIG } from '../jobs/generator'
import { HELPER } from '../tuning'
import { SEASONS, STOCK, BOARD, DISH } from '../tuning'
import { crowdAt } from '../jobs/generator'
import {
  place,
  keys,
  mini,
  panel,
  put,
  logo,
  till,
  stove,
  pantry,
  want,
  tawa,
  rule,
  title,
  body,
} from './parts.js'
import { GAME, money } from './game.js'
import { bangla } from './pixel.js'
import { text, events, whyText, dishName } from './text.en'
import { Game, dishes } from '../sim/game'
import { dist } from '../sim/street'
import type { View } from '../render/view'
import { goal, daysLeft, portions } from '../jobs/run'
import * as K from '../jobs/kitchen'
import { DAY, T } from '../tuning'
export const btn = (key: string, label: string, kind = 'paper') =>
  `<button data-act="${key}" class="btn p-${kind}">${label}</button>`
const main = (key: string, label: string) => btn(key, label, 'mustard')
const row = (a: string, b: string | number) => `<div class="row sp g12">${body(a, 'mutp')}${title(b)}</div>`
const card = (name: string, inside: string) =>
  panel('paper', [10, 14], `<h2 class="t-head">${name}</h2>` + rule + inside, 'col g8 card')
const wrap = (s: string) => `<div class="row g8 wrap">${s}</div>`
const amount = (v: number) => money(Math.round(v), 'title')
const clock = (h: number) => (h % 24) + ':00'
const pick = (key: string, label: string, on: boolean) => btn(key, label, on ? 'teal' : 'paper')
const adjust = (key: string, v: string, step = 1) =>
  wrap(btn(key + ':-' + step, '−', 'ink') + title(v) + btn(key + ':' + step, '+', 'ink'))
function planning(g: Game) {
  const s = g.state,
    r = s?.run as Game['run'],
    w = g.w.city,
    district = (id: string) => w.districts.find((d) => d.id === id)!.name
  const page = g.page
  if (page === 'workshop')
    return card(
      'Workshop',
      row('In the tin', amount(r.money)) +
        Object.entries(UPGRADES)
          .sort((a, b) => a[1].cost - b[1].cost)
          .map(
            ([id, u]) =>
              `<div class="row sp g12">${body(u.does)}${r.own.includes(id) ? title('Fitted', 'teal') : r.money >= u.cost ? btn('part:' + id, 'Fit · ' + u.cost, 'ink') : amount(u.cost)}</div>`,
          )
          .join('') +
        rule +
        main('next', 'Next day'),
    )
  if (page === 'setup')
    return card(
      'New run',
      title('Choose your spot') +
        wrap(w.districts.map((d, i) => pick('home:' + i * 4, d.name, i * 4 === g.newHome)).join('')) +
        rule +
        title('First season') +
        wrap(SEASONS.map((a) => pick('season:' + a, a, g.newSeason === a)).join('')) +
        wrap(
          ['vendor', 'vendor_woman']
            .map((a, i) => pick('who:' + a, i ? 'Cotton sari' : 'Lungi and gamcha', g.who === a))
            .join(''),
        ) +
        wrap(main('begin', 'Morning board') + btn('title', 'Back')),
    )
  if (page === 'chart') {
    const p = g.at,
      ride =
        s.from === 'play' && !s.ride && !g.open && dist(p, g.cart) > T.pitchRangeM
          ? runningFare(g.roadDistance(route(g.w, g.cart, p)))
          : 0
    return `<div class="row g8 chart"><div class="city">${w.pitches.map((a) => `<button aria-label="${a.name}" class="pin ${a.id === p.id ? 'selected' : ''}" data-act="site:${a.id}" style="left:${(100 * (a.x + 400)) / 890}%;top:${(100 * (a.z + 790)) / 1870}%"></button>`).join('')}</div>${card(
      'City chart',
      wrap(w.districts.map((d, i) => pick('site:' + 4 * i, d.name, d.id === p.district)).join('')) +
        rule +
        wrap(
          w.pitches
            .filter((a) => a.district === p.district)
            .map((a) => pick('site:' + a.id, a.name, a.id === p.id))
            .join(''),
        ) +
        row(p.name, g.metres + ' m from home') +
        row('Name here', (r.name[p.district] ?? 1).toFixed(2) + ' / 5') +
        (g.metres ? row('Van fare', amount(g.fare)) : '') +
        wrap(
          (ride && r.money >= ride ? btn('taxi', 'Ride · ' + ride, 'ink') : '') +
            (s.from === 'title' ? '' : main('choose', s.from === 'play' ? 'Set destination' : 'Plan here')) +
            btn('back', 'Back'),
        ),
    )}</div>`
  }
  if (page === 'board') {
    const p = g.plan
    const choices = s.plans
      .map(
        (a, i) =>
          `<button data-act="plan:${i}" class="choice p-${i === s.selection ? 'teal' : 'line'} col g4">${title((a.big ? BIG[a.type].name : ['Calm', 'Fair', 'Bold', 'Your plan'][i]) + ' · ' + district(a.district))}<span class="row g8">${body(w.pitches[a.pitch].name + ' · ' + a.hours.map(clock).join(' – '))}${body('Est.')}${amount(a.est!.take)}</span></button>`,
      )
      .join('')
    return card(
      'Where today?',
      row('Month ' + (s.day.month + 1) + ' · Day ' + (s.day.inMonth + 1), s.day.season + ' · ' + s.day.sky) +
        row('Tin · ' + daysLeft(r) + ' days left', amount(r.money) + body(' of ') + amount(goal(r))) +
        body(
          s.day.on
            .filter((o) => o.id !== 'round' || g.roundEnabled)
            .map(
              (o) =>
                events[o.id] + (o.at ? ' · ' + district(o.at) : '') + (o.hour ? ' · ' + clock(o.hour) : ''),
            )
            .join(' / '),
          'mutp',
        ) +
        '<div class="plans col g4">' +
        choices +
        '</div>' +
        (p.big
          ? body(
              'Helper included · ' +
                (p.order
                  ? p.order.n + ' × ' + dishName[p.order.dish] + ' by ' + clock(p.order.by)
                  : 'Crowd ×' + p.crowd),
            )
          : r.best
            ? pick('hire', 'Hire helper · ' + HELPER.wage, s.hire)
            : '') +
        wrap(adjust('hours:0', clock(p.hours[0])) + body('to') + adjust('hours:1', clock(p.hours[1]))) +
        row('From home', g.metres + ' m') +
        wrap(main('market', 'Morning market') + btn('chart', 'City chart') + btn('title', 'Save and quit')),
    )
  }
  if (page === 'market') {
    const lines = Object.keys(STOCK)
      .map(
        (i) =>
          `<div class="row sp g8">${body(i + ' · ' + Math.floor(r.stock[i]) + ' left')}${adjust('stock:' + i, '' + s.basket[i], i === 'veg' ? 5 : 1)}${amount(g.priceOf(i))}</div>`,
      )
      .join('')

    return card(
      'Morning market',
      row('In the tin', amount(r.money)) +
        '<div class="basket col g4">' +
        lines +
        '</div>' +
        wrap(pick('gas', 'Refill gas', s.refill) + amount(g.gasCost) + body(Math.floor(r.gas) + '% left')) +
        rule +
        row('Total before travel', amount(g.total)) +
        wrap(
          (g.total + g.reserve > r.money
            ? main('fit', 'Fit to budget')
            : g.metres > 700
              ? main('van', 'Van · ' + g.fare)
              : main('push', g.metres ? 'Push ' + g.metres + ' m' : 'Go to your spot')) +
            (g.metres > 0 && g.metres <= 700 && g.wage + g.fare <= r.money
              ? g.total + g.wage + g.fare <= r.money
                ? btn('van', 'Van · ' + g.fare)
                : btn('fare', 'Save for van')
              : '') +
            btn('board', 'Back'),
        ),
    )
  }
  if (page === 'prices') {
    const lines = dishes
      .map(
        (d, i) =>
          `<div class="row sp g8">${title(dishName[d], s.price === i ? 'teal' : '')}${adjust('price:' + i, '' + Math.round(DISH[d].price * BOARD[r.board[d]]))}${btn('rub:' + d, s.off.includes(d) ? 'Restore' : 'Rub off') + (g.helper && g.quote(d) <= r.money ? btn('send:' + d, '+10 · ' + g.quote(d), 'ink') : '')}</div>`,
      )
      .join('')
    const why = reasons(s.day, r, r.plan.district, r.hour, portions(r, dishes[s.price]), r.plan)
    return card(
      'Price board',
      lines +
        rule +
        (why.why.length
          ? why.why.map((w) => row(whyText[w], '+' + Math.round(REASON[w] * 100) + '%')).join('') +
            row('Price room', '+' + Math.round(why.total * 100) + '%')
          : body('No reason to pay more right now.')) +
        body('W S to choose · A D to change the price') +
        main('q', 'Back to the cart') +
        (g.helper && g.gasCost && g.gasCost <= r.money ? btn('refill', 'Send for gas · ' + g.gasCost) : ''),
    )
  }
  if (page === 'low') {
    const d = s.low
    return card(
      'Running out',
      title(portions(r, d) + ' left · ' + dishName[d]) +
        (g.helper && r.money >= g.quote(d)
          ? btn('send:' + d, 'Send for 10 · ' + g.quote(d) + ' · 40 s', 'teal')
          : '') +
        wrap(main('raise', 'Mark up') + btn('rub:' + d, 'Rub off') + btn('q', 'Keep price')),
    )
  }
  if (page === 'late')
    return card(
      clock(r.hour) + ' · Stay on?',
      row('People this hour', Math.round(crowdAt(s.day, r.plan.district, r.hour))) +
        row('Gas left', Math.floor(r.gas) + '%') +
        row('Legs', Math.floor(r.legs)) +
        wrap(main('e', 'One more hour') + btn('close', 'Close up')),
    )
  if (page === 'month') {
    const m = s.receipt!.month!
    return card(
      m.ok ? 'Month paid' : 'A short month',
      row('Goal', amount(m.due)) +
        row('Earned', amount(m.earned)) +
        row(m.ok ? 'Left over' : 'Short', amount(m.ok ? m.spare : m.short)) +
        row('Marks left', r.marks) +
        (r.over
          ? main('end', 'Count the run')
          : wrap(main('next', 'Next month') + btn('workshop', 'Workshop'))),
    )
  }
  if (page === 'end')
    return card(
      'Garam Tawa',
      money(r.earned, 'head') +
        row('Months paid', r.stats.months) +
        row('Plates sold', r.stats.plates) +
        row('Perfect plates', r.stats.perfect) +
        row('Best streak', '×' + r.stats.bestStreak) +
        body('Seed ' + r.seed) +
        wrap(main('share', 'Save PNG') + btn('export', 'Export') + btn('title', 'Title screen')),
    )
  return ''
}
export function screen(g: Game) {
  const page = g.page,
    s = g.state
  if (page === 'credits')
    return card(
      'Credits',
      body('Garam Tawa · Tanzir Rahman') +
        body(
          'Streets, parks, water, rail and tram lines © OpenStreetMap contributors, under the Open Database Licence.',
        ) +
        '<a class="teal" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Map data and licence</a>' +
        body(
          'Jersey 10 and Jersey 15 by Sarah Cadigan-Fried. Anek Bangla by Ek Type. SIL Open Font License.',
        ) +
        body('Pixelarticons by Gerrit Halfmann and Three.js · MIT') +
        body(
          'Models, sprites and screens made for this game. Music and street sounds synthesised in the browser.',
        ) +
        body(
          'The streets are real, but shortened, and small lanes are left out. The people, the stalls and the yellow line round are invented. Prices are game prices.',
        ) +
        main('return', 'Back'),
    )
  if (page === 'settings') {
    const choices = {
      sound: 'Street sound',
      music: 'Music',
      stroll: 'Evening stroll',
      clear: 'Clear type',
      reduced: 'Reduced motion',
    }
    return card(
      'Settings',
      wrap(
        Object.entries(choices)
          .map(([k, v]) =>
            pick(
              'option:' + k,
              v + ' · ' + (g.opts[k as keyof typeof choices] ? 'On' : 'Off'),
              !!g.opts[k as keyof typeof choices],
            ),
          )
          .join(''),
      ) +
        body('Evening stroll doubles patience and gives you more time to cook.') +
        rule +
        title(g.remap ? 'Press a new key · Esc cancels' : 'Change keys') +
        wrap(
          ['w', 'a', 's', 'd', 'shift', ' ', 'e', '1', '2', '3', 'f', 'q', 't', 'c', 'x', 'm', 'v']
            .map((k) => {
              const key = Object.keys(g.opts.bindings).find((a) => g.opts.bindings[a] === k) ?? k
              return pick(
                'bind:' + k,
                key === ' ' ? 'Space' : key.replace(/[^a-z0-9]/gi, '').toUpperCase(),
                g.remap === k,
              )
            })
            .join(''),
        ) +
        wrap(main('return', 'Back') + btn('resetkeys', 'Reset keys')),
    )
  }
  if (page === 'title') {
    const last = g.saves.loadRun()
    return `<div class="titleSide col g20"><div class="must">${bangla(GAME.native, 20, innerHeight < 500 ? 2 : 3)}</div>
 <h1>${logo(Math.min(innerHeight < 500 ? 5 : 8, Math.floor((innerWidth - 64) / 54)))}</h1>
 <div class="col g8">${last ? main('resume', 'Resume · Day ' + (last.run.day + 1)) + btn('new', 'New run', 'ink') : main('new', 'New run')}
 ${btn('past', 'Past runs', 'ink') + btn('chart', 'City chart', 'ink') + btn('settings', 'Settings', 'ink') + btn('credits', 'Credits', 'ink')}</div>
 ${!g.saves.persistent || g.failed ? body('Storage unavailable. This game cannot save.', 'red') : ''}
 <a class="mut" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${GAME.credit}</a></div>`
  }
  if (page === 'replace')
    return card(
      'Start another run?',
      body('This replaces your current save.') + wrap(main('replace', 'Start') + btn('title', 'Back')),
    )
  if (page === 'past')
    return card(
      'Past runs',
      (g.saves
        .runs()
        .map((r, i) =>
          wrap(
            money(r.score) +
              body((Number(r.days) || 0) + ' days') +
              btn('replay:' + i, 'Replay this seed', 'ink'),
          ),
        )
        .join('') || body('Finished runs will appear here.')) +
        body(
          'Safari can clear local saves after seven days without a visit. Export to keep a copy. Imports add past runs only.',
        ) +
        body(g.importReport, 'teal') +
        wrap(btn('export', 'Export') + btn('import', 'Import') + btn('title', 'Back', 'ink')),
    )
  if (page === 'pause')
    return card(
      'Paused',
      row('Day ' + (s.run.day + 1), 'Tin ' + s.run.money) +
        body('1 Roll · 2 Chowmein · 3 Pav bhaji') +
        body('Space to start an order and cook on mint · F for flame · C for cha') +
        main('continue', 'Continue') +
        btn('round', 'Yellow line round · ' + (g.roundEnabled ? 'On' : 'Off'), 'ink') +
        wrap(btn('settings', 'Settings') + btn('close', 'Count the tin') + btn('title', 'Save and quit')),
    )
  if (page === 'receipt') {
    const { today: t, profit } = s.receipt!
    return card(
      'Day ' + s.run.day + ' · Counting the tin',
      money(profit, 'head') +
        row(t.plates + ' plates sold', t.sales) +
        row('Tips', t.tips) +
        row('Spent', t.spent) +
        row('Thrown away', t.waste) +
        row('Burnt', t.burnt) +
        row('Left without buying', t.walked) +
        rule +
        (s.receipt!.month
          ? main('month', 'Settle the month')
          : wrap(main('next', 'Next day') + btn('workshop', 'Workshop'))),
    )
  }
  return planning(g)
}
const ICON = { roll: 'roll', chow: 'chowmein', bhaji: 'pav_bhaji' }
const FACE = {
  roll: ['paratha', 'egg_paratha', 'egg_paratha'],
  chow: ['wok_noodles', 'wok_noodles', 'wok_noodles'],
  bhaji: ['bhaji_pan', 'bhaji_pan', 'bhaji_pan', 'bhaji_pan'],
}
export function strip(g: Game) {
  const k = g.k,
    items = k.items.map((i) => {
      const m = K.moment(k, i, g.hands)
      return {
        id: String(i.id),
        s: FACE[i.dish][i.step],
        t: m.state === 'cooking' ? Math.min(0.99, m.t / m.ready) : 1.2,
        act: m.act[0].toUpperCase() + m.act.slice(1),
        state: m.state === 'late' ? 'late' : '',
      }
    })
  const extra = k.items.some((it) => it.onWok) ? 1 : 0
  k.items.forEach((it, i) => {
    if (it.onWok) Object.assign(items[i], { w: 1 })
  })
  const pot = k.pot
    ? [
        {
          id: 'pot',
          s: 'bhaji_pan',
          n: k.pot.plates,
          ...(K.potState(k) === 'catching' ? { t: 1.2, act: 'Stir', state: 'late' } : {}),
        },
      ]
    : []
  if (innerWidth <= 960 || innerHeight < 540) {
    const start = put(
      'Start',
      'ink',
      [2, 2],
      'left:12px;bottom:32px',
      dishes
        .map(
          (d) =>
            `<span data-dish="${d}" class="col" style="align-items:center">${spr('item_c_' + ICON[d], 48, 40)}${title(g.state.off.includes(d) ? '—' : portions(g.run, d))}</span>`,
        )
        .join(''),
      'row',
    )
    return (
      start +
      put(
        'Tawa',
        'ink',
        [2, 2],
        'left:184px;bottom:32px',
        tops([...items, ...pot], k.places + extra, true),
        'row g2',
      ) +
      `<div class="abs row g4 phone-flame">${panel('ink', [0, 2], body('Gas ' + Math.ceil(g.run.gas) + '%') + body('Legs ' + Math.floor(g.run.legs)), 'col')}${btn('f', k.flame, 'ink')}</div>`
    )
  }
  return tawa([...items, ...pot], {
    shelf: k.ready.map((p) => ICON[p.dish]),
    out: dishes.map((d, i) => (portions(g.run, d) < 1 ? i : -1)),
    places: k.places + extra,
  })
}
export function overlay(g: Game, v: View) {
  const s = g.state,
    r = g.run,
    c = g.cart,
    p = g.pitch,
    d = g.open ? g.w.city.districts.find((q) => q.id === p.district)! : g.district,
    target = g.w.city.pitches[g.target],
    close = dist(c, p) <= T.pitchRangeM
  const time = (r.hour % 24) + ':' + String(Math.floor((s.clock / DAY.hourS) * 60)).padStart(2, '0')
  let html =
    place(
      d.name,
      time + ' · ' + (close ? p.name : target.name + ' ' + Math.round(dist(c, target)) + ' m'),
      d.bn,
    ) +
    till({
      today: r.today.sales + r.today.tips,
      streak: r.streak.toFixed(2),
      month: { have: r.money, goal: goal(r), left: daysLeft(r) },
    })
  let over = ''
  html += `<div class="center row g4 actions" style="top:20px">${btn('escape', text.pause, 'ink') + (g.open ? btn('q', 'Prices', 'ink') + btn('c', 'Cha', 'ink') : btn('m', 'Chart', 'ink'))}${close ? btn('e', 'E · ' + (g.open ? text.pack : text.open), g.open ? 'ink' : 'mustard') : ''}</div>`
  if (s.speech > 0 && !s.fx.warning)
    html += put('Regular', 'paper', [2, 6], 'left:20px;top:178px;max-width:min(340px,45vw)', body(s.dialog))
  const f = s.fx
  const trouble = f.closed
    ? title((f.signal === 'round' ? 'Tidying' : 'Resetting canopy') + ' · ' + Math.ceil(f.closed) + ' s')
    : g.gusting && !f.held
      ? btn(' ', 'Space · Hold canopy', 'red')
      : f.warning
        ? wrap(
            title((f.warning > 10 ? 'Whistle' : 'Two stalls away') + ' · ' + Math.ceil(f.warning) + ' s') +
              body(edge(g) > weather.lineM ? 'Outside' : 'Inside') +
              btn('s', f.pulling ? 'Pulling' : 'S · Pull in') +
              (r.own.includes('stools') && !f.stacked ? btn('x', 'X · Stack') : ''),
          )
        : body(
            [
              g.dark ? 'Power cut' : '',
              g.flood ? 'Flood' : g.wet ? s.day.sky : '',
              g.rival && g.open ? 'Next door · Rolls 36' : '',
              g.change ? 'Big notes take longer' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          )
  if (f.closed || g.gusting || f.warning || g.wet || g.dark || g.flood || (g.rival && g.open) || g.change)
    html += put(
      'Street news',
      'ink',
      [2, 6],
      'top:76px;left:50%;transform:translateX(-50%);white-space:nowrap',
      trouble,
    )
  if (r.helper || r.plan.big) {
    const o = r.plan.order
    html += `<div class="row g4 helper abs">${s.errand ? panel('ink', [2, 4], 'Back in ' + Math.ceil(s.errand) + ' s') : g.open ? btn('t', s.call ? 'Calling · ' + Math.ceil(s.call) : 'T · Call out', 'teal') : ''}
 ${o && !o.done ? btn('order', r.today.order + '/' + o.n + ' ' + dishName[o.dish] + ' by ' + clock(o.by) + ' · ' + (s.orderFirst ? 'Order first' : 'Queue first'), 'paper') : r.plan.big ? panel('ink', [2, 4], BIG[r.plan.type].name) : ''}</div>`
  }
  if (s.ride || s.setup > 0 || (g.open && !g.ready))
    html += put(
      'Travel',
      'ink',
      [2, 6],
      'top:22%;left:50%;transform:translateX(-50%)',
      s.ride
        ? title('By van · ' + Math.ceil(s.ride.all - s.ride.time) + ' s') +
            (s.ride.time >= 5 ? btn('skip', 'Skip') : '')
        : s.setup
          ? title((g.open ? 'Opening ' : 'Packing ') + Math.ceil(s.setup) + ' s')
          : title('Opening at ' + clock(r.plan.hours[0])),
    )
  if (g.open) {
    html +=
      stove({
        meters: [r.gas / 100, r.legs / 100],
        flame: ['low', 'mid', 'high'].indexOf(g.k.flame),
      }).replace('data-name="Stove"', 'data-name="Stove" data-act="f"') +
      pantry(
        [
          ['dough', 'dough'],
          ['egg', 'eggs'],
          ['vegetables', 'veg'],
          ['noodles', 'noodles'],
          ['pav', 'pav'],
          ['chicken', 'chicken'],
        ].map(([a, b]) => [a, Math.floor(r.stock[b])]),
      ) +
      strip(g)
    if (r.today.plates < 4 && g.ready)
      html += keys(
        [
          ['1 2 3', 'Start a dish'],
          ['Space', 'Start an order · Press again on mint'],
          ['F', 'Flame'],
        ],
        'bottom:136px;left:50%;transform:translateX(-50%)',
      )
    if (g.ready && r.today.plates < 4 && s.speech <= 0 && !f.warning) {
      const hint = g.k.items.length
        ? 'Tap again when the tile turns mint'
        : s.queue.length
          ? 'Tap the street to start an order'
          : 'Tap a dish below to start cooking'
      html += put('Cooking help', 'ink', [1, 4], 'left:12px;bottom:130px', body(hint), 'touch')
    }
    const sorted = s.queue
      .map((o) => {
        const a = v.cart.getObjectByName('queue_' + o.spot)!,
          q = v.project(a.matrixWorld.elements[12], a.matrixWorld.elements[14], 2.35)
        return { o, x: q.x, y: q.y }
      })
      .sort((a, b) => a.x - b.x)
    const widths = sorted.map(({ o }) => (o.left > 1 ? 118 : 86))
    const full = widths.reduce((a, b) => a + b, 0)
    const cart = v.project(c.x, c.z, 2.65)
    let left = Math.max(8, Math.min(innerWidth - full - 12, cart.x - full / 2))
    const y = Math.max(68, cart.y - 57)
    for (let i = 0; i < sorted.length; i++) {
      const { o } = sorted[i]
      over += want(ICON[o.dish], 1 - o.wait / o.patienceS, `left:${left}px;top:${y}px`, o.left)
      left += widths[i]
    }
  } else {
    const distance = dist(target, c),
      ratio = Math.min(1, 51 / (distance || 1))
    const chart = mini(c.x, c.z)
      .replace('data-name="Chart window"', 'data-name="Chart window" data-act="m"')
      .replace(
        'data-name="You" style="',
        'data-name="You" style="transform:rotate(' + (Math.PI - c.yaw) + 'rad);',
      )
      .replace(
        '<svg class="abs" data-name="You"',
        `<i class="abs" style="left:${Math.round(57 + (target.x - c.x) * ratio)}px;top:${Math.round(57 + (target.z - c.z) * ratio)}px;background:var(--teal);width:10px;height:10px;border:2px solid var(--ink)"></i><svg class="abs" data-name="You"`,
      )
    html +=
      chart +
      keys([
        ['W S', text.push],
        ['A D', 'Turn'],
        ['Shift', text.lean],
        ['Space', text.brake],
      ]) +
      `<div class="touch abs col g8" style="right:120px;bottom:36px">${btn('shift', text.lean)}${btn(' ', text.brake)}</div>`
    for (const b of g.vehicles)
      if (b.warn <= T.warnSeconds && b.length >= 2) {
        const q = v.project(b.x, b.z, 3.4)
        over += put(
          'Traffic',
          'red',
          [0, 4],
          `left:${Math.max(8, Math.min(innerWidth - 112, q.x - 48))}px;top:${Math.max(100, Math.min(innerHeight - 96, q.y - 28))}px`,
          body(
            (b.model === 'tram'
              ? 'Tram'
              : b.model.includes('bus')
                ? 'Bus'
                : b.model === 'yellow_taxi'
                  ? 'Taxi'
                  : 'Traffic') +
              ' · ' +
              (b.speed ? Math.ceil(b.warn) + ' s' : 'Stopped'),
          ),
        )
      }
    for (const a of g.w.city.pitches)
      if (dist(a, c) < T.chalkRangeM) {
        const q = v.project(a.x, a.z, 2.6)
        over += `<div class="tag" style="left:${q.x}px;top:${q.y}px">${panel('ink', [1, 4], a.id === g.home ? text.home : a.name)}</div>`
      }
  }
  if (g.count || (g.popTime > 0 && g.notice !== 'Whistle'))
    over += put(
      'Pop',
      'ink',
      [2, 6],
      'top:18%;left:50%;transform:translateX(-50%)',
      g.notice.startsWith('+') && !g.notice.includes('gap') && !g.count
        ? money(parseInt(g.notice), 'title', 'must') + body(g.notice.includes('tip') ? 'with tip' : '')
        : title(g.count ? Math.ceil(g.count) : g.notice, g.notice === 'Burnt' ? 'red' : 'must'),
    )
  return [html, over]
}
