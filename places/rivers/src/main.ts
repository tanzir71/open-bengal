import './ui/game.css'
import { Sound } from './audio/sound'
import { prefs, apply, codeFor, keyName } from './ui/preferences'
import { settings, creditScreen, remap } from './ui/settings'
import { savePNG } from './ui/png'
import { prepare, draft, changeSetup, yard, ferries } from './ui/fleet'
import { FLEET, BoatKey } from './tuning'
import { race, stroke } from './sim/race'
import { weather, lighting } from './sim/weather'
import { makeWorld, Atlas } from './jobs/world'
import { Job } from './jobs/run'
import { Guide, prepareGuide } from './world/guide'
import { reach, stage, stepJob, jobs, finishStage, visit, nearestDock } from './jobs/stages'
import { buy, openCan, consume, hour } from './sim/needs'
import { port, shop, chart, toggleMap, updateShop, Need, board, navigation } from './ui/port'
import { distance } from './world/world'
import { LIFE, LIMITS, SEASONS } from './tuning'
import { Combat, aim } from './sim/combat'
import { COMBAT } from './tuning'
import { Sea, secondRaft, raft } from './sim/sea'
const fight = new Combat(),
  sea = new Sea()
import { Timer } from 'three'
import { World, nearest, places } from './world/world'
import { boat, controls, drive } from './sim/boat'
import { View } from './render/scene'
import { STEP_S, ARCADE, BOATS } from './tuning'
import { bindBail, menu, hud, poll, updateHUD, el } from './ui/hud'
import { screen, title, sheet, card, row, btn } from './ui/screens'
import { Traffic } from './sim/traffic'
import { act, newRun, summary, Run, Summary } from './jobs/run'
import { makeSaves, autosave } from './jobs/save'
import { newSeed } from './jobs/rng'

let atlas: Atlas,
  offers: Job[] = [],
  filling: Need | undefined,
  used = false,
  destination: number | undefined
const guide = new Guide()
function plot() {
  const s = stage(run)
  guide.plot(
    b,
    s || (destination === undefined ? undefined : atlas.sites[destination]),
    BOATS[b.key].draughtM - SEASONS[run.season].level + 0.1,
  )
}
function renderHUD() {
  updateHUD(b, world, run, traffic)
  navigation(run, b, nearestDock(atlas, b), guide, traffic.fouled, fight)
  if (!run.job && world.shore(b.x, b.z) < FLEET.shoreM && el('action').hidden) {
    el('action').hidden = false
    el('action').textContent = 'E · Step ashore'
  }
}
bindBail()
let launchedAt = 0
const world = new World(),
  saves = makeSaves()
const sound = new Sound()
Object.assign(prefs, saves.settings())
apply()
const savePrefs = () => saves.saveSettings(prefs)
let view: View,
  run: Run,
  b = boat(0, 0),
  traffic = new Traffic(),
  active = false,
  busy = false
let lag = 0,
  next = 0,
  lastSafe = 0,
  record: Summary
const timer = new Timer()
timer.connect(document)
const store = autosave(saves, () => {
  if (!active || run.over || busy) return null
  run.pose = { ...b }
  return run
})
function play() {
  sound.init()
  if (!launchedAt) {
    launchedAt = performance.now()
    setTimeout(() => {
      el('map').style.backgroundImage = 'url(./img/chart_fine.png)'
    }, 3600)
  }
  el('keys').innerHTML =
    '<span class="cap">' +
    keyName('KeyW') +
    ' ' +
    keyName('KeyS') +
    '</span> Throttle <span class="cap">' +
    keyName('KeyA') +
    ' ' +
    keyName('KeyD') +
    '</span> Steer <span class="cap">' +
    keyName('ShiftLeft') +
    '</span> Cruise <span class="cap">' +
    keyName('KeyM') +
    '</span> Chart'
  screen('play', '')
  used = false
  timer.reset()
  lag = next = 0
  filling = undefined
  plot()
  renderHUD()
}
function home() {
  sound.mute()
  active = false
  title(!!saves.loadRun(), saves.persistent)
}
function pause() {
  sound.mute()
  store.now()
  sheet(
    'Paused',
    `<div class="row g12"><img class="px" src="./img/boat_c_${b.key}.png"><span class="t-title">${run.score} points · ${run.boatsLeft} boats</span></div>` +
      row(
        btn('play', 'Resume', 'mustard', 'play') + btn('settings', 'Settings') + btn('home', 'Save and quit'),
      ) +
      row(
        btn('chart', 'Chart') +
          btn('lamp', run.lamp ? 'Lamp off' : 'Lamp on') +
          (run.cans ? btn('useCan', 'Use can') : ''),
      ) +
      row(btn('gunfire', run.gunfire === 'on' ? 'Border gunfire · On' : 'Searchlight only')) +
      row(btn('export', 'Export') + btn('stop', 'End run') + (run.job ? btn('drop', 'Drop job') : '')),
  )
}
function historyList() {
  sheet(
    'Past runs',
    saves
      .runs()
      .map((r, i) => btn('past-' + i, r.score + ' · ' + r.km + ' km · ' + r.seed))
      .join('') +
      (saves.runs().length ? '' : '<span>No runs finished yet.</span>') +
      '<span>Export to keep a copy. Safari may clear saves after seven inactive days.</span>' +
      row(
        btn('export', 'Export', 'mustard', 'download') +
          btn('import', 'Import', 'ink', 'upload') +
          btn('home', 'Back'),
      ) +
      '<span id="notice"></span>',
  )
}
function share(r: Summary) {
  record = r
  screen(
    'share',
    `<div class="sheet col g12">${card(r)}${row(btn('png', 'Save PNG', 'mustard', 'download') + btn('replay', 'Replay seed') + btn('export', 'Export') + btn('home', 'Title'))}</div>`,
  )
}
function end() {
  const p = nearest(b.x, b.z)
  act.end(run, run.siteId)
  const r = summary(run, p.en, Date.now())
  saves.addRun(r)
  saves.clearRun()
  active = false
  sheet(
    'Run ended',
    `<span class="t-hero teal">${r.score}</span><span class="t-title">${r.km} km · ${run.stats.nearMisses} close passes</span>` +
      row(btn('new', 'Try again', 'mustard') + btn('card', 'Share card') + btn('home', 'Title')) +
      btn('export', 'Export runs'),
  )
  record = r
}
async function move(x: number, z: number, resume = false) {
  busy = true
  screen('loading', '<div class="p-ink t-title">Casting off…</div>')
  try {
    world.season = run.season
    if (!atlas) {
      atlas = makeWorld(await (await fetch('./world/mission_sites.json')).json())
      prepareGuide()
        .then(() => {
          if (active) plot()
        })
        .catch(() => {})
    }
    if (resume && run.unsafe && run.safePose) {
      x = run.safePose.x
      z = run.safePose.z
    }
    if (!resume) {
      run.safePose = null
      run.unsafe = false
    }
    await world.prepare(x, z)
    const p = world.afloat(x, z, BOATS[run.boat].draughtM)
    b = boat(p.x, p.z, run.boat)
    if (resume && run.pose) Object.assign(b, run.unsafe && run.safePose ? run.safePose : run.pose)
    view ??= new View(world)
    await view.reset(b, run.majhi)
    traffic = new Traffic()
    fight.reset()
    lastSafe = run.clockS
    run.safePose ??= { ...b }
    if (!run.track.length) run.track.push([b.x, b.z])
    active = true
    busy = false
    play()
    store.now()
  } catch (e) {
    busy = false
    active = false
    sheet('River unavailable', btn('home', 'Back to title', 'mustard'))
    console.error(e)
  }
}
function begin(seed = newSeed(), old?: Run) {
  run = old || newRun({ seed, season: 'pre_monsoon', siteId: 0 })
  destination = undefined
  const [x, z] = places.filter((p) => p.key !== 'rangamati')[run.startSite ?? 0].mooring
  void move(run.pose?.x ?? x, run.pose?.z ?? z, !!old)
}
function sink() {
  const p = nearestDock(atlas, b)
  if (!act.loseBoat(run, p.id)) {
    end()
    return
  }
  run.waterAboard = 0
  run.cans = Math.floor(run.cans / 2)
  run.pose = boat(p.x, p.z, run.boat)
  run.unsafe = false
  run.safePose = null
  b = run.pose
  store.now()
  sheet(
    'Washed ashore',
    `<div class="row g12"><img src="./img/boat_c_banana_raft.png" class="px"><div>${p.en}<br>${run.boatsLeft} ${run.boatsLeft === 1 ? 'boat' : 'boats'} left · Tk ${run.money}</div></div>` +
      btn('resume', 'Set out', 'mustard'),
  )
}
function use() {
  if (traffic.fouled || busy) return
  const s = stage(run)
  if (s?.kind === 'gates') {
    stroke(run)
    return
  }
  if (s && distance(b, s) <= reach(s)) return
  const d = nearestDock(atlas, b)
  if (distance(d, b) < LIFE.moorM) {
    visit(run, d)
    b.speed = b.slip = 0
    store.now()
    port(run, d)
  } else if (!run.job && world.shore(b.x, b.z) < FLEET.shoreM) action('ashore')
  else if (!run.needs.fuel) {
    if (run.cans) openCan(run)
    else {
      run.money = Math.max(0, run.money - LIFE.towTk)
      visit(run, d)
      run.needs.fuel = 0.15
      void move(d.x, d.z)
    }
  }
}
function action(a: string) {
  if (busy) return
  if (a === 'home') home()
  if (a === 'back') {
    if (active) pause()
    else home()
  }
  if (a === 'settings') settings(savePrefs)
  if (a === 'credits') creditScreen()
  if (a === 'defaults') {
    prefs.keys = {}
    savePrefs()
    remap(savePrefs)
  }
  if (a === 'remap') remap(savePrefs)
  if (a === 'png') void savePNG(record)
  if (a === 'launch' || a === 'resume' || a === 'play') sound.init()
  if (a === 'pause') pause()
  if (a === 'dock') port(run, atlas.sites[run.siteId])
  if (a === 'ammo') {
    run.aboard.rounds += COMBAT.ammo
    run.ammoDock = run.siteId
    store.now()
    action('dock')
  }
  if (a === 'gunfire') {
    run.gunfire = run.gunfire === 'on' ? 'searchlight' : 'on'
    fight.reset()
    pause()
  }
  if (a === 'lamp') {
    run.lamp = !run.lamp
    play()
  }
  if (a === 'useCan') {
    openCan(run)
    play()
  }
  if (a === 'drop') {
    act.fail(run, run.siteId)
    void move(b.x, b.z)
  }
  if (a === 'chart')
    chart(atlas, b, run, atlas.sites[stage(run)?.site ?? destination ?? (run.siteId === 0 ? 3 : 0)])
  if (a.startsWith('pin-')) chart(atlas, b, run, atlas.sites[Number(a.slice(4))])
  if (['borders', 'zoom', 'follow', 'night'].includes(a)) {
    const d = atlas.sites[Number((el('destination') as HTMLSelectElement).value)]
    if (a === 'follow') {
      destination = d.id
      play()
    } else if (a === 'night') {
      if (run.money >= LIFE.nightLaunchTk) {
        run.money -= LIFE.nightLaunchTk
        visit(run, d)
        run.clockS += (LIFE.dayS * ((30 - hour(run)) % 24)) / 24
        void move(d.x, d.z)
      } else sheet('Not enough money', btn('chart', 'Back'))
    } else {
      toggleMap(a)
      chart(atlas, b, run, d)
    }
  }
  if (a === 'shop') shop(run, atlas.sites[run.siteId])
  if (a === 'can' && run.money >= LIFE.canTk && run.cans < LIMITS.maxCans) {
    run.money -= LIFE.canTk
    run.cans++
    updateShop(run)
    store.now()
  }
  if (a === 'market')
    sheet(
      'Tea boat · Tk ' + Math.floor(run.money),
      ['Tea and muri', 'Guava', 'Green coconut']
        .map((v, i) => btn('buy-' + i, v + ' · Tk ' + LIFE.marketTk[i]))
        .join('') + btn('dock', 'Back'),
    )
  if (a.startsWith('buy-')) {
    const k = Number(a.slice(4))
    if (run.money >= LIFE.marketTk[k]) {
      run.money -= LIFE.marketTk[k]
      run.needs[k === 2 ? 'water' : 'food'] = 1
      store.now()
      action('dock')
    }
  }
  if (a === 'jobs' || a === 'reroll') {
    if (a === 'reroll') act.reroll(run)
    offers = jobs(atlas, run)
    board(offers, run)
  }
  if (a.startsWith('take-')) {
    const j = offers[Number(a.slice(5))]
    secondRaft(j)
    act.take(run, j)
    run.patrolPenalty = false
    run.needs.fuel = 1
    run.cans = Math.max(run.cans, j.cans)
    destination = undefined
    if (run.boat !== b.key) void move(b.x, b.z)
    else {
      play()
      store.now()
    }
  }
  if (a === 'play') play()
  if (a === 'new') prepare()
  if (a === 'random' || a === 'mode' || a.startsWith('person-') || a.startsWith('season-')) changeSetup(a)
  if (a === 'launch') {
    begin(draft.seed, newRun({ ...draft, seed: draft.seed || newSeed() }))
  }
  if (a === 'yard') yard(run, atlas.sites[run.siteId])
  if (a === 'repair' && run.money >= FLEET.repairTk && run.needs.hull < 1) {
    run.needs.hull = 1
    run.money -= FLEET.repairTk
    store.now()
    action('yard')
  }
  if (a.startsWith('hire-')) {
    const k = a.slice(5) as BoatKey
    if (!run.owned.includes(k)) {
      run.money -= BOATS[k].rent
      run.owned.push(k)
    }
    run.boat = k
    run.needs.hull = run.needs.fuel = 1
    run.waterAboard = 0
    run.unsafe = false
    run.safePose = null
    void move(b.x, b.z)
  }
  if (a === 'ferries') ferries(run, atlas)
  if (a.startsWith('ferry-')) {
    const id = Number(a.slice(6)),
      d = atlas.sites[id]
    if (run.money < FLEET.ferryTk) sheet('Not enough money', btn('dock', 'Back'))
    else {
      run.money -= FLEET.ferryTk
      visit(run, d)
      run.clockS += 60
      run.needs.fuel = 1
      void move(d.x, d.z)
    }
  }
  if (a === 'lake') {
    const p = places.find((p) => p.key === 'rangamati')!
    void move(p.mooring[0], p.mooring[1])
  }
  if (a === 'ashore')
    sheet(
      'Ashore',
      row(
        '<img class="px" src="./img/person_c_' +
          run.majhi +
          '.png"><div class="col g12">' +
          btn('well', 'Tube well', 'mustard') +
          btn('palm', 'Pick coconut') +
          btn('play', 'Back aboard') +
          '</div>',
      ),
    )
  if (a === 'well' || a === 'palm') {
    run.needs.water = 1
    if (a === 'palm') run.needs.food = Math.min(1, run.needs.food + 0.3)
    store.now()
    play()
  }

  if (a === 'resume') {
    const old = saves.loadRun()
    if (old) begin(old.seed, old)
    else if (active) begin(run.seed, run)
  }
  if (a === 'stop')
    sheet('End this run?', row(btn('play', 'Keep sailing', 'mustard') + btn('end', 'End run')))
  if (a === 'end') end()
  if (a === 'history') historyList()
  if (a === 'card') share(record)
  if (a.startsWith('past-')) share(saves.runs()[Number(a.slice(5))])
  if (a === 'replay') prepare(record.seed, record.season, record.startSite || 0)
  if (a === 'export') {
    store.now()
    const link = document.createElement('a')
    link.download = 'thirteen-rivers.txt'
    link.href = URL.createObjectURL(new Blob([saves.exportAll()], { type: 'text/plain' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  if (a === 'import') {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.txt'
    input.onchange = async () => {
      const f = input.files?.[0]
      if (!f) return
      const result = saves.importAll(await f.text())
      historyList()
      el('notice').textContent = result.ok ? result.added + ' past runs added' : 'Cannot read this file'
    }
    input.click()
  }
}
el('fire').onpointerdown = (e) => {
  el('fire').setPointerCapture(e.pointerId)
  aim.touch = true
}
el('fire').onlostpointercapture = () => (aim.touch = false)
function aimMouse(e: PointerEvent) {
  if (!view) return
  const x = ((e.clientX - innerWidth / 2) * view.view) / innerHeight,
    z = ((e.clientY - innerHeight / 2) * view.view) / innerHeight
  aim.yaw = Math.atan2(view.cx - b.x + 0.707 * x + 1.225 * z, view.cz - b.z - 0.707 * x + 1.225 * z)
}
addEventListener('pointermove', (e) => {
  if (aim.mouse) aimMouse(e)
})
addEventListener('pointerup', () => (aim.mouse = false))
addEventListener('blur', () => {
  aim.touch = aim.mouse = false
})
document.addEventListener('pointerdown', (e) => {
  if (e.target instanceof HTMLCanvasElement && e.pointerType === 'mouse' && !hud.hidden && e.button === 0) {
    aim.mouse = true
    aimMouse(e)
  }
  const node = (e.target as Element).closest<HTMLElement>('[data-fill]')
  if (node) {
    node.setPointerCapture(e.pointerId)
    filling = node.dataset.fill as Need
  }
})
function stopFill() {
  if (filling) {
    filling = undefined
    run.money = Math.round(run.money)
    store.now()
  }
}
addEventListener('pointerup', stopFill)
addEventListener('pointercancel', stopFill)
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a) action(a)
})
addEventListener('keydown', (e) => {
  if (e.repeat || busy) return
  if (codeFor(e.code) === 'KeyM' && !hud.hidden) action('chart')
  if (codeFor(e.code) === 'KeyL' && !hud.hidden) run.lamp = !run.lamp
  if (e.code === 'Escape') {
    if (!hud.hidden) pause()
    else if (active && menu.querySelector('[data-act="resume"]')) action('resume')
    else if (active) play()
    else if (!active) home()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !hud.hidden) pause()
})
function step() {
  run.clockS += STEP_S
  if (controls.use && !used) {
    used = true
    use()
    if (hud.hidden) return
  }
  if (!controls.use) used = false
  traffic.tick(b, world, run, controls.use, nearestDock(atlas, b))
  const s = stage(run),
    dock = nearestDock(atlas, b)
  fight.tick(b, run, world, traffic, controls, distance(dock, b) < LIFE.moorM)
  sea.tick(world, run, b, controls)
  const engine = weather(run, b, world, sea)
  if (!fight.notice) fight.notice = sea.notice
  run.unsafe = fight.unsafe || sea.rain
  if (s?.kind === 'transfer') controls.brake = true
  if (
    traffic.fouled ||
    (controls.use &&
      s &&
      s.kind !== 'gates' &&
      s.kind !== 'search' &&
      s.kind !== 'escape' &&
      distance(s, b) <= reach(s))
  )
    controls.brake = true
  const tow = run.job?.type === 'tow' && s?.kind === 'deliver',
    n = run.needs
  const oldTurn = controls.turn
  if (n.water === 0) controls.turn *= LIFE.emptyWaterRatio
  if (run.job?.type === 'cargo') controls.turn *= 0.85
  drive(
    b,
    controls,
    world,
    traffic.clear && !fight.border && distance(dock, b) > 120,
    engine *
      (s?.kind === 'gates' && run.jobClockS - run.stroke > FLEET.strokeS ? 0.52 : 1) *
      (traffic.slow ? 0.5 : 1) *
      (tow ? 0.6 : 1) *
      (n.food <= 0 ? LIFE.emptyFoodRatio : 1),
    !n.fuel && isFinite(BOATS[b.key].rangeM),
    sea.wind,
    -sea.wind * 0.6,
  )
  traffic.resolve(b, world, run)
  controls.turn = oldTurn
  consume(run, b, tow)
  const target = raft(run)
  if (
    s &&
    (stepJob(run, b, controls, target && view.visible(target.x, target.z, 0)) ||
      (s.kind === 'gates' && race(run, b, s, world))) &&
    (s.kind !== 'escape' || fight.quiet >= COMBAT.quietS)
  ) {
    const result = finishStage(run, s, atlas)
    if (s.kind === 'gates') {
      const d = atlas.sites[s.site]
      void move(d.x, d.z).then(() => traffic.notify('Race finished · +' + result, run.clockS))
      return
    }
    if (s.kind === 'transfer') {
      void move(s.x, s.z)
      return
    }
    if (result !== null) traffic.notify('+' + result + ' Job done', run.clockS)
    if (run.boat !== b.key) {
      void move(b.x, b.z).then(() => {
        if (result !== null) traffic.notify('+' + result + ' Job done', run.clockS)
      })
      return
    }
    plot()
    store.now()
  }
  act.sail(run, b.moved)
  const last = run.track.at(-1)!
  if (Math.hypot(b.x - last[0], b.z - last[1]) >= ARCADE.trackM) {
    run.track.push([Math.round(b.x), Math.round(b.z)])
    if (run.track.length > 1200) run.track = run.track.filter((_, i) => i % 2 === 0)
  }
  if (run.clockS - lastSafe > 4 && !run.unsafe && b.depth > 1) {
    run.safePose = { ...b }
    lastSafe = run.clockS
  }
  if (run.needs.hull <= 0) sink()
}
function frame(now: number) {
  requestAnimationFrame(frame)
  if (hud.hidden) {
    sound.stopEngine()
    if (filling && el('balance')) {
      timer.update(now)
      for (let i = 0; i < Math.min(timer.getDelta(), 0.1) / STEP_S; i++)
        buy(run, filling, LIFE.pricesTk[filling])
      updateShop(run)
    }
    return
  }
  timer.update(now)
  const delta = Math.min(timer.getDelta(), 0.15)
  lag += delta
  if (lag >= STEP_S) poll()
  while (lag >= STEP_S && !hud.hidden) {
    step()
    lag -= STEP_S
  }
  if (hud.hidden) return
  world.stream(b.x, b.z, b.yaw)
  sound.updateEngine(b, run, controls)
  if (now - launchedAt > 2300)
    sound.update(b, run, fight, traffic, sea.rain, distance(nearestDock(atlas, b), b) < 100)
  const mood = lighting(run, sea)
  if (view.mood !== mood) view.setMood(mood)
  view.draw(b, traffic, fight, sea, run, nearestDock(atlas, b), lag / STEP_S, run.clockS + lag, delta)
  if (now >= next) {
    renderHUD()
    next = now + 140
  }
}
document.fonts.load('700 18px "Anek Bangla"').then(home)
requestAnimationFrame(frame)
if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    setTimeout(() => navigator.serviceWorker.register('./sw.js').catch(() => {}), 4000)
  })
}
