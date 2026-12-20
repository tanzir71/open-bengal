import './ui/play.css'
import './ui/menu.css'
import { titleScreen, newScreen, button, card } from './ui/screens'
import { Sound } from './audio/sound'
import { prefs, applySettings, mapKey, settings, remap, credits } from './ui/settings'
import { weather } from './sim/weather'
import { workshop, fare, rideName } from './ui/shop'
import { LOOM } from './tuning'
import { market } from './ui/trade'
import { freshBid, handleAuction, stage, auction, oath, story, stories } from './sim/auction'
import { plotCard, buildCard, book, cloth, office, causes, changes, town } from './ui/land'
import { MOTIFS, CAUSES } from './tuning'
import { SINCE } from './jobs/generator'
import { orderFunds, board, strip, account, past, share, result, download } from './ui/board'
import { jobText, stageText } from './jobs/text.en'
import { short } from './jobs/money'
import { work } from './sim/work'
import { summary, offersFor, act, newRun, type Job } from './jobs/run'
import { newSeed } from './jobs/rng'
import { makeSaves, autosave } from './jobs/save'
import { DAY, THREAD, STREET, HIGHWAY } from './tuning'
import { Life, readyToKnot } from './sim/street'
import { places, dist } from './world/map'
import * as T from 'three'
import { ERAS, HOME } from './tuning'
import { loadTown } from './world/world.js'
import { Street } from './world/map'
import { catalog } from './render/models'
import { View } from './render/view'
import { start, atLoom } from './sim/walk'
import { panelCss, icon } from './ui/pixel.js'
import { place, score, helm, band } from './ui/parts.js'
import { chart } from './ui/chart'
import { direction, listen } from './ui/input'
const el = (id: string) => document.getElementById(id)!
const menu = el('menu'),
  hud = el('hud')
let view: View,
  world: Street,
  mode = 'loading',
  selected = 2
let run = newRun({ seed: newSeed() })
let p = start(),
  life: Life,
  seed = '',
  who = 'f',
  playing = false,
  warning = 0
const saves = makeSaves()
function narrative() {
  const n = story(run)
  if (n < 0) return
  run.told ??= []
  run.told.push(n)
  if (n === 7) {
    p.cut = -1
    life.farewell = prefs.still ? 0 : 2
    for (const m of life.menders) {
      m.state = 'follow'
      m.ry = Math.atan2(p.x - m.x, p.z - m.z)
    }
    save()
  }
  const note = el('notice')
  clearTimeout(warning)
  note.className = 'row g8 p-paper'
  note.innerHTML = `<img class="px" src="img/f_munshi.png" alt="Munshi"><span>${stories[n]}</span>${button('dismiss', '×')}`
  warning = window.setTimeout(() => action('dismiss'), 4800)
}
let targetId = -1,
  previewKind = '',
  compareYear = 0,
  rideTime = 0,
  rideEnd = () => {},
  rideCards: string[] = []
let compareQueue = Promise.resolve()
function focusPlot() {
  const id = nearby()
  if (id >= 0 && places()[id].kind === 'plot') show('plot', plotCard(run, id))
}
async function refreshLand() {
  save()
  world = new Street(run)
  life.world = world
  show('loading', 'The town is changing…')
  await view.enter(run, p, run.who, weather(run).season)
  show('play')
}
function setSplit(x: number) {
  view.split = Math.min(0.98, Math.max(0.02, x))
  const seam = document.querySelector<HTMLElement>('.seam')
  if (seam) seam.style.left = view.split * 100 + '%'
}
function compare() {
  view.wide = true
  compareYear = run.era
  view.split = 0.5
  show(
    'compare',
    `<div class="seam">${band(innerHeight, { tall: true, at: run.era })}</div>
 <div class="p-ink row g12 caption"><span>Untouched</span><button id="cy" data-act="year" class="must t-title" aria-label="Next year">${ERAS[run.era].year}</button><span>Your town</span><span class="desktop">A / D · slide &nbsp; 1–6 · year</span>${button('release', 'Back')}</div>`,
  )
  const bar = document.querySelector<HTMLElement>('.seam')!
  bar.onpointerdown = (e) => bar.setPointerCapture(e.pointerId)
  bar.onpointermove = (e) => {
    if (bar.hasPointerCapture(e.pointerId)) setSplit(e.clientX / innerWidth)
  }
  setSplit(0.5)
}
function ride(prior: number, done: () => void) {
  rideEnd = () => {
    view.town.arrival = 1
    view.wide = false
    view.draw(p, 1, 0)
    done()
  }
  rideTime = 0
  view.wide = true
  rideCards = changes(run)
  if (!rideCards.length) rideCards = [ERAS[run.era].title]
  show(
    'ride',
    `<div class="p-ink caption col g8">${band(Math.min(420, innerWidth - 72), { at: prior, to: run.era })}<span class="t-big">${ERAS[prior].year} → ${ERAS[run.era].year}</span><span id="ripple"></span>${button('skip', 'Skip')}</div>`,
  )
}
let offers: Job[] = [],
  row: ReturnType<typeof summary>
function nearby() {
  let best = 13,
    id = -1
  for (const s of places()) {
    if (s.kind === 'mosque' || SINCE[s.kind] > run.era || dist(s, p) >= best) continue
    if (s.kind === 'plot' && town(run)[s.id].state === 'river') continue
    best = dist(s, p)
    id = s.id
  }
  return atLoom(p) ? run.loom : id
}
function jobs() {
  if (run.job) return details()
  const id = nearby()
  if (id < 0) return tell('Find work at the loom or a marked place')
  run.siteId = id
  offers = offersFor(places(), run).sort(
    (a, b) => Number(a.type === 'reclaim') - Number(b.type === 'reclaim'),
  )
  show('board', board(offers, run))
}
function details() {
  const j = run.job
  if (!j) return
  show(
    'job',
    card(
      jobText(j).title,
      `<p>${stageText(j, run.stage)} · Step ${run.stage + 1} of ${j.stages.length}</p><p>Take the cart with Space. Stop at each marked place. Hold E to board passengers.</p>${button('play', 'Back', 'mustard')}${button('quit', 'Leave job', 'red')}`,
    ),
  )
}
function finish() {
  row = summary(run, Date.now())
  saves.addRun(row)
  saves.clearRun()
  playing = false
  show('over', result(row))
}
function importFile() {
  const f = document.createElement('input')
  f.type = 'file'
  f.accept = '.txt'
  f.onchange = async () => {
    const file = f.files?.[0]
    if (!file || file.size > 2e6) return tell('Choose a Tana Poren save file')
    try {
      const s = await file.text()
      const res = saves.importAll(s, !saves.loadRun())
      if (!res.ok) throw Error()
      title()
      tell('Added ' + res.added + ' past runs. Existing runs kept.')
    } catch {
      tell('Could not read this save')
    }
  }
  f.click()
}
function openChart() {
  const target = run.job?.stages[run.stage] || places()[targetId]
  show(
    'chart',
    card(
      'Sonargaon · North up',
      `<canvas class="px" id="bigmap" width="608" height="476"></canvas>
 <p>White · You &nbsp; Gold · Loom, thread and destination &nbsp; Indigo · Stops</p>${button('play', 'Back')}`,
    ),
  )
  chart(el('bigmap') as HTMLCanvasElement, p, target, true)
}
const sound = new Sound()
let binding = ''
applySettings(saves.settings())
sound.enabled = prefs.sound
function inputAudio() {
  void sound.start().catch(() => {})
}
addEventListener('pointerdown', inputAudio, { once: true })
addEventListener('keydown', inputAudio, { once: true })
let canSave = saves.persistent
function snapshot() {
  if (!playing || run.over) return null
  run.thread = p
  if (!life.menders.some((m) => m.state === 'cut')) run.safePose = structuredClone(p)
  Object.assign(run, {
    street: {
      bid: life.bid,
      drops: life.drops,
      cargo: life.cargo,
      menders: life.menders,
      actors: life.actors,
      seq: life.seq,
    },
  })
  return run
}
autosave(saves, snapshot)
function save() {
  const data = snapshot()
  if (data && !saves.saveRun(data)) {
    canSave = false
    tell('Storage full · cannot save')
  }
}
function tell(line: string) {
  clearTimeout(warning)
  const o = el('notice')
  o.textContent = line
  o.className = 'p-ink'
  warning = window.setTimeout(() => {
    o.textContent = ''
    o.className = ''
  }, 2600)
}
function title() {
  playing = false
  show('title', titleScreen(saves.loadRun(), canSave))
}
function pause() {
  save()
  show(
    'pause',
    card(
      'Paused · ' + ERAS[run.era].year,
      `<p>${canSave ? 'Run saved here.' : 'This browser cannot save.'}</p>
 <p>WASD or arrows to walk. Shift to run. Space to take or park your cart. Hold Q to wind in slack. Hold E near a cut to tie a knot.</p>
 ${button('play', 'Continue', 'mustard')}${button('settings', 'Settings')}${button('title', 'Title screen')}`,
    ),
  )
}
async function begin(resume = false) {
  run = resume
    ? saves.loadRun()!
    : newRun({ seed: (el('seed') as HTMLInputElement).value.trim() || seed, who })
  run.open = ERAS.flatMap((e, i) => (e.opens <= run.dues.paid ? [i] : []))
  p = run.thread || start()
  if (
    resume &&
    run.safePose &&
    'street' in run &&
    (run.street as Life)?.menders?.some((m) => m.state === 'cut')
  ) {
    p = run.safePose
    ;(run.street as Life).menders = []
  }
  await enter()
  playing = true
  selected = 2
  save()
  if (resume) show('play')
  else loom()
}
function show(screen: string, content = '') {
  mode = screen
  document.body.className = screen
  if (screen !== 'play') action('dismiss')
  menu.className = screen
  menu.innerHTML = content
  hud.innerHTML = ''
  if (mode === 'play') update()
}
function loom() {
  show(
    'loom',
    place(ERAS[run.era].year, 'At the loom', 'House dues in ' + run.dues.inThrows + ' throws') +
      `<footer>${band(innerWidth, { open: run.open, at: run.era, to: selected })}
 <div class="years">${ERAS.map((e, i) => {
   const lock = !run.open.includes(i)
   return `<button data-act="era${i}" class="col p-${lock ? 'slot' : selected === i ? 'pick' : 'ink'}" ${lock ? 'disabled' : ''}>
 <img src="./img/e${i}.jpg" alt=""><span class="row sp t-head">${e.year}${lock ? icon('lock') : run.era === i ? ' •' : ''}</span>
 <span class="t-body">${e.title}</span><span class="t-body">${lock ? 'After ' + e.opens + ' dues' : short(run.purse[i]) + ' ' + e.coin}</span></button>`
 }).join('')}</div>
 <div class="row actions g16">${button('throw', icon('loom') + ' ' + (selected === run.era ? 'Stay the night' : 'Throw to ' + ERAS[selected].year), 'mustard')}${button('play', 'Step outside')}${button('j', 'Work')}${button('b', 'Land book')}${button('market', 'Market')}${run.era === 5 ? button('parts', 'Loom parts') : ''}</div></footer>`,
  )
}
async function enter(previousEra?: number) {
  show('loading', '<span class="t-head">Weaving ' + ERAS[run.era].year + '…</span>')
  world = new Street(run)
  life = new Life(run, p, world, tell)
  if (run.thread && 'street' in run) {
    const old = run.street as Partial<Life>
    for (const field of ['bid', 'drops', 'cargo', 'menders', 'actors', 'seq'] as const)
      if (old[field] != null) Object.assign(life, { [field]: old[field] })
  }
  await view.enter(run, p, run.who, weather(run).season, previousEra)
  view.street.draw(life)
  const w = weather(run)
  view.mood(w.mood)
  view.rain.update(w, p.x, p.z, run.dayS)
  view.draw(p, 1, 0)
}
async function jump(stranded = false) {
  const next = stage(run)
  if (run.job && !stranded && !(next?.kind === 'jump' && selected === next.p.era))
    return tell('Finish the job or leave it before a throw')
  sound.sample('shuttle', 0.85)
  const prior = run.era
  targetId = -1
  const news = (stranded ? act.strand(places(), run) : act.jump(places(), run, selected))!
  run.open = ERAS.flatMap((e, i) => (e.opens <= run.dues.paid ? [i] : []))
  if (run.over) return finish()
  if (!stranded && next?.kind === 'jump') act.stageDone(run)
  p = start()
  p.cart = !!run.job
  const forward = !prefs.still && prior < run.era
  await enter(forward ? prior : undefined)
  save()
  const done = () => (news.dues || news.rent ? show('account', account(run, news)) : show('play'))
  if (forward) ride(prior, done)
  else done()
  if (stranded) tell('Stranded · You wake at the loom without your load')
}
function action(key: string) {
  if (key === 'settings') return show('settings', settings())
  if (key === 'credits') return show('credits', credits())
  if (key === 'back') return playing ? pause() : title()
  if (key === 'remap') return show('remap', remap(''))
  if (key === 'reset' || key.startsWith('key:')) {
    if (key === 'reset') prefs.keys = {}
    else mapKey(binding, key.slice(4))
    saves.saveSettings(prefs)
    return show('remap', remap(''))
  }
  if (key.startsWith('map:')) {
    binding = key.slice(4)
    return show('binding', remap(binding))
  }
  if (key.startsWith('toggle:')) {
    const k = key.slice(7) as Exclude<keyof typeof prefs, 'keys'>
    prefs[k] = !prefs[k]
    applySettings(prefs)
    saves.saveSettings(prefs)
    sound.mute(!prefs.sound)
    if (!prefs.menders && playing) {
      p.cut = -1
      life.menders = []
    }
    return show('settings', settings())
  }
  if (key === 'escape' && ['settings', 'remap', 'credits'].includes(mode)) return playing ? pause() : title()
  if (key === 'dismiss') {
    clearTimeout(warning)
    el('notice').textContent = ''
    el('notice').className = ''
    return
  }
  if (mode === 'loading') return
  if (mode === 'ride') return rideEnd()
  if (mode === 'compare') {
    if (key === 'a' || key === 'd') setSplit(view.split + (key === 'a' ? -0.04 : 0.04))
    if (key === 'year') key = String(((compareYear + 1) % ERAS.length) + 1)
    if (+key >= 1 && +key <= 6) {
      compareYear = +key - 1
      el('cy').textContent = String(ERAS[compareYear].year)
      const era = compareYear
      compareQueue = compareQueue.then(async () => {
        if (mode === 'compare' && era === compareYear) await view.enter({ ...run, era }, p, run.who)
      })
    }
    if (key === 'release' || key === 'escape') {
      view.split = 0
      view.wide = false
      show('loading', 'Returning…')
      compareQueue = compareQueue.then(async () => {
        if (view.town.run !== run) await view.enter(run, p, run.who, weather(run).season)
        show('play')
      })
    }
    return
  }
  if (key === 'tab' && mode === 'play') return compare()
  if (mode === 'preview') view.hidePreview()
  if (key === 'b' && playing) return mode === 'book' ? show('play') : show('book', book(run))
  if (key === 'cloth') return show('cloth', cloth(run))
  if (key.startsWith('track')) {
    targetId = +key.slice(5)
    return show('play')
  }
  if (key === 'parts' && run.era === 5) return show('parts', workshop(run))
  if (key.startsWith('improve:') && mode === 'parts') {
    act.improve(run, key.slice(8) as keyof typeof LOOM)
    save()
    return show('parts', workshop(run))
  }
  if (key === 'hire' && mode === 'market' && run.purse[run.era] >= fare(run)) {
    if (run.hire) return tell('Already hired for today')
    run.purse[run.era] -= fare(run)
    p.cart = true
    p.ride = run.hire = rideName(run)
    p.charge = 1500
    save()
    return show('play')
  }
  if (key === 'market') return show('market', market(run))
  if (mode === 'market' && (key.startsWith('good:') || key.startsWith('trade:'))) {
    if (dist(p, p.park) > STREET.cartReach && !p.cart) return tell('Bring your cart first')
    const [op, code] = key.split(':')
    if (op === 'trade' && run.job?.type === 'order' && run.cart[+code].good === run.job.p.good)
      return tell('Keep these goods for the order')
    sound.sample('coins')
    if (op === 'good') act.take(run, code)
    else act.trade(run, +code)
    save()
    return show('market', market(run))
  }
  if (mode === 'plot' && (key === 'bury' || key === 'dig')) {
    if (dist(p, p.park) > STREET.cartReach && !p.cart) return tell('Bring your cart first')
    const id = nearby()
    if (key === 'bury' ? act.bury(places(), run, id) : act.dig(places(), run, id)) {
      save()
      tell(key === 'bury' ? 'Chest buried' : 'Goods recovered')
      focusPlot()
    } else tell('Check cart space or an existing chest')
    return
  }
  if (key === 'title') return title()
  if (key === 'e' && ['build', 'preview'].includes(mode)) return focusPlot()
  if (mode === 'plot' || mode === 'build' || mode === 'preview') {
    const id = nearby()
    if (key === 'buy' && act.buy(places(), run, id)) return void refreshLand().then(focusPlot)
    if (key === 'build') return show('build', buildCard(run, id))
    if (key === 'sell')
      return show(
        'plot',
        card(
          'Sell ' + places()[id].name + '?',
          button('sold', 'Confirm sale', 'red') + button('play', 'Cancel'),
        ),
      )
    if (key === 'sold') {
      act.sell(places(), run, id)
      return void refreshLand()
    }
    if (key.startsWith('see')) {
      previewKind = key.slice(3)
      const cost = act.buildCost(run, previewKind)
      show('loading', 'Placing the model…')
      return void view.display(causes[previewKind], id).then(() => {
        view.draw(p, 1, 0)
        show(
          'preview',
          card(
            CAUSES[previewKind].name,
            `<div class="row g8">${button('confirm', 'Build · ' + short(cost) + ' ' + ERAS[run.era].coin, 'mustard', cost > run.purse[run.era])}${button('build', 'Change')}${button('play', 'Back')}</div>`,
          ),
        )
      })
    }
    if (key === 'confirm') {
      const n = run.motifs.length
      if (act.build(places(), run, id, previewKind)) {
        if (run.motifs.length > n) tell('Motif · ' + MOTIFS[run.motifs[n].split(':')[0]].name)
        return void refreshLand()
      }
    }
  }
  if (key.startsWith('paper') && mode === 'office') {
    if (act.paper(places(), run, +key.slice(5))) save()
    return show('office', office(run))
  }
  if (key === 'past') return show('past', past(saves.runs()))
  if (key === 'export')
    return download(new Blob([saves.exportAll()], { type: 'text/plain' }), 'tana-poren.txt')
  if (key === 'import') return importFile()
  if (key.startsWith('row')) {
    row = saves.runs()[+key.slice(3)]
    return show('over', result(row))
  }
  if (key === 'share') return share(row)
  if (key === 'again') {
    seed = row.seed
    return show('new', newScreen(seed, who, !!saves.loadRun()))
  }
  if (key === 'account') return show('account', account(run))
  if (key === 'job') return details()
  if (key === 'quit') {
    act.fail(run)
    life.cargo = 0
    life.drops = life.drops.filter((d) => d.item)
    save()
    return show('play')
  }
  if (key === 'j' && ['play', 'loom', 'plot', 'stop', 'office'].includes(mode)) return jobs()
  if (key === 'm' && (mode === 'play' || mode === 'chart'))
    return mode === 'play' ? openChart() : show('play')
  if (key === 'tea') {
    const price = Math.round(ERAS[run.era].day * 0.1)
    if (run.food >= 0.99 || run.purse[run.era] < price)
      return tell('Tea costs ' + price + ' · ' + (run.food >= 0.99 ? 'Already full' : 'Not enough coins'))
    run.food = 1
    run.purse[run.era] -= price
    save()
    show('play')
    return tell('Tea and rice · ' + price + ' ' + ERAS[run.era].coin)
  }
  if (mode === 'board') {
    if (key === 'reroll') {
      act.reroll(run)
      return jobs()
    }
    const i = key.startsWith('take') ? +key.slice(4) : +key - 1
    if (offers[i]) {
      const funds = orderFunds(run, offers[i])
      if (funds) return tell(funds)
      life.bid = freshBid()
      act.accept(run, offers[i])
      if (dist(p, p.park) <= STREET.cartReach) p.cart = true
      save()
      return show('play')
    }
  }
  if (key === 'escape' && !['play', 'loom', 'title'].includes(mode)) return playing ? show('play') : title()
  if (key === 'new' || (mode === 'title' && key === 'enter' && !saves.loadRun())) {
    seed = newSeed()
    who = 'f'
    return show('new', newScreen(seed, who, !!saves.loadRun()))
  }
  if (key.startsWith('who')) {
    who = key.slice(3)
    return show('new', newScreen((el('seed') as HTMLInputElement).value, who, !!saves.loadRun()))
  }
  if (key === 'resume' || (mode === 'title' && key === 'enter')) return void begin(true)
  if (key === 'start' || (mode === 'new' && key === 'enter')) return void begin()
  if (key === 'play') return show('play')

  if (mode === 'play') {
    if (key === 'escape') return pause()
    if (key === ' ') {
      if (p.cart) {
        p.park = { x: p.x + Math.sin(p.ry) * 2.4, z: p.z + Math.cos(p.ry) * 2.4 }
        p.cart = false
        tell('Cart parked')
      } else if (dist(p, p.park) <= STREET.cartReach) {
        p.cart = true
        tell('Hand cart · J for work')
      } else tell('Cart · ' + Math.round(dist(p, p.park)) + ' m away')
      return
    }
    if (key === 'e' && (readyToKnot(p) || life.pickup())) return
    if (key === 'f' && run.aboard.witnesses) return oath(life)
    if (key === 'e' && life.bid.answer > 0) {
      life.bid.answer = 0
      return tell('Bid answered')
    }
    if (key === 'e' && stage(run)?.kind === 'jump' && atLoom(p) && p.cut < 0) {
      selected = stage(run)!.p.era
      return loom()
    }
    if (
      key === 'e' &&
      atLoom(p) &&
      (stage(run)?.kind === 'buy' || (stage(run)?.kind === 'load' && run.cart.length > 0))
    )
      return show('market', market(run))
    if (key === 'e' && run.job) {
      if (['load', 'deliver', 'board', 'hold', 'reach', 'sleep'].includes(stage(run)!.kind)) {
        if (!p.cart && dist(p, p.park) <= STREET.cartReach) p.cart = true
        return
      }
      return details()
    }
    if (key === 'e' && !atLoom(p)) {
      const s = places()[nearby()]
      if (s?.kind === 'plot') return focusPlot()
      if (s?.kind === 'kachari') return show('office', office(run))
      if (s && s.kind !== 'mosque')
        return show(
          'stop',
          card(s.name, button('j', 'Work', 'mustard') + button('market', 'Market') + button('play', 'Back')),
        )
    }
    if (key === 'e' && p.cut >= 0 && atLoom(p)) return tell('Mend the thread first')
  }

  if (mode === 'loom') {
    if (key.startsWith('era')) {
      selected = +key.slice(3)
      loom()
    }
    if (key === 'throw' || key === 'enter') void jump()
    if (key === 'play' || key === 'escape') show('play')
  } else if (mode === 'play' && key === 'e' && atLoom(p)) {
    selected = run.era === 2 ? HOME : 2
    loom()
  }
}
const time = (s: number) =>
  Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')
function update() {
  const e = ERAS[run.era],
    here = atLoom(p)
  if (hud.matches(':active') || hud.querySelector(':active')) return
  hud.innerHTML =
    place(
      e.year,
      places().reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b)).name,
      weather(run).season + ' · ' + time(DAY.seconds - run.dayS) + ' daylight',
    ) +
    score(run.score, run.streak.toFixed(1), [short(run.purse[run.era]), e.coin]) +
    helm({
      meters: [1 - p.length / run.spoolM, 1 - run.dayS / DAY.seconds, run.food],
      v: Math.floor(run.spoolM - p.length),
      stir: Math.floor(run.stir),
      note: here ? 'At the loom' : 'Loom ' + Math.round(p.length) + ' m back',
    }) +
    `${strip(life)}<canvas data-act="m" id="map" class="px p-ink" width="96" height="96"></canvas><div class="row g8 p-ink" id="prompt">${run.job ? button('job', 'Job details') : nearby() >= 0 ? button('e', here ? 'E · Loom' : 'E · ' + places()[nearby()].name, 'mustard') : ''}${!run.job && nearby() >= 0 ? button('j', 'J · Work') : ''}<span>Space · ${p.cart ? 'Park' : 'Cart'} &nbsp; Q · Wind in</span></div>`
  hud.querySelector<HTMLElement>('[data-name="Place sign"]')!.dataset.act = 'escape'
  document.querySelector<HTMLElement>('[data-hold="do"]')!.textContent = readyToKnot(p)
    ? 'Knot'
    : life.bid.answer
      ? 'Bid'
      : stage(run)?.kind === 'sleep'
        ? 'Sleep'
        : stage(run)?.kind === 'board'
          ? 'Board'
          : stage(run)?.kind === 'buy'
            ? 'Market'
            : run.job && stage(run)?.kind !== 'jump'
              ? p.cart
                ? 'Use'
                : 'Cart'
              : here
                ? 'Loom'
                : 'Use'
  el('work').hidden = nearby() < 0 || !!run.job
  const witnesses = run.aboard.witnesses
  const wind = document.querySelector<HTMLButtonElement>(
    '[data-hold="q"],[data-hold="wind"],[data-hold="f"]',
  )!
  wind.dataset.hold = witnesses ? 'f' : 'wind'
  wind.textContent = witnesses ? 'Swear' : 'Wind'
  if (witnesses)
    hud.insertAdjacentHTML(
      'beforeend',
      `<div class="witness p-ink row g4">${Array.from({ length: witnesses }, (_, i) => `<img class="px" style="opacity:${life.bid.rest[i] > 0.1 ? 0.4 : 1}" alt="Witness" src="img/f_${['merchant', 'weaver_woman', 'porter', 'farmer'][i]}.png">`).join('')}${button('f', 'F · Swear')}</div>`,
    )
  const m = life.menders.find((m) => m.state === 'cut' || m.state === 'warn')
  const bus =
    life.actors.find((a) => a.large && dist(p, a) < HIGHWAY.range) ??
    life.actors.find((a) => a.cart && dist(p, a) < (a.speed + Math.max(9, p.speed)) * 3.5)
  const follower = life.menders.find(
    (a) => a.state === 'follow' && dist(p, a) < Math.max(40, LOOM.bell.steps[run.parts.bell]),
  )
  const warningText = bus
    ? bus.name + ' · ' + Math.ceil(dist(p, bus)) + ' m'
    : follower
      ? 'Mender · ' + Math.ceil(dist(p, follower)) + ' m'
      : weather(run).season === 'wet' && run.dayS > 60 && run.dayS < 80
        ? 'Rain in ' + Math.ceil(80 - run.dayS) + ' s'
        : ''
  const danger =
    p.cut >= 0
      ? readyToKnot(p)
        ? 'Hold E to knot · ' + time(THREAD.knotS - p.knot)
        : 'Cut thread · ' + Math.ceil(dist(p, p.pins[p.cut])) + ' m to gap'
      : m
        ? 'Mender · ' + m.state + ' · ' + Math.ceil(m.time) + ' s'
        : run.dayS > DAY.seconds
          ? 'Dark · ' + time(DAY.seconds + THREAD.graceS - run.dayS) + ' to get home'
          : warningText
  if (danger) hud.insertAdjacentHTML('beforeend', `<div id="warning" class="p-red">${danger}</div>`)
  hud.querySelector<HTMLElement>('[data-name="Purse"]')!.dataset.act = 'b'
  const target = run.job?.stages[run.stage] || places()[targetId]
  if (!run.job && target)
    hud.insertAdjacentHTML(
      'beforeend',
      `<button id="where" class="p-ink" data-act="track-1">${places()[targetId].name} · ${Math.round(dist(p, target) * 2)} m ×</button>`,
    )
  chart(el('map') as HTMLCanvasElement, p, target)
}
function tick(dt: number) {
  if (mode !== 'play') return
  const input = direction()
  life.update(input, dt, prefs.menders)
  if (!prefs.menders) {
    run.streak = Math.min(run.streak, 1.5)
    p.cut = -1
  }
  handleAuction(life, dt, () => {
    act.fail(run)
    life.bid = freshBid()
    tell('The other bidder won')
    save()
  })
  const before = run.deeds.length + run.causes.length
  const gavel = auction(run)
  const news = work(life, dt, input.do, save)
  if (gavel && !auction(run)) sound.sample('gavel')
  view.zoom = auction(run) && dist(p, stage(run)!) < 22 ? 31 : 0
  if (run.over) return finish()
  if (news) return show('account', account(run, news))
  if (before !== run.deeds.length + run.causes.length) {
    void refreshLand()
    return
  }
  if (run.dayS >= DAY.seconds + THREAD.graceS) {
    if (atLoom(p) && p.cut < 0) {
      if (run.job) act.fail(run)
      selected = run.era
      void jump()
      return
    }
    selected = run.era
    void jump(true)
  }
}
async function boot() {
  const css = document.createElement('style')
  css.textContent = panelCss()
  document.head.append(css)
  await Promise.all([loadTown('./world/'), catalog(), document.fonts.load('700 20px "Anek Bangla"')])
  view = new View()
  title()
  listen(action)
  addEventListener('resize', () => {
    if (mode === 'title') title()
    else if (mode === 'loom') {
      view.draw(p, 1, 0)
      loom()
    } else if (playing && mode !== 'loading') view.draw(p, 1, 0)
  })
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => tell('Offline download unavailable'))
  let signTimer = 0,
    signId = -1
  hud.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('[data-name="Place sign"]')) {
      signId = e.pointerId
      signTimer = window.setTimeout(() => action('tab'), 350)
    }
  })
  const release = (e: PointerEvent) => {
    if (signId !== e.pointerId) return
    signId = -1
    clearTimeout(signTimer)
    if (mode === 'compare') action('release')
    else if (mode === 'play' && e.type === 'pointerup') pause()
  }
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (mode === 'play') pause()
      void sound.ctx?.suspend().catch(() => {})
    } else if (prefs.sound) void sound.ctx?.resume().catch(() => {})
  })
  const clock = new T.Timer()
  clock.connect(document)
  let lag = 0,
    next = 0
  function frame(t: number) {
    clock.update(t)
    const dt = Math.min(0.15, clock.getDelta())
    if (mode === 'play') {
      lag += dt
      while (lag >= 1 / 60) {
        tick(1 / 60)
        lag -= 1 / 60
      }
      if (mode !== 'play') {
        requestAnimationFrame(frame)
        return
      }
      view.street.draw(life)
      sound.update(life)
      const w = weather(run)
      view.mood(w.mood)
      view.rain.update(w, p.x, p.z, run.dayS)
      view.draw(p, lag * 60, dt)
      if (t > next) {
        narrative()
        update()
        next = t + 200
      }
    } else if (mode === 'compare' || mode === 'ride') {
      if (mode === 'ride') {
        rideTime += dt
        view.town.arrival = Math.min(1, rideTime / 6)
        el('ripple').textContent =
          rideCards[Math.min(rideCards.length - 1, Math.floor((rideCards.length * rideTime) / 6))]
        if (rideTime >= 6) {
          rideEnd()
          requestAnimationFrame(frame)
          return
        }
      }
      view.draw(p, 1, dt)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
boot().catch((error) => {
  console.error(error)
  menu.textContent = 'The town could not load. Check WebGL 2 and reload the page.'
})
