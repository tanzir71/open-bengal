import { Course } from '../sim/course'
import { distance } from '../sim/net'
import { options, bindTo, commands, applySettings, keyName, labels } from './settings'
import { saveCard } from './card'
import { type Offer, TWISTS } from '../rules/generator'
import { accept, instruction, twist } from '../sim/work'
import { chartView } from './navigation'
import { ADRIFT } from '../rules/adrift'
import { SAIL } from '../rules/tuning'
import { summary, type Past, act, holdFresh, holdKg, iced } from '../rules/run'
import { BOAT, FISH, PRICES, GEAR, type Season } from '../rules/tuning'
import { SPECIES } from '../rules/fish'
import { bids, price, settle, fuelStock, fuelPrice } from '../rules/market'
import { newSeed } from '../rules/rng'
import { makeSaves } from '../rules/save'
import { startRun, type State, Voyage } from '../sim/voyage'
import { falling } from '../sim/net'
import { bangla, C, bar } from './pixel.js'
import { logo, body, title, mini, keys, spr, rule } from './parts.js'
import { sign, purse, tide, helm, hold, fish } from './parts_game.js'
import { GAME } from './game.js'
import { about, guide, seasons } from './text.en'
import { drawMap } from './chart'
// Reuse panel contents when the underlying readings have not changed.
const panels = new Map<string, string>()
function updatePanel(id: string, html: string) {
  if (panels.get(id) === html) return
  el(id).innerHTML = html
  panels.set(id, html)
}
const esc = (s: unknown) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
function download(name: string, body: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
export const el = (id: string) => document.getElementById(id)!
export const button = (id: string, label: string, main = false, disabled = false) =>
  `<button data-act="${id}" class="btn p-${main ? 'mustard' : 'paper'}" ${disabled ? 'disabled' : ''}>${label}</button>`
const card = (heading: string, content: string) =>
  `<article class="col g12 p-ink"><h2 class="t-head">${heading}</h2>${content}</article>`
const row = (...a: string[]) => '<div class="row wrap g8">' + a.join('') + '</div>'
const money = (v: number) => 'Tk ' + Math.round(v).toLocaleString('en')
const pct = (v: number) => Math.round(v * 100) + '%'
const hint = (t: string) => body(t, 'mut')
const line = (a: string, b: string) => '<div class="row sp g16">' + body(a) + title(b) + '</div>'
export function storage() {
  let store
  try {
    store = window.localStorage
  } catch {}
  return makeSaves<State>(store)
}
export type Saves = ReturnType<typeof storage>
export class Screens {
  routeGuide = new Course()
  board: Offer[] = []
  zoom = 20
  mx = 0
  mz = 0
  mark?: { x: number; z: number }
  tapping = false
  page = 'title'
  active = false
  last = -1
  failed = false
  returnTo = ''
  info = ''
  bid = 0
  timer = 0
  launch = (r: State) => {}
  constructor(
    public game: Voyage,
    public saves: Saves,
  ) {
    const hud = el('hud')
    hud.innerHTML =
      '<div id="location"></div><div id="strip"></div><span id="tideReadout" class="p-ink t-title"></span><div id="boat"></div><div id="wallet"></div><div id="catch"></div><div id="hint"></div><div id="gear"></div><div id="weather"></div><div id="action"></div><div id="keys"></div>' +
      mini('<canvas width="62" height="62" id="map" class="px" style="width:124px"></canvas>')
    const strip = el('strip'),
      readout = el('tideReadout')
    const clear = () => {
      readout.textContent = ''
    }
    strip.onpointermove = strip.onpointerdown = (e) => {
      const svg = strip.querySelector('svg')
      if (!svg) return
      const bounds = svg.getBoundingClientRect(),
        ratio = (e.clientX - bounds.left) / bounds.width
      if (ratio < 0 || ratio >= 1) {
        clear()
        return
      }
      const u = this.last * 8 - 120 + Math.floor(ratio * 180) * 8,
        sky = this.game.sky
      readout.textContent = sky.clock(u) + ' · ' + sky.tide(u).toFixed(1) + ' m'
    }
    strip.onpointerleave = strip.onpointercancel = clear
    strip.onpointerup = (e) => {
      if (e.pointerType !== 'mouse') clear()
    }
    el('location').onclick = () => this.show('pause')
    el('boat').onclick = () => this.press('KeyC')
    hud.querySelector<HTMLElement>('[data-name="Chart window"]')!.onclick = () => this.show('chart')
    document.onclick = (e) => {
      const btn = (e.target as Element).closest<HTMLElement>('[data-act]')
      if (btn) this.click(btn.dataset.act!)
    }
    game.open = (p) => this.show(p)
    game.save = () => this.save()
  }
  save() {
    if (this.active && !this.game.run.over && !this.saves.saveRun(this.game.run)) this.failed = true
  }
  get paused() {
    return !!this.page && this.page !== 'sort'
  }
  show(page: string) {
    clearTimeout(this.timer)
    el('tideReadout').textContent = ''
    const { game: g } = this,
      r = g.run,
      menu = el('menu')
    document.body.classList.toggle('home', !this.active && !!page)
    this.page = page
    menu.className = page
    menu.replaceChildren()
    document.body.classList.toggle('modal', !!page)
    if (!page) {
      this.active = true
      this.last = -1
      this.hud()
      return
    }
    let html = ''
    const resume = button('resume', 'Back to sea', true),
      back = button('back', 'Back')
    switch (page) {
      case 'title': {
        const live = this.saves.loadRun()
        html = `<div class="col g20 intro"><div class="must">${bangla(GAME.native, 20, innerWidth > 960 ? 3 : 2)}</div>${logo(innerWidth < 700 ? 4 : innerHeight < 540 ? 5 : 8)}<div class="col g6 p-ink start">${live ? resume + hint('Day ' + (live.stats.days + 1) + ' · ' + g.sky.clock(live.t)) : ''}${button('new', 'New run', !live)}${button('help', 'How to play')}${button('history', 'Past runs')}${button('settings', 'Settings')}${button('about', 'Credits')}${this.saves.persistent && !this.failed ? '' : body('Storage unavailable · cannot save', 'ora')}</div></div><span class="abs t-body credit">${GAME.credit}</span>`
        break
      }
      case 'new':
        html = card(
          'New run',
          hint('A patched shampan · Tk 3,000 in hand · Tk 45,000 owed') +
            row(
              '<label class="t-title">Season <select id="season" class="t-title">' +
                Object.entries(seasons)
                  .map(([v, l]) => '<option value="' + v + '">' + l + '</option>')
                  .join('') +
                '</select></label>',
            ) +
            row(
              spr('face_majhi', 44, 44),
              '<select class="t-title" id="who"><option value="majhi">Majhi · lungi</option><option value="majhi_woman">Majhi · sari</option></select>',
              spr('face_majhi_woman', 44, 44),
            ) +
            row(
              '<label class="t-body">Sea seed <input id="seed" maxlength="32" value="' +
                (this.saves.loadRun() || this.saves.runs().length ? newSeed() : 'jhau-1012') +
                '" class="t-body"></label>',
              '<label class="t-body"><input type="checkbox" id="gentle"> Gentler storms</label>',
            ) +
            (this.saves.loadRun() ? body('Setting out replaces the current run.', 'ora') : '') +
            row(button('start', 'Set out', true), back),
        )
        break
      case 'pause':
        html = card(
          'Paused',
          hint(g.world.region(r.boat.x, r.boat.z).en + ' · ' + r.seed) +
            resume +
            row(
              button('help', 'How to play'),
              button('settings', 'Settings'),
              button('chart', 'Chart'),
              button('title', 'Title'),
            ) +
            (g.port ? button('retire', 'Sell the boat and end this run') : ''),
        )
        break
      case 'spot': {
        const c = r.camp!,
          s = g.spot
        html = card(
          c.pitched ? 'Camp · ' + s.ground : 'Look at this spot',
          row(
            title(s.above.toFixed(2) + ' m above high water', s.dry ? 'mintc' : 'red'),
            hint(s.dry ? 'Dry' : 'Flood risk'),
          ) +
            line('Shelter ' + pct(s.cover), s.wood) +
            hint(r.wood + ' kg wood · hull ' + pct(r.boat.hull) + ' · strength ' + pct(r.strength)) +
            (!c.pitched
              ? row(button('camp-pitch', 'Pitch here', true), button('resume', 'Keep walking'))
              : row(
                  button('camp-tie', 'Tie · ' + c.moored),
                  button('camp-tarp', 'Tarpaulin', false, c.tarp),
                  button('camp-wood', 'Gather wood', false, c.found),
                  button('camp-fire', 'Fire · 8 kg', false, c.fire || r.wood < 8),
                  button(
                    'camp-cook',
                    'Cook a meal',
                    false,
                    !c.fire || c.cooked || (!r.meals && !r.hold.some((q) => q.kg >= 1)),
                  ),
                  button(
                    'camp-planks',
                    'Patch hull · 4 kg',
                    false,
                    !c.fire || c.fixed || r.wood < 4 || r.boat.hull >= 1,
                  ),
                  button('camp-mend', 'Mend net', false, !c.fire || !r.rig.mesh),
                  button('camp-sleep', 'Sleep till dawn', true),
                )) +
            row(button('camp-return', 'Back aboard'), c.pitched ? button('resume', 'Sit by camp') : ''),
        )
        break
      }
      case 'morning':
        html = card(
          'Morning · ' + g.sky.clock(r.t),
          r.camp!.morning.map((t) => body(t)).join('') + button('camp-return', 'Return to the boat', true),
        )
        break
      case 'adrift': {
        const a = r.rig
        html = card(
          'Adrift',
          title(r.boat.engine === 'flooded' ? 'Engine flooded' : 'Tank empty') +
            hint('Wind ' + g.sky.wind(r.t).kmh + ' km/h · sail across or downwind') +
            row(
              button('sail', a.sail ? 'Lower sail' : 'Raise sail', true, a.torn),
              button('pour', 'Pour a can', false, !r.boat.cans),
              button('signal', r.gear.radio === 2 ? 'Call on VHF' : 'Signal'),
            ) +
            (r.boat.engine === 'flooded'
              ? button('dry', 'Dry the engine · 40 min', false, a.drying > 0)
              : '') +
            hint('F · sail    Q / E · trim    R · row    Space · wait') +
            hint('Tow due by ' + g.sky.clock(a.rescue || r.t + 1200) + ' · from Tk 600') +
            button('wait', 'Wait for a tow') +
            button('resume', 'Back to sea'),
        )
        break
      }
      case 'tools':
        html = card(
          'Fishing gear',
          line('Depth', g.depth.toFixed(1) + ' m') +
            line('Moon', pct(g.sky.moon(r.t))) +
            row(
              button('gear-cast', 'Cast · under 12 m'),
              button('gear-line', 'Line · over 8 m'),
              button('gear-stake', g.stake ? 'Lift stakes' : 'Stake · high tide'),
            ) +
            hint('Drift net · E near a shoal. After dark use L over glow, wait and dip.') +
            button('resume', 'Back to sea', true),
        )
        break
      case 'trade': {
        const p = g.pickup!,
          k = p.kind
        html = card(
          ADRIFT[k].t,
          (k === 'trawler' || k === 'fuelboat'
            ? row(
                button(
                  'trade-buy',
                  p.l + ' L · Tk ' + p.tkPerL + ' / L',
                  true,
                  !p.l || r.money < p.tkPerL || r.boat.diesel >= 40,
                ),
              )
            : '') +
            (k === 'trawler'
              ? row(
                  button('trade-swap', '5 kg fish for 8 L', false, holdKg(r) < 5),
                  button('trade-ice', '5 kg fish for 20 kg ice', false, holdKg(r) < 5),
                  button('trade-news', 'Fleet news'),
                )
              : k === 'fuelboat'
                ? ''
                : button(
                    'trade-take',
                    k === 'broken'
                      ? 'Share 5 litres'
                      : k === 'turtle'
                        ? 'Free turtle'
                        : k === 'dolphins'
                          ? 'Follow'
                          : 'Take aboard',
                    true,
                    k === 'broken' && r.boat.diesel < 5,
                  )) +
            button('resume', 'Leave'),
        )
        break
      }
      case 'lost':
        html = card(
          'Washed ashore',
          body('Five hours later · ' + esc(g.near?.en || 'on the coast')) +
            body('The arotdar stands you another shampan. Your catch is gone.') +
            line('Added to the debt', 'Tk 30,000') +
            line('Boats left', String(r.boats)) +
            resume,
        )
        break
      case 'retire':
        html = card(
          'End this run?',
          body('Your score will go into Past runs.') + row(button('end', 'Sell and finish', true), back),
        )
        break
      case 'end': {
        r.over ??= { at: g.port?.en || 'Kuakata', bn: g.port?.bn || '', t: r.t }
        const record = summary(r, Date.now()),
          rank = this.saves.addRun(record)
        this.active = false
        this.saves.clearRun()
        html = card(
          'Kuakata · ' + (r.boats ? 'Boat sold' : 'Washed ashore'),
          '<div class="t-big must">' +
            money(record.score) +
            '</div><canvas id="route" width="252" height="96" class="px"></canvas>' +
            body(
              record.days +
                ' days · ' +
                record.kg +
                ' kg · ' +
                record.km +
                ' km · ' +
                record.storms +
                ' storms',
            ) +
            hint(record.seed + ' · ' + (rank ? 'Place ' + rank : 'Run ended') + ' · tanziro.com') +
            row(
              button('new', 'New run', true),
              button('png', 'Save card'),
              button('export', 'Export'),
              button('history', 'Past runs'),
            ),
        )
        break
      }
      case 'history': {
        const rows = this.saves.runs()
        html = card(
          'Past runs',
          (rows.length
            ? rows
                .map((q, i) =>
                  row(
                    title(money(q.score)),
                    hint(esc(q.seed) + ' · ' + esc(q.season) + (q.gentle ? ' · gentle' : '')),
                    button('again' + i, 'Sail again'),
                  ),
                )
                .join('')
            : hint('Your first finished run will appear here.')) +
            row(button('export', 'Export'), button('import', 'Import'), button('title', 'Title')) +
            '<input type="file" hidden id="load" accept="text/plain">' +
            hint(
              'Safari can clear saves after seven days of browser use without a visit. Import adds past runs only.',
            ) +
            body(this.info),
        )
        break
      }
      case 'help':
        html = card(
          'Your first catch',
          guide.map((t) => body(t)).join('') +
            hint('Shift · cruise    C · pour can    M · chart    Esc · pause') +
            back,
        )
        break
      case 'settings':
        html = card(
          'Settings',
          row(
            ...Object.entries(labels).map(([k, v]) =>
              button('option-' + k, v + ' · ' + (options[k as keyof typeof labels] ? 'On' : 'Off')),
            ),
          ) + row(button('controls', 'Change keys'), back),
        )
        break
      case 'controls':
        html = card(
          bindTo.current ? 'Press a new key' : 'Change keys',
          row(
            ...Object.entries(commands).map(([k, v]) =>
              button('bind-' + k, v + ' · ' + keyName(k), bindTo.current === k),
            ),
          ) + row(button('reset', 'Reset keys'), button('settings', 'Settings')),
        )
        break
      case 'about':
        html = card(
          'Kuakata · credits',
          body(about) +
            hint(
              'Home waters use geoBoundaries gbOpen Bangladesh ADM4. Bangladesh Bureau of Statistics and OCHA ROAP. The outline was joined, converted to a distance field and the Alipur canal drawn in. Runfola et al. (2020), PLoS ONE 15(4), e0231866.',
            ) +
            '<a class="t-body skyc" href="https://creativecommons.org/licenses/by/3.0/igo/" target="_blank" rel="noopener">Creative Commons Attribution 3.0 IGO</a>' +
            hint('Jersey 10 and 15 by Sarah Cadigan-Fried. Anek Bangla by Ek Type. SIL Open Font License.') +
            hint(
              'Pixelarticons by Gerrit Halfmann and Three.js · MIT. Other icons, models, map, rules and interface by tanziro.com.',
            ) +
            hint('Original music and synthesized sound effects · CC0.') +
            body(
              'Weather signals, closed seasons and prices follow real ones, made simpler. This is a game: never use it to plan a trip to sea.',
            ) +
            back,
        )
        break
      case 'chart':
        html = card(
          'Chart · north up',
          '<canvas id="chart" class="px" width="384" height="208"></canvas>' +
            hint('Tap to mark · ring shows diesel return range') +
            row(
              button('closer', '+'),
              button('farther', '−'),
              button('center', 'Boat'),
              button('home', 'Home waters'),
              back,
            ) +
            row(
              '<input class="t-body" id="note" placeholder="Name this mark" maxlength="28">',
              button('mark', 'Save mark', true),
              button('clear', 'Clear course'),
            ) +
            r.notes.map((p, i) => row(button('go-' + i, esc(p.text)), button('del-' + i, 'Remove'))).join(''),
        )
        break
      case 'jobs': {
        const j = r.trip
        if (j)
          html = card(
            'Your trip',
            title(instruction(g)) +
              hint(j.stages.map((s) => s.kind + ' · ' + s.at).join(' → ')) +
              hint(j.twists.map((k) => TWISTS[k].t).join(' · ')) +
              line(j.by ? 'Due ' + g.sky.clock(j.by) : 'No deadline', money(j.pay)) +
              row(button('drop', 'Leave job'), resume),
          )
        else {
          this.board = g.offers
          html = card(
            'Work at ' + g.landing!.en,
            this.board
              .map(
                (q, i) =>
                  '<div class="p-slot col g4 offer">' +
                  line(['Calm', 'Fair', 'Bold'][i] + ' · ' + jobName[q.type], money(q.pay)) +
                  body(
                    [
                      q.p.what,
                      q.p.fish,
                      q.p.kg ? q.p.kg + ' kg' : '',
                      q.p.n ? q.p.n + ' people' : '',
                      q.p.camp,
                      q.p.to || q.p.at,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  ) +
                  hint(
                    q.kms +
                      ' km · ' +
                      q.hours +
                      ' h · ' +
                      q.diesel +
                      ' L' +
                      (q.by ? ' · due ' + g.sky.clock(q.by) : '') +
                      (q.premium ? ' · ' + q.premium + '× price' : ''),
                  ) +
                  (q.twists.length ? body(q.twists.map((k) => TWISTS[k].t).join(' · '), 'ora') : '') +
                  button('take-' + i, 'Take ' + ['calm', 'fair', 'bold'][i] + ' trip', !i) +
                  '</div>',
              )
              .join('') + button('resume', 'Leave'),
          )
        }
        break
      }
      case 'yard': {
        html = card(
          'Boatyard · ' + money(r.money),
          Object.keys(GEAR)
            .map((name) => {
              const k = name as keyof typeof GEAR,
                gear = GEAR[k],
                i = r.gear[k],
                next = gear.steps[i + 1]
              return (
                '<div class="row sp g12"><div class="col">' +
                title(gear.name) +
                hint(next ? next.t + ' · ' + benefit[k] : gear.steps[i].t + ' · fitted') +
                '</div>' +
                (next ? button('buy-' + name, money(next.tk), false, next.tk > r.money) : '') +
                '</div>'
              )
            })
            .join('') +
            row(
              button('repair', 'Patch 10% · up to Tk 900', false, r.boat.hull >= 1),
              button('port', 'At the arot'),
            ) +
            hint(this.info),
        )
        break
      }
      case 'sort': {
        const q = r.sort!
        html = card(
          'Sort the catch',
          q.items
            .map((i) =>
              row(fish(i.k), title(SPECIES[i.k].en), hint(i.size || SPECIES[i.k].kind), title(i.kg + ' kg')),
            )
            .join('') +
            (q.back.length
              ? body(
                  g.closed
                    ? 'Sea closed · all fish returned alive'
                    : 'Protected hilsa returned alive · closed season',
                  'mintc',
                )
              : '') +
            line('Hold space', (this.game.cap - holdKg(r)).toFixed(1) + ' kg') +
            line('Ice', r.ice.toFixed(1) + ' kg') +
            (q.turtle
              ? '<button class="btn p-mustard" data-key="KeyE">Hold E · free turtle · 2 s</button>'
              : button('stow', q.kg ? 'Stow ' + q.kg + ' kg' : 'Empty net · back to sea', true)),
        )
        break
      }
      case 'port': {
        const p = g.port!,
          unit = fuelPrice(r.seed, g.sky, p, r.t),
          available = this.stock()
        html = card(
          p.en + ' · Arot',
          row(title(money(r.money), 'must'), hint('Owe ' + money(r.dadon))) +
            line('Catch · ' + pct(holdFresh(r)) + ' fresh', holdKg(r) + ' kg') +
            (r.hold.length ? button('bid', 'Hear the buyers', true) : '') +
            line('Diesel · ' + r.boat.cans + ' spare cans', r.boat.diesel.toFixed(1) + ' L') +
            row(
              button('fuel', '5 L · ' + money(unit * 5), false, !available),
              button('can', 'Spare · ' + money(unit * 10), false, available < 10),
            ) +
            row(button('yard', 'Boatyard'), button('jobs', r.trip ? 'Your trip' : 'Find work')) +
            row(
              button('ice', '20 kg ice · Tk 80'),
              button('meal', 'Meal · Tk 120'),
              button('wood', 'Firewood · Tk 60'),
            ) +
            hint(
              this.info ||
                (available
                  ? available >= 900
                    ? 'Fuel in stock'
                    : available + ' L left'
                  : 'No diesel today'),
            ) +
            button('resume', 'Cast off', !r.hold.length),
        )
        break
      }
      case 'bid': {
        const q = r.hold[0]
        html = card(
          'Call ' + (this.bid + 1) + ' of 3',
          row(fish(q.k), title(SPECIES[q.k].en), body(q.kg + ' kg')) +
            line('Offer', money(this.offer()) + ' / kg') +
            button('sell', 'Take this call', true) +
            (this.bid < 2 ? hint('Next buyer in 2 seconds') : button('port', 'Keep it')),
        )
        if (this.bid < 2)
          this.timer = window.setTimeout(() => {
            this.bid++
            this.show('bid')
          }, 2000)
        break
      }
      case 'receipt':
        html = card(
          'Sale at ' + g.port!.en,
          this.info +
            row(
              button('port', 'At the arot'),
              r.hold.length ? button('bid', 'Next lot', true) : button('resume', 'Cast off', true),
            ),
        )
        break
    }
    menu.innerHTML = html
    if (page === 'end') this.route()
    if (page === 'chart') this.chart()
  }
  route() {
    const r = this.game.run,
      c = el('route') as HTMLCanvasElement,
      ctx = c.getContext('2d')!,
      pts = [...r.track, r.boat]
    const xs = pts.map((p) => p.x),
      zs = pts.map((p) => p.z),
      x = (Math.min(...xs) + Math.max(...xs)) / 2,
      z = (Math.min(...zs) + Math.max(...zs)) / 2
    const m = Math.max(8, (Math.max(...xs) - x) / 115, (Math.max(...zs) - z) / 40)
    drawMap(this.game.world, c, x, z, m)
    ctx.strokeStyle = C.mustard
    ctx.lineWidth = 2
    ctx.beginPath()
    for (const p of pts) ctx.lineTo(126 + (p.x - x) / m, 48 + (p.z - z) / m)
    ctx.stroke()
  }
  chart() {
    const c = el('chart') as HTMLCanvasElement,
      b = this.game.run.boat
    chartView(this.game, c, b.x + this.mx, b.z + this.mz, this.zoom, this.mark)
    c.onclick = (e) => {
      const box = c.getBoundingClientRect()
      this.mark = {
        x: b.x + this.mx + ((e.clientX - box.left) / box.width - 0.5) * c.width * this.zoom,
        z: b.z + this.mz + ((e.clientY - box.top) / box.height - 0.5) * c.height * this.zoom,
      }
      this.chart()
    }
  }
  offer() {
    const { run: r, sky, port: p } = this.game,
      q = r.hold[0]
    if (q.premium) return Math.round(price(r.seed, sky, p!, q.k, r.t, r.sold) * q.premium)
    return bids(r.seed, r.t, p!, q, price(r.seed, sky, p!, q.k, r.t, r.sold))[this.bid]
  }
  stock() {
    const { run: r, sky, port: p } = this.game
    if (twist(this.game.run, 'thin') && p?.id !== r.place) return 0
    const key = p!.id + sky.dayOf(r.t)
    return (r.stock[key] ??= fuelStock(r.seed, sky, p!, r.t))
  }
  click(id: string) {
    const g = this.game,
      r = g.run,
      b = r.boat
    if (id === 'png') {
      saveCard(r)
      return
    }
    if (id.startsWith('bind-')) {
      bindTo.current = id.slice(5)
      this.show('controls')
      return
    }
    bindTo.current = ''
    if (id === 'reset') {
      options.keys = {}
      this.saves.saveSettings(options)
      this.show('controls')
      return
    }
    if (id.startsWith('option-')) {
      const k = id.slice(7) as keyof typeof labels
      options[k] = !options[k]
      applySettings()
      this.saves.saveSettings(options)
      this.show('settings')
      return
    }
    if (id.startsWith('take-')) {
      r.place = g.landing!.id
      accept(g, this.board[+id.slice(5)])
      return
    }
    if (id === 'drop') {
      act.done(r, false)
      r.job.towing = false
      this.save()
      this.show('')
      return
    }
    if (id.startsWith('buy-') || id === 'repair') {
      if (id === 'repair') {
        const amt = Math.min(10, Math.ceil((1 - b.hull) * 100), Math.floor(r.money / PRICES.hullPer1pct))
        act.spend(r, amt * PRICES.hullPer1pct)
        b.hull = Math.min(1, b.hull + amt * 0.01)
      } else act.buy(r, id.slice(4) as keyof typeof GEAR)
      this.info = 'Hull ' + pct(b.hull)
      this.save()
      this.show('yard')
      return
    }
    if (id === 'chart') {
      this.mx = this.mz = 0
    }
    if (
      ['mark', 'clear', 'center', 'closer', 'farther', 'home'].includes(id) ||
      id.startsWith('go-') ||
      id.startsWith('del-')
    ) {
      if (id === 'mark') {
        const text = (el('note') as HTMLInputElement).value.trim() || 'Mark ' + (r.notes.length + 1)
        const { x, z } = this.mark || b
        r.notes.push({ x, z, text })
        this.mark = { x, z }
      }
      if (id === 'clear') this.mark = undefined
      if (id === 'center') this.mx = this.mz = 0
      if (id === 'home') {
        this.mx = 1300 - b.x
        this.mz = -200 - b.z
        this.zoom = 34
      }
      if (id === 'closer') this.zoom = Math.max(2, this.zoom / 2)
      if (id === 'farther') this.zoom = Math.min(50, this.zoom * 2)
      if (id.startsWith('go-')) this.mark = r.notes[+id.slice(3)]
      if (id.startsWith('del-')) {
        r.notes.splice(+id.slice(4), 1)
        this.mark = undefined
      }
      this.save()
      this.show('chart')
      return
    }
    if (id.startsWith('camp-')) {
      g.camp(id.slice(5))
      return
    }
    if (id.startsWith('gear-')) {
      g.gear(id.slice(5))
      return
    }
    if (id.startsWith('trade-')) {
      g.trade(id.slice(6))
      return
    }
    if (id === 'dry') {
      r.rig.drying = SAIL.dry
      r.strength = Math.max(0, r.strength - 0.1)
      g.anchor()
      g.say('Drying · hold Space to wait')
      id = 'resume'
    }
    if (id === 'sail') {
      this.show('')
      this.press('KeyF')
      return
    }
    if (id === 'pour') {
      act.can(r)
      id = 'resume'
    }
    if (id === 'signal') {
      g.signal()
      this.show('adrift')
      return
    }
    if (id === 'wait') {
      g.anchor()
      g.say('Hold Space to wait for a tow')
      id = 'resume'
    }
    if (id === 'export') {
      download('kuakata.txt', this.saves.exportAll())
      return
    }
    if (id === 'import') {
      const f = el('load') as HTMLInputElement
      f.onchange = async () => {
        const file = f.files?.[0]
        if (!file) return
        try {
          const result = this.saves.importAll(await file.text())
          this.info = result.ok ? 'Added ' + result.added + ' past runs' : 'Unreadable file'
        } catch {
          this.info = 'Unreadable file'
        }
        this.show('history')
      }
      f.click()
      return
    }
    if (id.startsWith('again')) {
      const row = this.saves.runs()[Number(id.slice(5))]
      if (!row || !Object.hasOwn(seasons, row.season)) return
      this.show('new')
      ;(el('seed') as HTMLInputElement).value = row.seed
      ;(el('season') as HTMLSelectElement).value = row.season
      ;(el('gentle') as HTMLInputElement).checked = !!row.gentle
      return
    }
    if (id === 'back') id = this.active ? (this.page === 'chart' ? 'resume' : 'pause') : 'title'
    if (id === 'resume') {
      this.show(r.sort ? 'sort' : '')
      return
    }
    if (id === 'start') {
      const seed = (el('seed') as HTMLInputElement).value.trim().replace(/[^\w-]/g, '') || newSeed()
      this.launch(
        startRun(
          seed,
          (el('season') as HTMLSelectElement).value as Season,
          (el('gentle') as HTMLInputElement).checked,
          (el('who') as HTMLSelectElement).value,
        ),
      )
      return
    }
    if (id === 'title') {
      this.save()
      this.active = false
    }
    if (id === 'stow') {
      g.stow()
      return
    }
    if (id === 'bid') this.bid = 0
    if (id === 'sell') {
      const result = settle(r.hold[0], this.offer(), r.t, iced(r), r.dadon)
      act.sell(r, 0, result, g.port!.id)
      this.save()
      this.info =
        line('Gross', money(result.gross)) +
        line('Arotdar', money(result.cut)) +
        line('Debt paid', money(result.dadon)) +
        line('Yours', money(result.tk))
      this.show('receipt')
      return
    }
    this.info = ''
    if (['fuel', 'can', 'ice', 'meal', 'wood'].includes(id)) {
      const p = g.port!,
        unit = fuelPrice(r.seed, g.sky, p, r.t),
        available = this.stock(),
        k = p.id + g.sky.dayOf(r.t)
      let ok = false
      if (id === 'fuel') {
        const l = act.fuel(r, Math.min(5, available), unit)
        r.stock[k] -= l
        ok = l > 0
      }
      if (id === 'can' && b.cans < 2 && available >= 10 && act.spend(r, 10 * unit)) {
        b.cans++
        r.stock[k] -= 10
        ok = true
      }
      if (id === 'ice' && act.spend(r, 20 * PRICES.icePerKg)) {
        r.ice += 20
        ok = true
      }
      if (id === 'meal' && act.spend(r, PRICES.mealTk)) {
        act.eat(r)
        ok = true
      }
      if (id === 'wood' && act.spend(r, 60)) {
        r.wood += 8
        ok = true
      }
      this.info = ok
        ? 'Loaded · ' + r.ice.toFixed(1) + ' kg ice · ' + r.wood + ' kg wood'
        : 'No room or not enough taka'
      this.save()
      id = 'port'
    }
    this.show(id)
  }
  press(code: string) {
    const g = this.game,
      r = g.run
    if (this.page) {
      if (code === 'Rebound') {
        this.saves.saveSettings(options)
        this.show('controls')
        return
      }
      if (code === 'Escape' && this.page !== 'sort')
        this.click(
          this.page === 'pause' ? 'resume' : this.page === 'bid' || this.page === 'receipt' ? 'port' : 'back',
        )
      if (code === 'KeyM' && this.page === 'chart') this.click('back')
      if (code === 'KeyE' && this.page === 'sort') g.stow()
      if (code === 'KeyE' && this.page === 'bid') this.click('sell')
      return
    }
    if (code === 'Escape') {
      this.save()
      this.show('pause')
    }
    if (code === 'KeyH' && g.ashore && !r.camp) g.camp('land')
    if (code === 'KeyJ' && (r.trip || g.landing)) this.show('jobs')
    if (code === 'KeyG' && !r.camp) this.show('tools')
    if (code === 'KeyL' && !r.camp) g.toggleLamp()
    if (code === 'KeyF' && g.dead && !r.rig.torn) {
      r.rig.sail = !r.rig.sail
      g.anchor(false)
    }
    if (code === 'KeyX') {
      r.weather.drogue = !r.weather.drogue
      g.say(r.weather.drogue ? 'Sea anchor out' : 'Sea anchor in')
    }
    if (code === 'KeyM') this.show('chart')
    if (code === 'KeyC' && act.can(r)) {
      g.say('Can poured')
      this.save()
    }
    if (code === 'KeyE' && r.net?.phase === 'haul' && options.tap) {
      this.tapping = !this.tapping
      return
    }
    if (code === 'KeyE' && !r.rig.sail && !r.rig.foul) g.begin()
    if (!r.net || r.net.phase === 'shoot') {
      if (code === 'KeyW' || code === 'KeyS') r.move.fast = false
      if (code === 'ShiftLeft') {
        g.cruise = !g.cruise
        r.move.fast = false
      }
      if (code === 'KeyS') g.cruise = false
      if (code === 'Space' && !r.move.fast) g.anchor()
    }
  }
  hud() {
    if (this.page) return
    const g = this.game,
      { run: r, world, sky } = g,
      { boat: b, t, move: m, net: n } = r,
      p = world.region(b.x, b.z),
      wind = sky.wind(t)
    updatePanel('location', sign(p.bn, p.en, sky.date(sky.dayOf(t)) + ' · ' + wind.kmh + ' km/h wind'))
    if (Math.floor(t / 8) !== this.last) {
      this.last = Math.floor(t / 8)
      const at = Array.from({ length: 180 }, (_, i) => this.last * 8 - 120 + i * 8),
        w = g.warning,
        ix = (v: number) => Math.round((v - this.last * 8 + 120) / 8)
      el('strip').innerHTML = tide(
        {
          by: r.trip?.by && ix(r.trip.by) > 0 && ix(r.trip.by) < 180 ? ix(r.trip.by) : null,
          storm: w && ix(w.start) < 180 ? [ix(w.start), ix(w.end)] : null,
          clock: sky.clock(t),
          tide: at.map(sky.tide),
          night: at.map((u) => +(sky.light(u) === 'night')),
          next: sky.tideNext(t),
        },
        { day: 'Day ' + (sky.dayOf(t) + 1) },
      )
    }
    const clock = el('strip').querySelector('.t-title')!,
      time = sky.clock(t)
    if (clock.textContent !== time) clock.textContent = time
    updatePanel('wallet', purse(money(r.money), 'Owe ' + money(r.dadon)))
    updatePanel(
      'boat',
      helm({
        meters: [b.diesel / BOAT.tankL, b.hull, r.strength, r.ice / 20],
        v: Math.round(Math.abs(m.v) * 0.6),
        note: m.grounded
          ? 'Aground'
          : m.fast
            ? 'At anchor'
            : m.v > 10
              ? 'Cruise'
              : b.diesel.toFixed(1) + ' L',
        low: b.diesel < 8,
      }),
    )
    updatePanel('catch', r.hold.length ? hold(holdKg(r) + ' kg', g.cap, holdFresh(r)) : '')
    const s = g.shoals[0],
      port = r.hold.length && !r.trip ? g.homePort : undefined
    const end = this.mark || (g.job && g.job.kind !== 'catch' ? g.job : port)
    const target = end ? this.routeGuide.next(world, b, end, sky.tide(t), t) : s
    if (!end) this.routeGuide.id = ''
    const gap = end
      ? this.routeGuide.path.reduce((sum, p, i, path) => sum + distance(p, i ? path[i - 1] : b), 0)
      : s?.d || 0
    const arrow = target
      ? '<svg width="20" height="20" viewBox="0 0 20 20" style="transform:rotate(' +
        Math.atan2((target.x - b.x + target.z - b.z) / Math.sqrt(3), target.x - b.x - target.z + b.z) +
        'rad)"><path fill="currentColor" d="M1 8h9V2l9 8-9 8v-6H1z"/></svg>'
      : ''
    const w = g.warning,
      h = r.weather
    document.body.classList.toggle('hauling', n?.phase === 'haul')
    document.body.classList.toggle('canAct', !!g.prompt)
    const danger = h.height > BOAT.waveOkM
    const warn =
      (w
        ? (w.sure ? w.name + (w.signal ? ' · signal ' + w.signal : '') : 'Storm signs') +
          ' · ' +
          sky.clock(w.start) +
          ' · '
        : '') +
      (danger
        ? 'Bow into wind · ' + h.height.toFixed(1) + ' m · wave in ' + Math.ceil(h.until) + ' s'
        : h.surf
          ? h.set < 7
            ? 'Surf · ' + (h.set + 1) + ' of 7'
            : 'Surf · lull'
          : '') +
      (b.water > 0.005 ? ' · water ' + pct(b.water) : '')
    const weather = el('weather'),
      details = warn || h.drogue
    if (details && !weather.firstChild)
      weather.innerHTML =
        '<div class="row g8 p-ink"><span class="t-body"></span><button class="btn p-paper" data-key="KeyB">B · Bail</button><button class="btn p-paper" data-key="KeyX">X · Drogue</button></div>'
    if (!details) weather.replaceChildren()
    else {
      const text = weather.querySelector('span')!
      text.textContent = warn + (h.drogue ? ' · holding bow' : '')
      text.classList.toggle('red', danger && h.until < 3)
    }
    const rig = r.rig
    const tools = el('gear'),
      gearUI = r.camp
        ? button('camp-return', 'Aboard')
        : (g.landing || r.trip ? button('jobs', r.trip ? 'Trip' : 'Work') : '') +
          (g.ashore ? button('camp-land', 'Ashore') : '') +
          (g.dead
            ? '<button class="btn p-paper" data-act="adrift">Adrift</button><button class="btn p-paper" data-key="KeyR">Row</button>' +
              (rig.sail
                ? '<button class="btn p-paper" data-key="KeyQ">−</button><button class="btn p-paper" data-key="KeyE">+</button>'
                : '')
            : '') +
          (g.night ? '<button class="btn p-paper" data-key="KeyL">Lamp</button>' : '') +
          (!n ? button('tools', 'Gear') : '')
    if (tools.dataset.view !== gearUI) {
      tools.innerHTML = gearUI
      tools.dataset.view = gearUI
    }
    const focus = r.camp
      ? r.camp.pitched
        ? 'At camp · E for camp'
        : g.spot.ground + ' · ' + g.spot.above + ' m above high water'
      : rig.notice
        ? rig.notice
        : rig.horn
          ? 'Vessel crossing · slow'
          : rig.drying > 0
            ? 'Drying · ' + Math.ceil(rig.drying) + ' min'
            : rig.sail
              ? 'Sail · trim ' +
                Math.round((rig.trim * 180) / Math.PI) +
                '° · wind to ' +
                Math.round(((wind.to * 180) / Math.PI + 450) % 360) +
                '°'
              : g.dead
                ? 'Rescue by ' + sky.clock(rig.rescue) + ' · hold Space'
                : rig.lamp
                  ? 'Gathering · ' +
                    Math.min(70, Math.round(rig.lit)) +
                    ' / 70 min · moon ' +
                    pct(sky.moon(t))
                  : g.pickup
                    ? ADRIFT[g.pickup.kind].t
                    : n
                      ? n.phase === 'shoot'
                        ? 'Cross the shoal · ' + pct(n.cover)
                        : n.phase === 'soak'
                          ? 'Soaking · ' + Math.floor(n.soak) + ' min · hold Space to wait'
                          : (falling(n) ? 'Pull' : 'Rest') +
                            ' · ' +
                            pct(n.pulled) +
                            ' · strain ' +
                            bar(n.strain, C.orange)
                      : this.mark
                        ? arrow + 'Mark · ' + (gap / 100).toFixed(1) + ' km'
                        : r.trip
                          ? arrow + instruction(g)
                          : g.closed
                            ? 'Sea closed to fishing'
                            : g.port
                              ? g.port.en + ' · sell and load'
                              : !r.sets && m.fast && !r.trip && t < 340
                                ? arrow +
                                  'Push off · ' +
                                  (matchMedia('(pointer:coarse)').matches ? 'Ahead' : keyName('KeyW'))
                                : target
                                  ? arrow + (port?.en || 'Shoal') + ' · ' + (gap / 100).toFixed(1) + ' km'
                                  : 'Look for birds'
    updatePanel(
      'hint',
      '<div class="row g8 p-ink t-title">' + (this.failed ? 'Cannot save' : g.message || focus) + '</div>',
    )
    updatePanel(
      'keys',
      r.sets >= 3 && !n
        ? ''
        : keys(
            n
              ? [
                  [keyName('KeyE'), g.prompt],
                  [keyName('Space'), 'Wait'],
                ]
              : [
                  [keyName('KeyW') + ' ' + keyName('KeyS'), 'Ahead / back'],
                  [keyName('KeyA') + ' ' + keyName('KeyD'), 'Steer'],
                  [keyName('ShiftLeft'), 'Cruise'],
                  [keyName('KeyM'), 'Chart'],
                ],
          ),
    )
    const action = el('action')
    const label = g.prompt ? keyName('KeyE') + ' · ' + (this.tapping ? 'Release' : g.prompt) : ''
    if (!label) action.replaceChildren()
    else if (!action.firstChild)
      action.innerHTML = '<button data-key="KeyE" class="btn p-mustard">' + label + '</button>'
    else if (action.textContent !== label) action.firstChild.textContent = label
    const map = el('map') as HTMLCanvasElement
    drawMap(world, map, b.x, b.z)
    const pen = map.getContext('2d')!
    if (target) {
      pen.strokeStyle = C.paper
      pen.setLineDash([2, 2])
      pen.beginPath()
      pen.moveTo(31, 31)
      for (const q of end ? this.routeGuide.path : [target])
        pen.lineTo(31 + (q.x - b.x) / 12, 31 + (q.z - b.z) / 12)
      pen.stroke()
      pen.fillStyle = C.mustard
      pen.fillRect(30 + (target.x - b.x) / 12, 30 + (target.z - b.z) / 12, 3, 3)
    }
    ;(el('hud').querySelector('[data-name=You]') as SVGElement).style.transform =
      'rotate(' + (Math.PI - b.ry) + 'rad)'
  }
}
const jobName: Record<string, string> = {
  order: 'Fish order',
  ice: 'Ice for the fleet',
  visitors: 'Visitors',
  shutki: 'Drying racks',
  supplies: 'Supplies',
  nightcatch: 'Night catch',
  medicine: 'Medicine',
  lostnet: 'Lost net',
  tow: 'Tow a boat',
  deep: 'Far ground',
}
const benefit: Record<string, string> = {
  net: 'cross more fish',
  lamp: 'gather a wider shoal',
  engine: 'more speed, less flooding',
  hull: 'reduce wave damage',
  hold: 'keep ice longer',
  radio: 'hear warnings earlier',
  camp: 'rest better at camp',
}
