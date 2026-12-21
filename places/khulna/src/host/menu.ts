import { Mixer } from './audio'
import { settings, sharePng, credits } from './settings'
import type { Standalone } from './standalone'
import type { DistrictModule, Season, Door } from '../district'
import { makeSaves } from '../district/jobs/save'
import { newSeed } from '../district/jobs/rng'
import { SAVE, START, CLOCK, YEAR } from '../district/tuning'
import { button, body, title, panel, logo, label } from '../district/ui/kit'
import { bangla } from '../district/ui/pixel.js'
import { GAME } from '../district/ui/game.js'
type Options = { seed: string; who: string; danger: boolean; season: Season }
const clean = (text: unknown) =>
  String(text)
    .replace(/[^A-Za-z0-9 _.-]/g, '')
    .slice(0, 40)
export function menu(s: Standalone, create: (opts: Options) => DistrictModule) {
  const { host, state, input } = s,
    root = document.getElementById('overlay')!,
    saves = makeSaves(host.storage)
  root.style.setProperty('--titlepic', 'url("' + host.assets.url('khulna/img/bg_title.jpg') + '")')
  const mix = new Mixer(host),
    prefs = settings(host, mix, saves)
  const opts: Options = { seed: newSeed(), who: 'woman', danger: true, season: 'monsoon' }
  let away: Door | undefined
  let game: DistrictModule | undefined,
    page = 'title',
    active = false,
    persistent = saves.persistent,
    last: any
  const resume = () => {
    if (active) {
      root.replaceChildren()
      root.className = ''
      state.paused = false
      mix.paused = false
      input.clear()
      page = ''
    }
  }
  const snapshot = () => (game && active ? { host: state, district: game.save() } : null)
  function save() {
    const data = snapshot()
    if (data && !saves.saveRun(data)) persistent = false
  }
  function download() {
    save()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([saves.exportAll()], { type: 'text/plain' }))
    a.download = 'jonaki-save.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  let requested = false
  function offline() {
    if (!requested && import.meta.env.PROD && 'serviceWorker' in navigator) {
      requested = true
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        requested = false
      })
    }
  }
  // Give a quick start priority over downloading the rest of the district.
  setTimeout(() => {
    if (page !== 'loading') offline()
  }, 12000)
  async function start(restore = false) {
    void mix.unlock()
    state.paused = true
    page = 'loading'
    root.className = ''
    root.innerHTML = title('Walking home…')
    const data = restore ? saves.loadRun() : null
    if (data) Object.assign(state, data.host, { paused: true })
    else
      Object.assign(state, {
        min: CLOCK.sun[opts.season][0],
        season: opts.season,
        money: START.money,
        needs: { energy: 1, fuel: 1 },
      })
    const gameNew = create(data?.district || opts)
    try {
      await gameNew.load(host)
      if (data) gameNew.restore(data.district)
      gameNew.enter({ lat: 0, lon: 0 }, 'start')
      if (data) await gameNew.prepareView?.()
    } catch (e) {
      console.error(e)
      root.innerHTML = panel(
        'ink',
        [12, 12],
        body('Could not load the map. Check the connection.') + button('title', 'Back'),
      )
      return
    }
    game = gameNew
    active = true
    resume()
    save()
    s.run(game)
    offline()
  }
  function show(k: string) {
    page = k
    mix.paused = true
    state.paused = true
    input.clear()
    const data = saves.loadRun(),
      back = button(active ? 'pause' : 'title', 'Back', 'ink')
    let html = ''
    root.className = k === 'title' ? 'cover' : k === 'new' ? 'choose' : ''
    if (k === 'title') {
      html =
        '<img class="shade" src="./khulna/img/dither.png"><div class="menu col g12"><h1 class="col g12"><span class="must">' +
        bangla(GAME.native, 20, 2) +
        '</span>' +
        logo(innerWidth < 700 ? 4 : 6) +
        '</h1>' +
        body('A farming game in Khulna, Bangladesh') +
        (data ? button('resume', 'Resume · day ' + (data.district.run.day + 1), 'mustard', 'play') : '') +
        button('new', 'New run', data ? 'ink' : 'mustard', 'sprout') +
        '<div class="row g8">' +
        button('past', 'Past runs', 'ink', 'trophy') +
        button('album', 'Cards · ' + saves.cards().length, 'ink', 'card') +
        '</div>' +
        '<div class="row g8">' +
        button('import', 'Import', 'ink', 'upload') +
        button('export', 'Export', 'ink', 'download') +
        '</div>' +
        '<div class="row g8">' +
        button('settings', 'Settings', 'ink', 'tools') +
        button('credits', 'Credits', 'ink') +
        '</div>' +
        body(GAME.credit, 'mut') +
        '</div>'
    } else {
      let name = '',
        content = ''
      if (k === 'settings') {
        name = 'Settings'
        content = prefs.html()
      } else if (k === 'remap') {
        name = 'Keyboard'
        content = prefs.remap()
      } else if (k === 'credits') {
        name = 'Credits'
        content = credits()
      } else if (k === 'away' && away) {
        name = 'Beyond Khulna'
        content =
          title(away.to) +
          body('A neighbour tends the farm while you are away.') +
          button('return/0', 'Return now', 'mustard') +
          button('return/3', 'Return in three days', 'teal')
      } else if (k === 'new') {
        name = 'New run'
        content =
          body('A pond, a gher, eight ducks and six hens in Sahas.') +
          '<div class="row g12 choices">' +
          ['woman', 'man']
            .map(
              (w) =>
                '<button data-action="who/' +
                w +
                '" class="p-' +
                (w === opts.who ? 'pick' : 'line') +
                ' col g4"><img class="px" src="./khulna/img/person_farmer_' +
                w +
                '.png">' +
                body(w === 'woman' ? 'Sari' : 'Lungi and gamchha') +
                '</button>',
            )
            .join('') +
          '</div>' +
          title('Season · six days') +
          '<div class="row g4 wrap">' +
          YEAR.order
            .map((t) => button('season/' + t, label(t), opts.season === t ? 'pick' : 'line'))
            .join('') +
          '</div>' +
          button('danger', 'Jackals and kites · ' + (opts.danger ? 'On' : 'Off'), 'line') +
          '<label class="row sp g8 t-title">Seed <input id="seed" maxlength="32" value="' +
          clean(opts.seed) +
          '"></label>' +
          (data ? body('Starting a run replaces the current farm.', 'red') : '') +
          button('start', 'Start at Sahas', 'mustard', 'play')
      } else if (k === 'pause') {
        name = 'Paused'
        content =
          button('continue', 'Continue', 'mustard', 'play') +
          button('export', 'Export save', 'line', 'download') +
          button('share', 'Share card', 'line', 'share') +
          button('settings', 'Settings', 'line', 'tools') +
          button('quit', 'Save and return to title', 'line')
      } else if (k === 'album') {
        name = 'Firefly cards'
        content =
          saves
            .cards()
            .filter((c: string) => /^[a-z]+$/.test(c))
            .map((c: string) => '<img class="px" src="./khulna/img/card_' + c + '.png">' + title(label(c)))
            .join('') || body('Stand still near the bamboo after dusk. Turn your lamp off.')
      } else if (k === 'past') {
        name = 'Past runs'
        content =
          saves
            .runs()
            .map(
              (r) =>
                title(clean(r.seed) + ' · ' + Number(r.score)) +
                body(Number(r.days) + ' days · ' + Number(r.jobs) + ' jobs'),
            )
            .join('') || body('Finished runs will appear here.')
      } else if (k === 'share' || k === 'end') {
        name = k === 'end' ? 'Run ended' : 'Jonaki'
        const r = last || (snapshot()?.district as any),
          run = r.run || r
        content =
          '<div id="share" class="col g8">' +
          title('Sahas · Khulna') +
          '<span class="t-hero">' +
          run.score +
          '</span>' +
          title(run.stats.jobs + ' jobs · Day ' + (run.day + 1)) +
          body(run.stats.bestNight + ' fireflies · ' + run.cards.length + ' cards') +
          body('tanziro.com', 'mutp') +
          '</div>'
        content += button('png', 'Save PNG', 'teal', 'download')
        if (k === 'end') content += button('quit', 'Title', 'mustard')
      }
      html = panel(
        'paper',
        [10, 14],
        '<header class="row sp g16"><span class="t-head">' +
          name +
          '</span>' +
          (k === 'pause' || k === 'away' || k === 'end' ? '' : back) +
          '</header>' +
          content,
        'col g12 sheet',
      )
    }
    root.innerHTML =
      html + (!persistent ? '<div class="savewarn t-body">Storage unavailable · cannot save</div>' : '')
    const seed = root.querySelector<HTMLInputElement>('#seed')
    if (seed) seed.oninput = () => (opts.seed = clean(seed.value))
  }
  root.onclick = (e) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action
    if (!key) return
    const [k, v] = key.split('/')
    if (k === 'return' && away) {
      state.min += Number(v) * 1440
      game?.enter(away.at, away.id)
      away = undefined
      resume()
      save()
      return
    }
    if (k === 'toggle') {
      prefs.toggle(v)
      return show('settings')
    }
    if (k === 'reset') {
      prefs.reset()
      return show('remap')
    }
    if (k === 'bind') {
      root.innerHTML = title('Press a key for ' + v)
      return prefs.bind(v, () => {
        input.clear()
        show('remap')
      })
    }
    if (k === 'png') {
      void sharePng(document.querySelector('#share')!)
      return
    }
    if (k === 'continue') return resume()
    if (k === 'resume' || k === 'start') {
      opts.seed = opts.seed.trim() || newSeed()
      void start(k === 'resume')
      return
    }
    if (k === 'season') {
      opts.season = v as Season
      return show('new')
    }
    if (k === 'who') {
      opts.who = v
      return show('new')
    }
    if (k === 'danger') {
      opts.danger = !opts.danger
      return show('new')
    }
    if (k === 'quit') {
      save()
      location.reload()
      return
    }
    if (k === 'export') return download()
    if (k === 'import') {
      const file = document.createElement('input')
      file.type = 'file'
      file.accept = '.txt'
      file.onchange = async () => {
        const f = file.files?.[0]
        if (!f || f.size > 500000) return
        const r = saves.importAll(await f.text(), !saves.loadRun())
        show('title')
        root
          .querySelector('.menu')
          ?.insertAdjacentHTML(
            'beforeend',
            body(r.ok ? 'Imported · ' + r.added + ' past runs' : 'Could not read this save'),
          )
      }
      file.click()
      return
    }
    show(k)
  }
  host.events.on('district:leave', (data) => {
    away = (data as { door: Door }).door
    game?.leave()
    save()
    show('away')
  })
  host.events.on('farm:report', (data) => {
    const d = data as { eggs: number; water: number; minutes: number }
    if (d.minutes > 0) {
      const line = document.createElement('div')
      line.className = 'awayreport p-ink t-body'
      line.textContent = 'Home again · ' + d.eggs + ' eggs in store · ' + d.water + ' kolshi used'
      document.body.append(line)
      setTimeout(() => line.remove(), 6000)
    }
  })
  host.events.on('host:save', save)
  host.events.on('host:pause', () => {
    if (active) {
      show('pause')
      save()
    }
  })
  host.events.on('host:resume', () => {
    if (page === 'pause') resume()
    else if (active && page !== 'away' && page !== 'loading') show('pause')
  })
  host.events.on('card:new', (data) => saves.addCards([(data as { place: string }).place]))
  host.events.on('name:lost', (data) => {
    last = (snapshot() as any)?.district
    saves.addRun(data)
    saves.clearRun()
    active = false
    show('end')
  })
  addEventListener('pagehide', save)
  addEventListener('visibilitychange', () => {
    if (document.hidden && active) {
      save()
      if (!state.paused) show('pause')
    }
  })
  setInterval(save, SAVE.everyS * 1000)
  show('title')
}
