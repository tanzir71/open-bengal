import { btn, panel, name, map } from './parts'
import { heading } from './screens'
import { bar, C, icon } from './pixel'
import type { Run } from '../sim/run'
import { type World } from '../world/world'
import { leg, liftNow, kgAboard, siteOf, calls, clock } from '../dispatch/front'
import { LOAD, TWISTS } from '../tuning'
import { tone } from './hud'
export function loadPanel(w: World, r: Run) {
  const { D, T: t } = r,
    h = D.heli,
    front = w.front,
    c = D.camps[h.at]
  const lift = liftNow(front, t, D),
    kg = kgAboard(h) + h.fuelL * LOAD.fuelKgPerL
  const dest = siteOf(front, D, r.target) ?? front.sites[0]
  const out = leg(front, t, D, h, dest),
    home = Math.min(
      ...front.sites.filter((s) => D.fuel[s.id] > 1).map((s) => leg(front, t, D, dest, s).litres),
    )
  const need = Math.ceil(out.litres + home)
  const line = Number.isFinite(need)
    ? `${dest.en} and a pump · ${need} L · ${h.fuelL >= need ? 'In range' : 'Short by ' + Math.ceil(need - h.fuelL) + ' L'}`
    : 'No pump stocked'
  return panel(
    `<div class="row sp">${heading('Load up')} ${Math.round(kg)} / ${Math.floor(lift)} kg</div>
 ${bar(kg / lift, C.teal, 26, 8, 10)}
 <div class="row g8">${btn('−', 'off', 'teal')}${h.teams} teams ${btn('+', 'board', 'teal')} ${c.ready} ready · ${c.resting.length} resting</div>
 <div class="row g8">${btn('−', 'dump', 'teal')}${Math.floor(h.fuelL)} L ${btn('+', 'add', 'teal')} ${Math.floor(D.fuel[h.at])} L here</div>
 <div class="row g4">${btn('Crate ' + h.crates, 'crate', 'teal')}${btn('Drums ' + h.drums, 'drums', 'teal')}${h.crates || h.drums ? btn('Off', 'discard', 'ink') : ''}</div>
 <span class="${h.fuelL < need ? 'red' : ''}">${line}</span>
 ${btn('Ready · Space', 'ready', 'mustard')}`,
    'paper',
  )
}
export function planning(w: World, r: Run, morning: boolean) {
  const { D, T: t } = r,
    f = w.front,
    [x, z] = f.box,
    list = calls(f, t, D)
  const places = f.sites.filter((s) => s.kind !== 'post' || D.plan.posts.includes(s.id))
  function pin(u: number, v: number, label: string, id: string, color: string) {
    const left = ((u - x) * 100) / (16 * map.width),
      top = ((v - z) * 100) / (16 * map.height)
    return `<button class="pin abs" style="left:${left}%;top:${top}%;color:${color}" data-do="${id}">${label}</button>`
  }
  const pins =
    places
      .map((s, i) => {
        const c = list.find((q) => q.site === s.id)
        return pin(
          s.x,
          s.z,
          String(i + 1),
          morning ? (D.camps[s.id] ? 'park:' + s.id : 'inspect:' + s.id) : 'to:' + s.id,
          c ? tone(c) : C.paper,
        )
      })
      .join('') + (morning ? '' : pin(r.f.x, r.f.z, icon('heli'), 'play', C.mustard))
  const info = places
    .map((s, i) => {
      const c = D.camps[s.id]
      if (morning && !c) return ''
      const p = D.posts.find((p) => p.id === s.id)
      const desc = p
        ? p.lost
          ? 'Left'
          : p.teams.length + ' teams · ' + Math.ceil(p.hold) + '%'
        : Math.floor(D.fuel[s.id]) +
          ' L' +
          (c ? ' · ' + c.ready + ' ready' : '') +
          (s.id === 'base' && D.queue.trucks.length
            ? ' · Truck ' + clock({ ...D, t: D.queue.trucks[0].t })
            : '')
      return btn(
        i + 1 + ' ' + s.en + ' · ' + desc,
        (morning ? 'park:' : 'to:') + s.id,
        morning && s.id === D.heli.at ? 'mustard' : 'ink',
      )
    })
    .join('')
  const weather = D.plan.twists.map((k) => TWISTS[k].en).join(' · ') || 'Clear'
  return (
    `<div class="mapbox p-ink"><div class="mapface"><img class="px" src="${map.toDataURL()}" alt="Flight map">${pins}</div></div>` +
    panel(
      heading(morning ? 'Day ' + t.day + ' · Morning board' : 'Flight map') +
        name(f) +
        (morning
          ? `<p>${weather}</p><p>Trucks · ${D.plan.trucks.map((k) => clock({ ...D, t: k.t })).join(' · ')}</p><p>Posts · ${places
              .filter((s) => s.kind === 'post')
              .map((s) => s.en)
              .join(', ')}</p><p>Dry · ${
              places
                .filter((s) => D.fuel[s.id] === 0)
                .map((s) => s.en)
                .join(', ') || 'None'
            }</p>`
          : '') +
        '<div id="inspect" class="must">' +
        (morning ? 'Choose where to start' : 'Choose where to fly') +
        '</div>' +
        info +
        btn(morning ? 'Save and quit' : 'Close', morning ? 'quit' : 'play', morning ? 'ink' : 'mustard'),
    )
  )
}
