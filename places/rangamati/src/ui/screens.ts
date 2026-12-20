import { button as btn, el } from './hud'
import { bangla, icon, weave } from './pixel'
import { logo, marks, rule } from './parts'
import { GAME } from './game'
import { TWIST, offerText } from './text.en'
import type { Game } from '../game'
import { supply, pour } from '../sim/fuel'
import { findCamp } from '../sim/night'
import { value } from '../jobs/fishing'
import { season } from '../jobs/calendar'
import { credits } from './credits'
import { settingsMenu } from './settings'
import { historyText } from './lake'
import { album } from './photo'
import { RIDE, SHOP } from '../tuning'
import { joma } from '../jobs/run'
export const count = (n: number, singular: string, plural = singular + 's') =>
  n + ' ' + (n === 1 ? singular : plural)
export const safe = (t: unknown) => String(t).replace(/[&<>"']/g, '')
export function download(name: string, file: Blob) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(file)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function screen(g: Game) {
  const { run: r, page: k } = g,
    menu = el('menu'),
    back = btn('escape', 'Back'),
    go = (a: string, t: string) => btn(a, t, 'go')
  let title = '',
    content = '',
    buttons = back
  const current = g.current
  menu.className = k
  if (k === 'title') {
    menu.innerHTML = `<img class="bg" src="./img/bg_title.jpg" alt=""><div class="side col"><img class="dither" src="./img/dither.png" alt=""><div class="loom">${weave(Math.max(1100, innerHeight), 2, true)}</div>
 <div class="lit">${bangla(GAME.native, 20, innerHeight < 520 ? 2 : 3)}</div><h1 aria-label="Rangamati">${logo(innerWidth < 610 || innerHeight < 520 ? 4 : 7)}</h1>
 <div class="col g8 titlelist">${current ? go('resume', 'Resume · Day ' + (current.day - current.startDay + 1)) : ''}${btn('new', 'New run', current ? 'ink' : 'go')}${btn('past', 'Past runs', 'ink')}${btn('album', 'Postcards', 'ink')}${btn('settings', 'Settings', 'ink')}${btn('credits', 'Credits', 'ink')}</div>
 <div class="mut">${g.error || (!g.saves.persistent ? 'Storage unavailable. Runs cannot be saved.' : GAME.credit)}</div></div>`
    return
  }
  if (k === 'new') {
    title = 'New run'
    content = `<div class="row g12"><img class="px" src="./img/big_cng.png" alt=""><img class="px" src="./img/big_engine_nouka.png" alt=""></div><p>You start at Asambosti with Tk 500. Stop here to take your first fare. The owner collects Tk 700 at dawn for the daily hire, the joma. Three missed payments end your run.</p>
 <label class="row sp g8">Driver<select id="driver"><option value="driver">Tapan</option><option value="driver_woman">Mita</option></select></label>
 <label class="row sp g8">Season<select id="season"><option value="22">November · High lake</option><option value="2">January · Winter</option><option value="9">April · Dry</option><option value="13">June · Monsoon</option></select></label>
 <label class="row sp g8">Run seed<input id="seed" spellcheck="false" maxlength="28" value="${safe(g.seed)}"></label>${current ? '<p>Starting over replaces your saved run.</p>' : ''}`
    buttons = back + go('start', 'Start driving')
  }
  if (k === 'pause') {
    title = 'Paused'
    content = `<div class="row sp"><span>Day ${g.day} · ${safe(r.seed)}</span><span>Tk ${r.money} · Joma ${joma(r)}</span></div>${rule}
 <p>W S · Drive or reverse &nbsp; A D · Steer &nbsp; Space · Brake<br>Shift · Cruise &nbsp; E · Stop and trade &nbsp; O · Engine &nbsp; L · Lamp<br>M · Chart &nbsp; C · Hold for a photo &nbsp; G · Horn<br>F · Fish &nbsp; T · Camp &nbsp; Z · Sleep &nbsp; H · Help</p>
 <div class="row wrap g8">${btn('past', 'Past runs')}${btn('album', 'Postcards')}${btn('about', 'About the lake')}${btn('settings', 'Settings')}${btn('title', 'Title screen')}${r.job ? btn('cancel', 'Leave job') : ''}</div><span class="mutp">${g.error || 'Saved in this browser'}</span>`
    buttons = go('continue', 'Resume')
  }
  if (k === 'past') {
    title = 'Past runs'
    content =
      g.saves
        .runs()
        .map(
          (s, i) =>
            `<div class="row sp g8"><span class="t-title">Tk ${Number(s.score)}</span> ${count(Number(s.days), 'day')} ${btn('replay-' + i, 'Replay ' + safe(s.seed))}</div>`,
        )
        .join('') || '<p>Finished runs appear here.</p>'
    content +=
      '<p>Export to keep a copy. Safari may clear saves after seven days away. Import adds past scores only.</p><input type="file" id="file" hidden accept=".txt"><span id="report"></span>'
    buttons = back + btn('import', 'Import') + go('export', 'Export')
  }
  if (k === 'offers') {
    title = g.atlas.site(r.siteId).en
    content = g.offers
      .map((j, i) => {
        const t = offerText(j)
        return `<button class="offer p-${i ? 'line' : 'pick'} row g12" data-do="${i + 1}"><img class="px" alt="${j.by}" src="./img/${j.by === 'road' ? 'v_cng' : 'v_engine_nouka'}.png"><span class="col g4"><span class="t-title">${t.title}</span><span class="mutp">${t.line} · ${['Calm', 'Fair', 'Bold'][i]}${j.twists.length ? ' · ' + j.twists.map((t) => TWIST[t]).join(', ') : ''}${j.timeLimitS ? ' · ' + j.timeLimitS + ' s' : ''}</span><span class="row g4">${icon('coins')} Tk ${j.pay}</span></span><span class="t-head lakec">${i + 1}</span></button>`
      })
      .join('')
    const p = g.at,
      other = g.by === 'road' ? 'water' : 'road'
    const cost =
      r.parked[other] === r.siteId
        ? 0
        : 60 +
          Math.round(
            ((other === 'road'
              ? g.atlas.byRoad(r.parked.road, r.siteId)
              : g.atlas.byWater(r.parked.water, r.siteId, r.level)) ?? 0) / 250,
          ) *
            10
    buttons =
      back +
      (p?.sell ? btn('shop', 'Shop') : '') +
      btn('fuel', 'Fuel') +
      btn('r', 'R · Ask · 10 min') +
      (p?.stand && p.moor
        ? go('swap', (g.by === 'road' ? 'Boat' : 'CNG') + (cost ? ' · Tk ' + cost : ''))
        : '')
  }
  if (k === 'settings') {
    title = 'Settings'
    content = settingsMenu(g)
  }
  if (k === 'credits') {
    title = 'Credits'
    content =
      '<p>Rangamati by <a href="https://tanziro.com/" target="_blank" rel="noopener">Tanzir Rahman</a></p><p>I make browser games set in Bangladesh. Here, the same hills that guide you along the Link Road become islands to steer around on Kaptai Lake.</p>' +
      credits.replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a target="_blank" rel="noopener" href="$2">$1</a>')
  }
  if (k === 'about') {
    title = 'About the lake'
    content = historyText
  }
  if (k === 'photo' || k === 'album') {
    title = k === 'photo' ? 'Picture taken' : 'Postcards'
    const list = k === 'photo' ? [g.photo!] : Object.values(album(g))
    content = list.length
      ? '<div class="row g12 wrap album">' +
        list
          .map(
            (p) =>
              '<figure class="col g4"><img class="px" width="232" height="152" src="' +
              p.image +
              '" alt=""><figcaption>' +
              safe(p.name) +
              '</figcaption></figure>',
          )
          .join('') +
        '</div>'
      : '<p>Stop at a place, switch off the engine with O and hold C for two seconds.</p>'
  }
  if (k === 'shop') {
    const p = g.at!
    title = p.en
    content =
      '<span class="t-title">Tk ' +
      r.money +
      ' · Hull ' +
      Math.round(r.hull * 100) +
      '%</span><p>' +
      r.food +
      ' meals · ' +
      r.wood +
      ' wood · ' +
      r.cans +
      ' cans · ' +
      r.unsold +
      ' unsold postcards</p><div class="row wrap g8">' +
      (p.sell.includes('f') || p.sell.includes('j')
        ? btn('buy-food', 'Food · ' + SHOP.food) + btn('buy-wood', 'Wood · ' + SHOP.wood)
        : '') +
      (/[jod]/.test(p.sell) ? btn('buy-can', 'Can · ' + SHOP.can) : '') +
      (p.sell.includes('i') && !r.ice ? btn('buy-ice', 'Ice · ' + SHOP.ice) : '') +
      (p.sell.includes('r') && r.hull < 1 ? btn('buy-repair', 'Repair · ' + SHOP.repair + ' / 10%') : '') +
      (r.unsold && /[jmf]/.test(p.sell)
        ? btn('buy-sell', 'Sell cards · ' + r.unsold * SHOP.card, 'go')
        : '') +
      '</div>'
  }
  if (k === 'shop' && ['reserve_bazar', 'kaptai_jetty'].includes(g.at?.key ?? '')) {
    content +=
      '<h3 class="t-title">Boatyard</h3><div class="row g8 wrap">' +
      btn('tour', 'Tour boat · Tk ' + RIDE.tour.price) +
      btn('speed', 'Speedboat · Tk ' + RIDE.speed.price) +
      '</div>'
  }
  if (k === 'fuel') {
    title = g.at?.en ?? 'Fuel'
    const q = g.at ? supply(g, g.at.id) : null
    content =
      '<div id="tank"></div>' +
      (q?.litres
        ? '<p>Hold to pour · Tk ' +
          q.price +
          ' per litre</p><div class="row g8">' +
          go('pump', 'Fill tank') +
          (g.freeCans ? btn('canfill', 'Fill cans') : '') +
          '</div>'
        : '<p>No ' + g.fuel + ' for sale here today.</p>')
    buttons =
      back +
      (g.at?.sell ? btn('shop', 'Shop') : '') +
      (r.reserve?.[g.fuel] ? btn('use', 'Use can') : '') +
      (g.dry ? btn('help', 'Wave for help') : '')
  }
  if ((k === 'offers' || k === 'fuel') && g.transfer) {
    content += '<p>A dry stretch divides the Chengi. Transfer your boat to the other side.</p>'
    buttons += btn('chengi', g.at?.far ? 'Return to Mahalchhari' : 'Continue up Chengi')
  }
  if (k === 'dusk') {
    title = 'Dusk on the lake'
    content =
      '<p>Find a flat shore for camp, or keep travelling through the night. The joma is Tk ' +
      joma(r) +
      '.</p><p>' +
      (season(r.day).ban
        ? 'Closed season. Nets are put away.'
        : 'At night, stop the boat and press F to fish. Lift when the shoal gathers close.') +
      '</p>'
    buttons =
      btn('continue', 'Keep going') +
      (!season(r.day).ban && g.by === 'water' ? btn('net', 'Fish') : '') +
      go('camp', 'Find camp')
  }
  if (k === 'pitch') {
    const c = findCamp(g)!
    title = 'Pitch a tent'
    content =
      '<div class="row g12"><img src="./img/big_tent.png" class="px" alt=""><span>' +
      Math.round(c.quality * 100) +
      '% · ' +
      c.why +
      '<br>' +
      r.wood +
      ' wood · ' +
      r.food +
      ' meals</span></div><p>One bundle burns for three hours. One meal feeds two people. Add wood and eat before sleeping.</p>'
    buttons = back + go('pitch', 'Pitch here')
  }
  if ((k === 'offers' || k === 'fuel' || k === 'shop') && g.at?.sell.includes('m') && (r.fish || r.rui))
    buttons += btn(
      'fish-sale',
      'Sell fish · Tk ' + Math.round(value(r.fish, r.hour % 24, r.ice, r.rui) * (r.catchShare ?? 1)),
    )
  if (k === 'dawn') {
    title = 'The joma book'
    const due = r.last!.due
    content = `<p>${r.nightReport ?? ''}</p><div class="row sp g12"><span class="t-title">Day ${g.day - 1} · ${r.last!.paid ? 'Paid' : 'Missed'} Tk ${due}</span>${marks(r.marks)}</div>${rule}<p>Tk ${r.money} left. Tomorrow’s hire is Tk ${joma(r)}.</p>`
    buttons =
      (r.marks && r.money >= due ? btn('clear', 'Clear one mark · Tk ' + due) : '') +
      go('continue', 'Day ' + g.day)
  }
  if (k === 'end' || k === 'share') {
    title = k === 'share' ? 'Rangamati' : 'The keys go back'
    content = `<div id="score" class="col g12"><span class="t-hero">Tk ${r.earned}</span>${rule}<div class="t-title">${count(g.day - 1, 'day')} · ${count(r.stats.jobs, 'job')} · ${count(r.stats.people, 'person', 'people')}</div><p>${Math.round(r.stats.kg)} kg of fish · ${Object.keys(r.cards).length} postcards · ${safe(r.seed)}</p></div><span id="copy"></span>`
    buttons =
      k === 'end'
        ? btn('title', 'Title') + btn('share', 'Share') + btn('export', 'Export') + go('new', 'Try again')
        : back + btn('copy', 'Copy score') + go('png', 'Save PNG')
  }
  menu.innerHTML = `<div class="p-paper col g12 sheet">${['dawn', 'end', 'share'].includes(k) ? '<div class="edge">' + weave(600) + '</div>' : ''}<div class="row sp g12"><h2 class="t-head">${title}</h2>${k === 'offers' ? '<span>Tk ' + r.money + '</span>' : ''}</div>${content}<div class="row g8 wrap buttons">${buttons}</div></div>`
  if (k === 'fuel') {
    const refresh = () => {
      const q = g.at ? supply(g, g.at.id) : null
      el('tank').innerHTML =
        '<span class="t-title">Tk ' +
        r.money +
        ' · ' +
        g.fuel +
        '</span><p>Tank ' +
        r.fuel[g.fuel].toFixed(2) +
        ' / ' +
        RIDE[g.b.ride].tank +
        ' L · Cans ' +
        (r.reserve?.[g.fuel] ?? 0).toFixed(1) +
        ' L</p>' +
        (q ? 'Stock ' + q.litres.toFixed(1) + ' L' : '')
    }
    refresh()
    for (const name of ['pump', 'canfill']) {
      const node = menu.querySelector<HTMLButtonElement>('[data-do="' + name + '"]')
      if (!node) continue
      let id = 0
      node.onpointerdown = (e) => {
        node.setPointerCapture(e.pointerId)
        const fill = () => {
          if (g.page !== 'fuel') {
            clearInterval(id)
            return
          }
          pour(g, name === 'canfill')
          refresh()
        }
        fill()
        id = window.setInterval(fill, 300)
      }
      node.onlostpointercapture = () => clearInterval(id)
      node.onclick = (e) => {
        if (!e.detail) {
          pour(g, name === 'canfill')
          refresh()
        }
      }
    }
  }
  if (k === 'past')
    (el('file') as HTMLInputElement).onchange = async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0]
      if (!f) return
      try {
        const a = g.saves.importAll(await f.text())
        el('report').textContent = a.ok ? a.added + ' scores added' : 'Cannot read this file'
      } catch {
        el('report').textContent = 'Cannot read this file'
      }
    }
}
