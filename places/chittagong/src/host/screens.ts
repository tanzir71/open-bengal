import { apply, initial, controls } from './settings'
import { share } from './share'
import details from '../../handover/credits.md?raw'
import type { DistrictModule, Host } from '../district'
import { makeSaves } from '../district/jobs/save'
import { newRun, summary } from '../district/jobs/run'
import { newSeed } from '../district/jobs/rng'
import { SEASONS, SAVE } from '../district/tuning'
import { logo, body, panel, title, rule, mark } from '../district/ui/parts.js'
import { GAME } from '../district/ui/game.js'
import type { Input } from './input'
export type State = { min: number; phase: number; money: number; needs: { energy: number; fuel: number } }
const b = (id: string, text: string, k = 'paper') =>
  `<button class="btn p-${k}" data-menu="${id}">${text}</button>`
const safe = (s: unknown) =>
  String(s ?? '')
    .replace(/[^a-z0-9 ._-]/gi, '')
    .slice(0, 40)
function download(name: string, content: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export class Screens {
  prefs = initial()
  root = document.querySelector<HTMLElement>('#menu')!
  saves: ReturnType<typeof makeSaves>
  mode = 'title'
  active = false
  warning = ''
  last = 0
  result: any
  constructor(
    readonly h: Host,
    readonly port: DistrictModule,
    readonly state: State,
    readonly input: Input,
  ) {
    this.saves = makeSaves(h.storage)
    if (!this.saves.persistent) this.warning = 'Can’t save on this device. You can still play.'
    Object.assign(this.prefs, this.saves.settings())
    apply(this.prefs, input)
    input.rebind = (key, action) => {
      if (key !== 'Escape') {
        this.prefs.keys[key] = action
        this.saves.saveSettings(this.prefs)
        apply(this.prefs, input)
      }
      this.show('settings')
    }
    this.root.onclick = (e) => {
      const bind = (e.target as Element).closest<HTMLElement>('[data-bind]')
      if (bind) {
        this.input.binding = bind.dataset.bind!
        bind.textContent = 'Press a key'
        return
      }
      const k = (e.target as Element).closest<HTMLElement>('[data-menu]')?.dataset.menu
      if (k) this.choose(k)
    }
    this.root.onchange = async (e) => {
      const field = e.target as HTMLInputElement
      if (field.dataset.pref) {
        Object.assign(this.prefs, { [field.dataset.pref]: field.checked })
        this.saves.saveSettings(this.prefs)
        apply(this.prefs, input)
        return
      }
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      this.warning = 'Could not read this save.'
      try {
        if (file.size < 1000000) {
          const r = this.saves.importAll(await file.text())
          if (r.ok) this.warning = `Added ${r.added} past runs.`
        }
      } catch {}
      this.show('past')
    }
    h.events.on('district:ready', () => this.save())
    h.events.on('pass:taken', () => {
      if (!this.active) return
      this.result = summary((port.save() as any).run, Date.now())
      this.saves.addRun(this.result)
      this.saves.clearRun()
      this.active = false
      this.show('ended')
    })
    h.events.on('host:resume', (data: any) => {
      if (data?.skip) this.state.min += data.skip
    })
    addEventListener('pagehide', () => this.save())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active) {
        this.save()
        if (!this.mode) this.show('pause')
      }
    })
  }
  save() {
    if (!this.active) return
    const data = { ...this.state, port: this.port.save() }
    if (!this.saves.saveRun(data)) this.warning = 'Can’t save. Device storage is full.'
    this.last = this.state.min
  }
  logbook() {
    try {
      return JSON.parse(this.h.storage.getItem('ctg-port.logbook') || '[]')
    } catch {
      return []
    }
  }
  play(data: any) {
    const r = data.run
    if (r) {
      r.logbook = this.logbook()
      Object.assign(this.state, { min: r.min, phase: r.phase, money: r.money, needs: { ...r.needs } })
    } else {
      Object.assign(this.state, { min: data.min, phase: data.phase, money: data.money, needs: data.needs })
      data = data.port
    }
    this.port.restore(data)
    this.port.enter({ lon: 91.806, lat: 22.303 }, 'start')
    this.active = true
    this.back()
    this.save()
  }
  back() {
    this.mode = ''
    this.root.hidden = true
    this.root.replaceChildren()
    document.body.classList.remove('overlay')
    this.input.reset()
  }
  show(mode: string) {
    this.input.binding = ''
    this.mode = mode
    this.root.hidden = false
    this.input.reset()
    document.body.classList.add('overlay')
    const saved = this.saves.loadRun(),
      rows = this.saves.runs(),
      r = this.result
    const warn = this.warning ? body(this.warning, 'red') : ''
    const card = (label: string, html: string) =>
      panel('ink', [12, 16], `<h2 class="t-head">${label}</h2>${warn}${html}`, 'col g12 dialog')
    const back = b('back', 'Back')
    let html = ''
    if (mode === 'title') {
      const v = saved?.port?.run
      html = `<div class="title-art"><img class="bg" src="${this.h.assets.url('ctg-port/ui/bg_title.jpg')}" alt=""><img class="dither" src="${this.h.assets.url('ctg-port/ui/dither.png')}" alt=""></div>
 <div class="home col g12"><h1>${logo(innerHeight < 540 ? 4 : 7)}</h1>${title('Chittagong Port · Bangladesh')}${warn}
 ${v ? b('resume', `Resume · ${v.stats.jobs} shifts`, 'mustard') : ''}${b('new', 'New run', v ? 'paper' : 'mustard')}
 <div class="row g8">${b('logbook', 'Logbook')}${b('past', 'Past runs')}${b('about', 'About me')}</div><div class="row g8">${b('settings', 'Settings')}${b('credits', 'Credits')}</div>
 </div><div class="credit t-body">${GAME.credit}</div>`
    }
    if (mode === 'new')
      html = card(
        'New run',
        `<div class="row g12"><label>Start in <select id="season">${SEASONS.map((k) => `<option ${k === 'spring' ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
 <label>Docker <select id="who"><option>man</option><option>woman</option></select></label></div>
 <label class="row g8"><input id="storms" type="checkbox" checked> Cyclone signals</label>
 <label>Seed <input maxlength="32" id="seed" value="${newSeed()}"></label>
 ${body(saved ? 'Starting replaces your current run.' : 'A friend can use this seed to get the same jobs.', 'mut')}
 ${b('start', 'Start at Gate 1', 'mustard')}${back}`,
      )
    if (mode === 'logbook')
      html = card(
        'Ship logbook',
        this.logbook()
          .map((q: any) =>
            panel(
              'slot',
              [4, 6],
              title(safe(q.ship)) +
                body(`Day ${Number(q.day)} · ${safe(q.berth || 'Anchorage')} · ${Number(q.moves)} moves`),
              'col g4',
            ),
          )
          .join('') +
          (!this.logbook().length
            ? body('Finish a ship job to record her name, berth and cargo moves.', 'mut')
            : '') +
          back,
      )
    if (mode === 'settings') html = card('Settings', controls(this.prefs, this.input) + back)
    if (mode === 'credits')
      html = card(
        'Credits',
        `<div class="col g12 credits">${details
          .split('\n')
          .slice(6)
          .filter((x) => x.trim())
          .map((x) =>
            x.startsWith('## ')
              ? title(x.slice(3), 'mint')
              : body(
                  x
                    .replace(/^- /, '')
                    .replace(
                      /https?:\/\/[^\s]+/g,
                      (u) => `<a href="${u}" target="_blank" rel="noopener">${new URL(u).hostname}</a>`,
                    ),
                ),
          )
          .join('')}</div>` + back,
      )
    if (mode === 'about')
      html = card(
        'About me',
        `<p>I’m <a href="https://tanziro.com/" target="_blank" rel="noopener">Tanzir Rahman</a>. I make browser games about places and everyday work in Bangladesh.</p><p>At Chittagong Port, the river sets the pace. In High Water you have until the next high tide to get a ship ready to sail.</p>${body('The layout, tides and pay are for the game only.', 'mut')}${back}`,
      )
    if (mode === 'pause') {
      const run = (this.port.save() as any).run
      html = card(
        'Paused',
        `${body(`${safe(run.seed)} · ${run.stats.jobs} shifts · ${run.money} taka`)}${b('continue', 'Resume', 'mustard')}${run.job ? b('quit', 'Give up this job') : ''}${b('settings', 'Settings')}${b('export', 'Export save')}${b('title', 'Return to title')}`,
      )
    }
    if (mode === 'past')
      html = card(
        'Past runs',
        `<div class="col g6">${rows.map((q: any, i: number) => `<div class="row sp g16">${title(Number(q.score).toLocaleString())} ${body(safe(q.seed))} ${b('replay' + i, 'Replay seed')}</div>`).join('') || body('Your best 50 finished runs will appear here.')}</div>
 ${body('Safari may clear saves after seven days away. Import adds past runs and leaves your current shift alone.', 'mut')}
 <div class="row g12">${b('export', 'Export')}<label class="btn p-paper">Import<input type="file" hidden accept=".txt"></label>${back}</div>`,
      )
    if (mode === 'ended' || mode === 'share')
      html = card(
        mode === 'ended' ? 'The port took your pass' : 'High Water',
        `<div id="card" class="col g8">${title('Chittagong Port · Bangladesh')}<span class="t-hero must">${r.score}</span>${body(`${r.jobs} shifts · ${r.moves} moves · ${r.ships} ships`)}${body(`Day ${r.days} · ${safe(r.seed)}`)}</div>
 ${b('share', 'Save share card', 'mustard')}${b('export', 'Export')}${b('title', 'Title')}`,
      )
    this.root.innerHTML = html
  }
  choose(k: string) {
    const value = (id: string) => this.root.querySelector<HTMLInputElement>('#' + id)!.value
    if (k === 'share') {
      this.show('share')
      void share(this.h, this.result)
      return
    }
    if (k === 'start')
      return this.play({
        run: newRun({
          seed: safe(value('seed')) || newSeed(),
          who: value('who'),
          season: value('season'),
          storms: this.root.querySelector<HTMLInputElement>('#storms')!.checked,
        }),
      })
    if (k.startsWith('replay')) {
      const q = this.saves.runs()[Number(k.slice(6))]
      return this.play({
        run: newRun({
          seed: safe(q.seed),
          season: SEASONS.includes(q.season) ? q.season : 'spring',
          who: q.who === 'woman' ? 'woman' : 'man',
        }),
      })
    }
    if (k === 'resume') return this.play(this.saves.loadRun())
    if (k === 'continue') return this.back()
    if (k === 'quit') {
      this.back()
      this.input.press('quit')
      return
    }
    if (k === 'back') k = this.active ? 'pause' : 'title'
    if (k === 'title') {
      this.save()
      this.active = false
    }
    if (k === 'export') {
      this.save()
      download('high-water.txt', this.saves.exportAll())
      return
    }
    this.show(k)
  }
  tick() {
    if (this.input.pressed('pause')) {
      if (!this.mode) {
        this.save()
        this.show('pause')
      } else if (this.mode === 'pause') this.back()
      else if (this.mode !== 'title') this.choose('back')
      return false
    }
    if (this.mode) {
      if (this.input.pressed('enter') || this.input.pressed('act'))
        this.root.querySelector<HTMLButtonElement>('.p-mustard')?.click()
      return false
    }
    if (this.state.min - this.last >= SAVE.everyS) this.save()
    return true
  }
}
