// From reference/ui/screens.js and ../sylhet/src/ui/screens.ts
import { count, homeName } from './text.en'
import { options, label } from './options'
import { type Routes, route } from '../sim/work'
import { line } from './jobs'
import { point, type MapData } from '../world/map'
import { atBoard, homeMarket, byVan, market, vehicle } from '../sim/road'
import { CARE, GEAR, HOMES, DRIVE, COURIER, RETAIL } from '../tuning'
import { type Row } from '../jobs/run'
import { loadOf, sell, counterRate } from '../sim/sales'
import { newSeed } from '../jobs/rng'
import * as P from './parts.js'
import { GAME } from './game.js'
import { icon, C, bangla } from './pixel.js'
import { updateHud, button, notice, mini, way } from './hud'
import { element, pads, commitPads, clearInput } from './input'
import { type Run, selected, under, weight, branch } from '../sim/picking'
import { variety, ready } from '../jobs/orchard'
import { DAYS, KOTA, FRUIT } from '../tuning'
import { dist, type Region } from '../world/map'
export function hud(r: Run, w: Region, map: MapData, routes: Routes) {
  const driving = r.pose.on !== 'foot',
    p = r.pose,
    t = driving ? undefined : under(r),
    net = r.netCount,
    kg = weight(r.lots),
    full = kg + weight(r.net) + weight(r.tarp) >= FRUIT.jhuriKg - 0.05
  const next = r.trees
    .filter((x) => ready(x, r.day, r.permitFor === x.variety))
    .sort((a, b) => dist(a, p) - dist(b, p))[0]
  const aim =
    t &&
    ready(t, r.day, r.permitFor === t.variety) &&
    r.speed < 0.2 &&
    !full &&
    !r.emptyS &&
    net < KOTA.netCap
  const b = branch(r, options.easy)
  const hint =
    r.emptyS > 0
      ? 'Emptying…'
      : net === KOTA.netCap || (full && net)
        ? 'Empty the net'
        : r.sapS > 0
          ? 'Sap drains in ' + Math.ceil(r.sapS) + ' s'
          : full
            ? 'Jhuri full'
            : aim
              ? 'Pull when the branch rests'
              : 'Walk to a ripe tree'
  const act = aim ? 'Pull' : net ? 'Empty' : 'Run'
  const sway = aim
    ? '<div class="p-ink row g8" id="sway">' +
      icon('kota', 24, C.mint) +
      '<span class="row" style="gap:2px">' +
      Array.from(
        { length: 13 },
        (_, i) => '<i class="' + (i === b.tick ? 'tick' : i >= 5 && i <= 7 ? 'good' : '') + '"></i>',
      ).join('') +
      '</span>' +
      P.body(b.rest ? 'Rest · ' + label('f') : 'Wait', b.rest ? 'must' : 'mut') +
      '</div>'
    : ''
  const place = w.near,
    at = atBoard(r, place),
    sale = !!market(r, place) && r.cargo.length > 0
  const grow = tending(r),
    bloom = r.day < 2,
    trees = r.trees
      .filter((a) => (bloom ? !a.sprayed && !a.trapped : a.bagged < 1 || !a.water))
      .sort((a, b) => dist(a, p) - dist(b, p))
  const dest = r.destination >= 0 ? r.destination : driving && r.cargo.length ? homeMarket(r, map).id : -1
  const chosen = selected(r)
  const goal =
    chosen ||
    (r.destination >= 0
      ? point(map.places[r.destination].board)
      : grow && !driving
        ? trees[0] || r.van
        : driving
          ? r.cargo.length
            ? point(homeMarket(r, map).board)
            : next || r.tarpAt
          : kg || (r.cargo.length && !net)
            ? r.van
            : next || r.van)
  const interact = net
    ? 'Empty'
    : r.tarp.length
      ? 'Pack early'
      : sale
        ? 'Sell'
        : driving
          ? 'Get off'
          : byVan(r)
            ? kg
              ? 'Load'
              : 'Ride'
            : ''
  const task = chosen
    ? 'Next · ' + variety(chosen.variety).en
    : r.destination >= 0
      ? map.places[r.destination].en
      : grow && !driving
        ? bloom
          ? 'Spray or trap'
          : 'Bag and water'
        : driving
          ? r.cargo.length
            ? homeMarket(r, map).en + ' haat'
            : 'Orchard'
          : kg && !net && !aim
            ? 'Walk to the van'
            : t
              ? variety(t.variety).en
              : 'Your trees'
  const info = chosen
    ? way(p, chosen)
    : r.destination >= 0
      ? way(p, goal)
      : kg && !aim && !net && !driving && !byVan(r)
        ? way(p, goal)
        : grow && !driving && !interact
          ? !t
            ? 'Walk to a tree'
            : r.watering
              ? 'Watering…'
              : bloom
                ? t.sprayed
                  ? 'Sprayed'
                  : t.trapped
                    ? 'Trapped'
                    : r.day
                      ? 'Full bloom · use T'
                      : 'Hold F · Tk 120'
                : (t.bagged ? 'Bagged' : 'Hold F to bag') + (t.water ? ' · Wet' : ' · Water with W')
          : r.repairS > 0
            ? 'Fixing · ' + Math.ceil(r.repairS) + ' s'
            : r.queueS > 0
              ? 'Desk queue · ' + Math.ceil(r.queueS) + ' s'
              : sale
                ? 'E · Compare ten calls'
                : driving
                  ? way(p, goal) + ' · ' + (r.cruise ? 'Cruise' : 'Shift to cruise')
                  : byVan(r)
                    ? 'E · ' + interact
                    : hint
  const grade = (g: string) => Math.round(weight(r.lots.filter((l) => l.grade === g)))
  const note = kg
    ? 'A ' + grade('A') + ' · B ' + grade('B') + ' · C ' + grade('C')
    : grow
      ? 'Tk ' + r.money
      : 'Stem down on the tarp'
  const actions = aim
    ? [['F', 'Pull'], ...(net ? [['E', 'Empty']] : []), ['Q', 'Next tree']]
    : [
        ['WASD', 'Walk'],
        ['Shift', 'Run'],
        ...(net ? [['E', 'Empty']] : r.tarp.length ? [['E', 'Pack early']] : []),
      ]
  const active =
    grow && t
      ? [['Hold F', bloom ? 'Spray' : 'Bag'], bloom ? ['T', 'Trap'] : ['W', 'Water'], ['C', 'Calendar']]
      : driving
        ? [
            ['W S', 'Gas / brake'],
            ['A D', 'Turn'],
            ['E', interact],
          ]
        : interact && !aim
          ? [
              ['E', interact],
              ['WASD', 'Walk'],
            ]
          : actions
  if (r.fallenKg && t) pads(['g', 'Gather'], ...(net ? [['e', 'Empty']] : []), ['f', 'Work'])
  else if (grow && t) pads(bloom ? ['t', 'Trap'] : ['water', 'Water'], ['f', bloom ? 'Spray' : 'Bag'])
  else
    pads(...(interact ? [['e', interact]] : []), ...(driving ? [['shift', 'Cruise']] : []), [
      driving ? 'w' : aim ? 'f' : 'shift',
      driving ? 'Gas' : aim ? 'Pull' : 'Run',
    ])
  commitPads()
  updateHud(
    P.place(place.en, DAYS[r.day].date + ' · ' + clock(r.hour), place.bn).replace(
      'data-name="Place sign"',
      'data-act="calendar" data-name="Place sign"',
    ) +
      P.score(r.score, r.streak.toFixed(1)) +
      P.task(
        icon('mango'),
        task,
        info,
        grow && t
          ? [Math.floor(r.workS * 100) + '%', r.workS]
          : driving
            ? [weight(r.cargo).toFixed(0) + ' kg', weight(r.cargo) / vehicle(r).kg]
            : [net + ' of 4', net / 4],
      ) +
      P.state({
        meters: [
          r.needs.strength,
          ...(r.gear.vehicle === 'cycle' ? [] : [r.needs.diesel / CARE.dieselL]),
          r.needs.wear,
        ],
        v: driving ? Math.round(Math.abs(r.speed) * 3.6) : kg.toFixed(1),
        unit: driving ? 'km/h' : 'kg in the jhuri',
        note: driving ? 'Tk ' + r.money : note,
        gauge: ['basket', driving ? weight(r.cargo) / vehicle(r).kg : kg / 100, C.mint],
      }) +
      P.keys([...active, ['J', 'Jobs']].map(([k, a]) => [k.length === 1 ? label(k.toLowerCase()) : k, a])) +
      mini(p, w, goal, line(p, route(routes, w.near.id, dest))).replace(
        'data-name="Chart window"',
        'data-act="chart" data-name="Chart window"',
      ) +
      sway +
      notice(r.toastS > 0 ? r.toast : at ? 'R · Tea and repairs' : !aim ? way(p, goal) : '') +
      '<span class="pause">' +
      (at ? button('r', 'Stall') : '') +
      button('escape', 'II') +
      '</span>',
  )
}
export const clock = (h: number) =>
  String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.floor(h * 60) % 60).padStart(2, '0')
export const tk = (n: number) => 'Tk ' + n.toLocaleString('en-IN')
export const big = (s: string) => '<div class="t-head">' + s + '</div>'
export const wrap = (s: string) => '<div class="wrap">' + s + '</div>'
export function card(s: string, theme = 'paper', cls = '') {
  clearInput()
  element('menu').innerHTML = '<article class="p-' + theme + ' ' + cls + '">' + s + '</article>'
}
export function cover(saved: Run | null, persistent: boolean) {
  clearInput()
  const main = saved
    ? P.btn('Resume', 'mustard', 'play', 'resume') +
      P.body(homeName(saved.home) + ' · ' + DAYS[saved.day].date + ' · Season ' + saved.season, 'mut')
    : ''
  element('menu').innerHTML =
    '<img class="bg" src="./img/title.jpg" alt=""><img class="shade px" src="./img/dither.png" alt=""><div class="cover col"><div class="must">' +
    bangla(GAME.native, 20, 3) +
    '</div><h1>' +
    P.logo(innerWidth < 560 || innerHeight < 620 ? 4 : 7) +
    '</h1>' +
    P.title('Mango season in Rajshahi', 'subhead') +
    '<div class="col g4">' +
    main +
    button('new', 'New run', saved ? 'ink' : 'mustard') +
    button('calendar', 'Mango calendar') +
    button('runs', 'Past runs and saves') +
    button('settings', 'Settings') +
    '</div>' +
    (persistent ? '' : P.body('Storage blocked · cannot save here', 'red')) +
    '</div><div class="credit mut">' +
    GAME.credit +
    '</div>'
}
export const choice = { who: 'man', home: 'puthia', seed: newSeed(), gentle: true, pickers: true }
export function setup(map: MapData) {
  const c = choice
  card(
    big('New run') +
      wrap(
        ['man', 'woman']
          .map((w) =>
            button(
              w,
              P.spr('face_farmer_' + w, 32, 30) + P.title(w === 'man' ? 'Man' : 'Woman'),
              w === c.who ? 'mint' : 'ink',
            ),
          )
          .join(''),
      ) +
      P.title('Home orchard') +
      Object.entries(HOMES)
        .map(([key, h]) => {
          const p = map.place(key)
          return P.panel(
            c.home === key ? 'pick' : 'line',
            [3, 8],
            '<span class="col">' +
              P.title(p.en + ' · ' + map.place(h.haat).en + ' haat') +
              P.body(h.note) +
              '</span>',
            'row g12',
            '',
            'home-' + key,
          )
        })
        .join('') +
      wrap(
        button('gentle', c.gentle ? 'Gentle year' : 'Random year') +
          button('visits', c.pickers ? 'Night watch on' : 'Quiet nights'),
      ) +
      wrap(
        '<label>Seed <input maxlength="32" id="seed" value="' +
          c.seed +
          '"></label>' +
          button('random', 'Shuffle'),
      ) +
      wrap(
        button('start', 'Start season', 'mustard') +
          button('harvest', '30 May harvest') +
          button('back', 'Back'),
      ),
    'paper',
    'setup',
  )
}
export function pause(r: Run) {
  card(
    big('Paused') +
      P.title(tk(r.money) + ' · ' + homeName(r.home)) +
      P.body('WASD to move · Shift to run or cruise') +
      P.body('F to pull · E to empty, load, ride or sell') +
      button('play', 'Keep playing', 'mustard') +
      (phase(r) === 'harvest' && !r.job && !r.watching ? button('watch', 'Night watch') : '') +
      wrap(button('chart', 'Chart') + button('jobs', 'Jobs')) +
      wrap(button('calendar', 'Calendar') + button('sleep', 'End day')) +
      wrap(
        button('check', 'Gate check ' + (r.check ? 'on' : 'off')) +
          button('visits', r.pickers ? 'Night watch on' : 'Quiet nights'),
      ) +
      wrap(button('runs', 'Saves') + button('settings', 'Settings')) +
      wrap(button('quit', 'Save and quit') + button('end', 'End run')),
    'ink',
    'pauseCard',
  )
}
export function history(rows: Row[], report = '') {
  card(
    big('Past runs') +
      (rows.length
        ? rows
            .map((a, i) =>
              P.panel(
                'line',
                [2, 6],
                P.title(a.score + ' · ' + homeName(a.home)) +
                  P.body(count(a.jobs, 'job') + ' · ' + Math.round(a.kgSold) + ' kg') +
                  button('replay-' + i, 'Replay'),
                'wrap',
              ),
            )
            .join('')
        : P.body('Finish a run to keep its score here.')) +
      P.body('Exports include the current run. Import adds past results only.') +
      P.body('Safari may clear saves after seven days away.') +
      P.body(report, 'teal') +
      wrap(button('backup', 'Export') + button('restore', 'Import') + button('back', 'Back', 'mustard')),
  )
}
export function result(a: Row) {
  card(
    big('Run ended') +
      P.logo(4) +
      '<div class="t-hero">' +
      a.score +
      '</div>' +
      P.title(homeName(a.home) + ' · Season ' + a.seasons) +
      P.body(count(a.jobs, 'job') + ' · ' + Math.round(a.kgSold) + ' kg sold · ' + a.dhaltaKg + ' kg dhalta') +
      P.body('Seed ' + a.seed) +
      wrap(button('share', 'Save PNG', 'mustard') + button('quit', 'Title') + button('backup', 'Export')),
    'ink',
  )
}
export function stall(r: Run) {
  card(
    big('Tea stall · ' + tk(r.money)) +
      P.body(
        'Strength ' + Math.round(100 * r.needs.strength) + '% · Van ' + Math.round(100 * r.needs.wear) + '%',
      ) +
      wrap(
        button('tea', 'Tea ' + tk(CARE.tea)) +
          button('meal', 'Meal ' + tk(CARE.meal)) +
          button('fix', 'Repair ' + tk(DRIVE.repairTk)),
      ) +
      (r.gear.vehicle !== 'cycle'
        ? button('fuel', 'Diesel 1 L · ' + tk(CARE.dieselTk))
        : button('motor', 'Motor van · ' + tk(GEAR.van.price))) +
      button('play', 'Back', 'mustard'),
  )
}
export function row(r: Run, place: import('../world/map').Place) {
  const box = place.courier ? counterRate(r, place.key, true) : 0,
    retail = counterRate(r, place.key, false)
  const best = Math.max(...r.calls.slice(0, 10).map((c) => c.perKg)),
    i = r.marketIndex,
    c = r.calls[i]
  card(
    big('The arot row') +
      P.body(variety(r.cargo[0].variety).en + ' · ' + weight(loadOf(r)).toFixed(1) + ' kg · grade B rates') +
      '<div class="calls">' +
      r.calls
        .map(
          (a, j) =>
            '<button data-act="call-' +
            j +
            '" class="t-body p-' +
            (j === i ? 'pick' : 'line') +
            '"><span>' +
            a.name +
            '</span><span>' +
            tk(a.price) +
            '</span><span class="' +
            (a.mon >= 48 ? 'red' : '') +
            '">' +
            a.mon +
            ' kg</span><span class="teal">' +
            tk(a.perKg) +
            '/kg ' +
            (a.perKg === best ? 'Best' : '') +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      P.body(
        c.fee
          ? 'Desk fee Tk 1.50/kg included · 25 seconds'
          : r.cool[i] > r.elapsed
            ? 'Try another buyer or return in ' + Math.ceil(r.cool[i] - r.elapsed) + ' s'
            : r.pushed[i]
              ? 'New offer accepted'
              : 'Push once for a smaller maund or a higher price.',
      ) +
      wrap(
        (r.cool[i] > r.elapsed ? '' : button('sell', 'F · Sell', 'mustard')) +
          (c.fee || r.pushed[i] ? '' : button('push', 'P · 2 kg less') + button('more', 'Tk 50 more')) +
          button('play', 'Leave'),
      ) +
      wrap(
        (box ? button('box', COURIER.boxKg + ' kg courier · ' + tk(box) + '/kg') : '') +
          (retail ? button('retail', 'Stall · ' + RETAIL.kgPerHour + ' kg/h · ' + tk(retail) + '/kg') : '') +
          (r.pose.on !== 'foot' ? button('dismount', 'Get off') : ''),
      ),
  )
}
export function slip(r: Run, s: NonNullable<ReturnType<typeof sell>>) {
  card(
    big('Weigh slip') +
      wrap(P.title(s.v.en) + bangla(s.v.bn, 16)) +
      P.rule +
      P.row('Weight', s.kg.toFixed(1) + ' kg') +
      P.row('Dhalta', s.dhalta.toFixed(1) + ' kg') +
      P.row('After grades', tk(s.amount) + ' · ' + tk(+(s.amount / s.kg).toFixed(2)) + '/kg') +
      P.rule +
      P.row('In your pocket', tk(r.money)) +
      button('play', 'Done', 'mustard'),
  )
}
import { phase, tending, shop, advance } from '../sim/season'
import { VARIETY } from '../tuning'
const strip = (r: Run) =>
  '<div class="wrap">' +
  DAYS.map((d, i) =>
    i === r.day
      ? P.title(d.date, 'must')
      : '<i style="width:10px;height:10px;background:var(--' +
        (r.storms.some((s) => s.day === i) ? 'red' : r.holiday === i ? 'sky' : 'mint') +
        ')"></i>',
  ).join('') +
  '</div>'
const opens = (r: Run) =>
  Object.values(VARIETY)
    .filter((v) => v.from === r.day)
    .map((v) => v.en)
    .join(', ')
export function calendar(r: Run, active: boolean) {
  card(
    big('The mango calendar') +
      strip(r) +
      P.body('First picking days · Season ' + r.season + ' · Dues ' + tk(r.dues)) +
      '<div class="dates">' +
      DAYS.map(
        (d, i) =>
          '<div class="row g8 ' +
          (r.day === i ? 'must' : '') +
          '"><span style="width:60px">' +
          d.date +
          '</span>' +
          P.body(d.phase, 'mut') +
          Object.values(VARIETY)
            .filter((v) => v.from === i)
            .map((v) => wrap(v.en + bangla(v.bn, 14)))
            .join('') +
          (r.holiday === i ? ' Eid week' : '') +
          (r.storms.some((s) => s.day === i) ? P.body('Storm', 'red') : '') +
          '</div>',
      ).join('') +
      '</div>' +
      wrap(
        button('back', 'Back', 'mustard') +
          (active ? button('sleep', r.day === 15 ? 'Settle dues' : 'Next morning', 'paper') : ''),
      ),
    'ink',
  )
}
export function morning(r: Run, msg = '') {
  card(
    strip(r) +
      big(DAYS[r.day].date + ' · ' + homeName(r.home)) +
      P.title(r.year.en) +
      P.body(
        (opens(r) ? opens(r) + ' opens today' : DAYS[r.day].tree || phase(r)) +
          (r.holiday === r.day ? ' · Eid week, fewer buyers' : '') +
          ' · ' +
          tk(r.money),
      ) +
      P.body((r.slipTk ? 'Dhaka slip · ' + tk(r.slipTk) + ' · ' : '') + msg, 'must') +
      P.panel(
        'paper',
        [6, 8],
        P.spr('v_mango_old', 92, 68) +
          '<span class="col">' +
          P.title('Your orchard') +
          P.body(
            r.day === 0
              ? 'Spray now or hang traps'
              : r.day === 1
                ? 'Full bloom · traps protect bees'
                : tending(r)
                  ? 'Bag and water the fruit'
                  : 'Pick, grade and sell',
          ) +
          '</span>',
      ) +
      wrap(
        button('go', r.job ? 'Continue job' : 'Go to the trees', 'mustard') +
          button('jobs', 'Jobs') +
          button('calendar', 'Calendar') +
          button('sleep', 'End day'),
      ),
    'ink',
  )
}
export function ledger(r: Run, a: ReturnType<typeof advance>) {
  if (!('paid' in a)) return
  card(
    big('Season ' + a.season + ' · Bhadra') +
      P.row('Earnings', tk(a.earned)) +
      P.row('Dues', tk(a.dues)) +
      P.row('Paid', tk(a.paid)) +
      P.row('Dhalta so far', r.stats.dhaltaKg.toFixed(1) + ' kg') +
      P.title(
        (a.short ? 'One mark lost · ' : 'Paid in full · ') + r.marks + ' marks left',
        a.short ? 'red' : 'teal',
      ) +
      button(r.over ? 'end' : 'shop', r.over ? 'Run ended' : 'Off-season shop', 'mustard'),
  )
}
export function gear(r: Run) {
  card(
    big('October to January') +
      P.title('Pocket · ' + tk(r.money)) +
      Object.entries(shop)
        .map(([k, v]) =>
          !('price' in v) || (k === 'row' && r.home !== 'porsha')
            ? ''
            : P.panel('line', [2, 4], P.title(v.name) + button('buy-' + k, tk(v.price)), 'row sp g16'),
        )
        .join('') +
      button('spring', 'Start season ' + r.season, 'mustard'),
  )
}
import { can } from '../jobs/run'
import { stage } from '../sim/work'
let lastAlert = ''
export function conditions(r: Run) {
  const c = can(r),
    rope =
      c.ropes && stage(r)?.kind === 'pick'
        ? '<div class="row g8">' +
          r.ropes
            .slice(0, c.ropes)
            .map((v) => P.body(v >= KOTA.ropeFillS ? 'Catch!' : Math.ceil(KOTA.ropeFillS - v) + 's', 'must'))
            .join('') +
          ' · Space · Sheet</div>'
        : ''
  const msg =
    r.warningS > 0
      ? 'Nor’wester · ' +
        Math.ceil(r.warningS) +
        ' s ' +
        (r.permit
          ? 'Note issued'
          : r.trees.some((t) => variety(t.variety).from === r.day + 1)
            ? button('note', 'Early note')
            : '')
      : r.hitS > 0
        ? 'Hail · shelter the van'
        : r.fallenKg > 0
          ? 'Hold G near trees · ' + Math.ceil(r.fallenKg) + ' kg fallen'
          : r.pulpKg
            ? 'E at a haat board · ' + Math.round(r.pulpKg) + ' kg for pulp'
            : ''
  const root = element('alerts')
  const html =
    rope || msg
      ? P.put(
          'Weather',
          r.warningS > 0 ? 'red' : 'ink',
          [2, 6],
          'top:24%;left:50%;transform:translateX(-50%)',
          msg + rope,
        )
      : ''
  if (html !== lastAlert) {
    root.innerHTML = html
    lastAlert = html
  }
}
export function watchHud(r: Run, w: Region) {
  pads(['l', 'Lamp'], r.pickers ? [' ', 'Whistle'] : ['f', 'Gather'])
  commitPads()
  updateHud(
    P.place(w.near.en, 'Night watch · ' + clock(r.hour), w.near.bn) +
      P.score(r.score, r.streak.toFixed(1)) +
      P.task(
        icon('tree'),
        'Night watch',
        !r.pickers
          ? 'Gather the storm drop'
          : r.visitor === 'leave'
            ? 'Stand in the gap'
            : r.visitor === 'tree'
              ? 'Whistle now'
              : r.visitor
                ? 'Light the lamp'
                : 'Listen by the hedge',
        null,
      ) +
      mini(r.pose, w, r.visitor === 'leave' ? r.gap : r.visitor ? r.guest : r.post) +
      P.keys(
        r.pickers
          ? [
              ['L', r.lamp ? 'Lamp off' : 'Lamp on'],
              ['Space', 'Whistle'],
              ['WASD', 'Move'],
            ]
          : [
              ['F', 'Gather'],
              ['L', 'Lamp'],
            ],
      ) +
      notice(r.toastS > 0 ? r.toast : '') +
      '<div class="pause">' +
      button('escape', 'II') +
      '</div>',
  )
}
import { accepted, valuation, bidTk } from '../sim/contracts'
import { DOY } from '../jobs/run'
import { DEAL } from '../tuning'
export function auction(r: Run) {
  card(
    big('Bid for the crop') +
      P.row('Bloom clusters', String(r.bloom)) +
      P.row('Estimated crop', r.bloom * DEAL.leaseTreeKg + ' kg') +
      P.row('Estimated value', tk(valuation(r))) +
      P.body('A winning bid reserves Khirsapat for your van on harvest day.') +
      P.body('In your pocket · ' + tk(r.money)) +
      wrap(
        DEAL.bidSteps
          .map((_, i) => (bidTk(r, i) <= r.money ? button('bid-' + i, tk(bidTk(r, i))) : ''))
          .join('') + button('bid--1', 'Walk away', 'mustard'),
      ),
  )
}
export function inspection(r: Run) {
  card(
    big('Packhouse inspection') +
      P.row('Bags', r.air ? 'Yes' : 'No') +
      P.row('Minimum 200 g', r.grams + ' g') +
      P.row('Hail spots', String(r.spots)) +
      P.row('Spray-free days · need 45', String(DOY[r.day] - r.sprayDate)) +
      (accepted(r)
        ? button('inspect', 'Accept lot', 'mustard')
        : button('sort', 'Remove rejected batches', 'mustard')) +
      button('play', 'Back'),
  )
}

export const exitButtons = () =>
  button('play', 'Keep playing', 'mustard') + button('end', 'Finish and save score')
