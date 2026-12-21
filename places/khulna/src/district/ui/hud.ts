import type { Game } from '../game'
import { cropState } from '../farm/farm'
import { CROPS, SEED, CARE, BED } from '../tuning'
import {
  time,
  label,
  place,
  score,
  state,
  card,
  button,
  body,
  title,
  mini,
  keys,
  item,
  panel,
  meter,
  C,
  replace,
} from './kit'
export class Hud {
  root: HTMLElement
  constructor(public g: Game) {
    const root = (this.root = g.host.uiRoot)
    root.classList.add('khulna')
    root.innerHTML =
      '<div class="corners"></div><div class="map"></div><div class="side"></div><div class="hints"></div><div class="modal"></div>'
    root.onclick = (e) => {
      const k = (e.target as Element).closest<HTMLElement>('[data-action]')?.dataset.action
      if (k) g.action(k)
    }
  }
  slot(name: string, html: string) {
    replace(this.root.querySelector('.' + name)!, html)
  }
  list() {
    const { farm: f, host } = this.g
    const ready = f.beds.filter((b) => ['ready', 'overgrown'].includes(cropState(b))),
      dry = f.beds.find((b) => b.water < 0.3 && b.crop)
    return panel(
      'ink',
      [6, 10],
      '<header class="row sp">' +
        title('Today', 'must') +
        body('Day ' + (f.day + 1) + ' · Tk ' + host.wallet.money(), 'mut') +
        button('today', '×', 'slot') +
        '</header>' +
        (ready.length
          ? item(
              'sprout',
              'guide/' + ready[0].id,
              ready.length + ' ready to pick',
              label(ready[0].crop!.k) + ' · ' + ready[0].id,
            )
          : '') +
        item(
          'water',
          dry ? 'guide/' + dry.id : 'guide/pond',
          dry ? 'Dry beds' : 'Fill a kolshi',
          dry ? 'Water ' + dry.id : 'At the steps by the pond',
        ) +
        item('pin', 'jobs', 'Job board', 'At the village gate') +
        this.g.evening.list() +
        item('map', 'guide/board', 'Dumuria', 'Follow the lane from the gate') +
        '<div class="row g8">' +
        button('store', 'Store', 'teal') +
        button('chart', 'Chart') +
        button('guide/home', 'Home') +
        '</div>',
      'col g6 chores',
    )
  }
  modal() {
    const g = this.g,
      f = g.farm,
      b = g.bed
    if (g.panel === 'bed' && b) {
      const s = cropState(b),
        free = ['done', 'dead', 'empty'].includes(s)
      return card(
        b.crop ? label(b.crop.k) : b.macha ? 'Macha' : 'Empty bed',
        body('Bed ' + b.id + ' · ' + label(s), 'mutp') +
          meter('water', 'Water', b.water, C.sky) +
          meter('salt', 'Salt', b.salt) +
          meter('snail', 'Snails', b.snail) +
          meter('firefly', 'Larvae', b.jonaki) +
          (['ready', 'overgrown'].includes(s) ? button('pick', 'Pick', 'mustard', 'sprout') : '') +
          (free
            ? body('Sow for Tk ' + SEED.price) +
              Object.entries(CROPS)
                .filter(([, c]) => !!c.macha === b.macha && c.seasons.includes(f.season))
                .map(([k]) => button('sow/' + k, label(k), 'teal'))
                .join('')
            : '') +
          button('water', g.water ? 'Water from ' + g.source : 'Find water', 'line', 'water') +
          button('weed', 'Weed · ' + Math.round(b.weeds * 100) + '%', 'line', 'leaf') +
          button('spray', 'Spray · fewer fireflies', 'line', 'spray'),
      )
    }
    if (g.panel === 'store')
      return card(
        'Store',
        title('Tk ' + g.host.wallet.money(), 'teal') +
          Object.entries(f.store)
            .filter(([k, v]) => v > 0 && !k.startsWith('clean_'))
            .map(
              ([k, v]) =>
                '<div class="row sp">' +
                title(label(k)) +
                title(v) +
                (v >= 1 && g.skills.food(k) ? button('eat/' + k, 'Eat', 'line') : '') +
                '</div>',
            )
            .join(''),
      )
    if (g.panel === 'chart') return g.travel.chart()
    return g.skills.modal() || g.bridge.menu() || g.work.modal() || g.evening.modal()
  }
  draw() {
    const g = this.g,
      { p, farm: f, host } = g,
      w = g.view.w,
      pl = g.place,
      phone = innerWidth <= 900 || innerHeight < 560 || matchMedia('(pointer:coarse)').matches
    const l = label(f.season) + ' · ' + time(f.minute)
    const e = g.evening,
      j = e.jar
    const note =
      p.blocked ||
      (p.wet > 1 ? 'Swimming' : p.wet ? 'Wading' : g.bed ? 'Bed ' + g.bed.id : 'Tk ' + host.wallet.money())
    this.slot(
      'corners',
      place(pl.en, l, phone ? '' : pl.bn) +
        score(g.score, g.streak) +
        state({
          meters: [
            host.needs.get().energy,
            g.water / (1 + g.run.tools.bhar),
            1 - g.travel.damage / CARE.vanHits,
          ],
          v: j ? j.n + '/' + j.cap : g.water * BED.kolshiL,
          unit: j ? 'in jar' : 'L · kolshi',
          gauge: j ? ['jar', j.n / j.cap, '#E6F07A'] : ['water', g.water, C.sky],
          note,
        }) +
        '<nav class="row g4">' +
        button('today', 'Today', 'ink') +
        button('chart', phone ? 'M' : host.options?.keys.chart?.replace(/^Key/, '') || 'M', 'ink', 'map') +
        button('jobs', phone ? 'J' : host.options?.keys.jobs?.replace(/^Key/, '') || 'J', 'ink') +
        button('pause', '', 'ink', 'pause') +
        (phone ? button('bell', '', 'ink', 'whistle') : '') +
        (e.dark ? button('lamp', e.lamp ? 'Light off' : 'Lamp', 'ink') : '') +
        '</nav>' +
        (e.atHome && !phone
          ? '<div class="lights">' +
            panel(
              'ink',
              [1, 6],
              title(e.last, 'ff') +
                body('fireflies · ' + (e.last - e.before >= 0 ? '+' : '') + (e.last - e.before)),
            ) +
            '</div>'
          : '') +
        (e.warn ? '<div class="warning">' + panel('red', [2, 6], body(e.warn)) + '</div>' : ''),
    )
    const target = g.target
    let hint = '',
      dot = ''
    if (target) {
      const dx = target[0] - p.x,
        dz = target[1] - p.z,
        scale = Math.max(2, Math.hypot(dx, dz) / 54)
      const [a, b] = g.world.geo.toLonLat(p.x, p.z),
        [c, d] = g.world.geo.toLonLat(target[0], target[1])
      const m = Math.round(
        Math.hypot((a - c) * g.world.man.lens.mPerDeg[0], (b - d) * g.world.man.lens.mPerDeg[1]),
      )
      hint =
        '<i class="arrow" style="transform:rotate(' +
        Math.atan2(dx + dz, dx - dz) +
        'rad)"></i>' +
        body(g.destination + ' · ' + (m > 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'))
      dot = '<i class="pin" style="left:' + (58 + dx / scale) + 'px;top:' + (58 + dz / scale) + 'px"></i>'
    }
    const map =
      '<img class="px abs" style="width:2560px;height:4096px;left:' +
      Math.round(62 - p.x / 2) +
      'px;top:' +
      Math.round(62 - p.z / 2) +
      'px" src="' +
      host.assets.url('khulna/img/chart_2x.png') +
      '">' +
      dot
    this.slot('map', phone ? '' : mini(map))
    this.slot('side', g.today && !g.panel && !g.travel.riding ? this.list() : '')
    const key = (name: string, fallback: string) =>
      host.options?.keys[name]?.replace(/^Key|^Digit/, '') || fallback
    this.slot(
      'hints',
      (g.skills.strip() || g.work.strip()) +
        (!phone
          ? keys([
              [key('act', 'E'), g.a === 'Sweep' ? 'Hold · sweep' : g.a],
              [key('second', 'F'), g.b],
              j ? [key('lamp', 'L'), 'Lamp'] : [key('today', 'Tab'), 'Today'],
            ])
          : '') +
        '<div class="guide row g8">' +
        (g.noticeS > 0
          ? panel('ink', [1, 6], title(g.message, 'must'))
          : hint
            ? panel('ink', [1, 6], hint)
            : '') +
        '</div>',
    )
    if (phone)
      for (const key of ['act', 'second']) {
        const el = document.querySelector('[data-hold="' + key + '"]')
        if (el) el.textContent = key === 'act' ? g.a : g.b
      }
    this.slot('modal', this.modal())
    this.root.classList.toggle('open', !!g.panel)
    this.root.classList.toggle('climb', g.work.busy || !!g.skills.climb)
    this.root.classList.toggle('night', !!j)
    this.root.classList.toggle('breach', g.work.breach.active)
  }
}
