import { row, btn, sheet, screen, esc } from './screens'
import { el, hud } from './hud'
import { bar, C, icon, bangla, pixelLine } from './pixel'
import { Job, Run } from '../jobs/run'
import { Site, Atlas } from '../jobs/world'
import { beat } from '../sim/race'
import { raft } from '../sim/sea'
import { Combat } from '../sim/combat'
import { jobTitle, jobLine, stageText, MODS } from './text.en'
import { timeText, hour } from '../sim/needs'
import { reach, stage, duration } from '../jobs/stages'
import { Boat } from '../sim/boat'
import { distance, clamp, Point } from '../world/world'
import { Guide, pathTo } from '../world/guide'
import { LIFE, BOATS, SEASONS, LIMITS } from '../tuning'

hud.insertAdjacentHTML(
  'beforeend',
  '<button class="abs btn p-mustard" id="bail" hidden></button><div id="crew" class="abs p-ink row g4" hidden></div><button id="fire" class="abs btn p-red" hidden>Fire</button><div id="danger" class="abs center p-red" hidden></div><div id="job" class="abs center col p-paper" hidden></div><div id="bearing" class="abs p-ink t-title" hidden></div>',
)
el('mini').dataset.act = 'chart'
el('keys').innerHTML =
  '<span class="cap">W S</span> Throttle <span class="cap">A D</span> Steer <span class="cap">Shift</span> Cruise <span class="cap">M</span> Chart'
export function navigation(r: Run, b: Boat, d: Site, g: Guide, fouled: number, fight: Combat) {
  el('bail').hidden = r.waterAboard <= 0
  el('bail').textContent = 'B · Bail ' + Math.ceil(r.waterAboard * 100) + '%'
  const crew = el('crew'),
    fire = el('fire'),
    danger = el('danger')
  const count = r.aboard.soldiers
  crew.hidden = !count && !r.aboard.people
  fire.hidden = !count
  crew.innerHTML =
    Array.from(
      { length: Math.min(count + r.aboard.people, 5) },
      (_, i) => '<img class="px" src="./img/face_c_' + (i < count ? 'soldier' : 'fisherman') + '.png">',
    ).join('') +
    (count ? icon('bullet') + r.aboard.rounds : '') +
    ' · ' +
    (count + r.aboard.people + 1) +
    '/' +
    BOATS[b.key].seats
  danger.hidden = !fight.notice
  danger.textContent = fight.notice
  const s = stage(r),
    here = distance(b, d) < LIFE.moorM,
    near = s && distance(b, s) <= reach(s)
  const tag = el('job'),
    go = el('action'),
    dir = el('bearing')
  el('sign').querySelector('.mut')!.textContent =
    (here ? d.en : r.season.replace('_', ' ')) + ' · ' + timeText(hour(r) * 60)
  document.body.classList.toggle('thirsty', r.needs.water <= 0)
  tag.hidden = !s
  hud.classList.toggle('on-job', !!s)
  if (s && r.job) {
    const t = r.job.timeLimitS
    tag.innerHTML = `<span class="t-title">${stageText(s)}</span>${s.kind === 'transfer' ? '<img class="px" src="./img/boat_c_k_type_ferry.png">' : ''}<span class="mutp">${r.stage + 1}/${r.job.stages.length} · ${(distance(b, s) / 100).toFixed(1)} km ${t ? (r.jobClockS > t ? '· Late' : '· ' + timeText(t - r.jobClockS)) : ''}</span>${r.stageProgress ? bar(clamp(r.stageProgress / duration(s)), C.teal, 15, 8, 6) : ''}`
  }
  let to: Point | undefined =
    s?.kind === 'gates' || s?.kind === 'hold'
      ? s
      : s?.kind === 'escape'
        ? r.job?.stages[r.stage + 1]
        : g.next(b) || s
  if (s?.kind === 'search' && distance(b, s) < s.radiusM) {
    to = r.jobClockS % Number(s.p.flareEveryS) < 5 ? raft(r) : undefined
    if (to) dir.classList.add('blink')
  } else dir.classList.remove('blink')
  if (to && distance(b, to) < (s?.kind === 'hold' ? reach(s) : 14)) to = undefined
  dir.hidden = !to
  if (to) {
    const dx = to.x - b.x,
      dz = to.z - b.z
    const a = Math.atan2(0.408 * (dx + dz), 0.707 * (dx - dz))
    dir.style.left = 'calc(50% + ' + Math.cos(a) * Math.min(188, innerHeight * 0.27) + 'px)'
    dir.style.top = 'calc(50% + ' + Math.sin(a) * Math.min(150, innerHeight * 0.24) + 'px)'
    dir.innerHTML =
      '<span style="display:flex;transform:rotate(' + a + 'rad)">' + icon('right', 24, C.mustard) + '</span>'
  }
  if (fouled) return
  if (s?.kind === 'gates') {
    go.hidden = false
    go.textContent = beat(r) > 0.55 ? 'Tap E · Row!' : 'Ready · ' + r.stageProgress + '/' + s.p.n
    return
  }
  if (s?.kind === 'transfer' || s?.kind === 'escape' || s?.kind === 'search') {
    go.hidden = true
    return
  }
  if (s?.kind === 'hold' && !near) {
    go.hidden = true
    return
  }
  go.hidden = !(here || near || r.needs.fuel === 0)
  const verb =
    s?.kind === 'hold'
      ? 'Rescue'
      : s?.kind === 'deliver'
        ? 'Moor'
        : s?.kind === 'alongside'
          ? 'Throw line'
          : s?.kind === 'board'
            ? 'Board'
            : s?.kind === 'attach'
              ? 'Attach'
              : 'Load'
  go.textContent = near ? 'Hold E · ' + verb : here ? 'E · Moor' : r.cans ? 'E · Use can' : 'E · Hail tow'
}
export function port(r: Run, d: Site) {
  sheet(
    d.en,
    `<div class="row g12">${bangla(d.bn, 14)}${icon('coins')}<span class="t-title">Tk ${Math.floor(r.money)}</span></div>` +
      row(
        (r.job ? '' : btn('jobs', 'Jobs', 'mustard', 'anchor')) +
          btn('shop', 'Supplies') +
          (r.aboard.soldiers && d.id % 2 === 0 && r.ammoDock !== d.id ? btn('ammo', 'Supply crate') : '') +
          btn('chart', 'Chart'),
      ) +
      (r.job ? '' : row(btn('yard', 'Boatyard') + btn('ferries', 'Ferry') + btn('ashore', 'Step ashore'))) +
      row((d.kind === 'market' ? btn('market', 'Tea boat') : '') + btn('play', 'Cast off')),
  )
}
export function board(list: Job[], r: Run) {
  screen(
    'offers',
    `<div class="sheet p-ink col g12"><span class="t-big">Jobs</span><span class="mut">Job ${r.jobIndex + 1} · Select an offer to set out</span>${list.map((j, i) => `<button class="offer p-${i === 0 ? 'pick' : 'line'} row g12" data-act="take-${i}"><img class="px" src="./img/boat_c_${j.boat.loan || r.boat}.png"><span class="col g4"><span class="t-title">${esc(jobTitle(j))}</span><span class="mutp">${esc(jobLine(j))}</span><span>${j.mods.map((m) => MODS[m]).join(' · ')}</span><span class="teal">${['Calm', 'Fair', 'Bold'][i]} · Tk ${j.pay} ${j.boat.loan ? '· Loan ' + j.boat.loan.replaceAll('_', ' ') : ''}</span></span></button>`).join('')}${row(btn('reroll', 'Other offers', 'teal') + btn('dock', 'Back'))}</div>`,
  )
}
export type Need = keyof Run['needs']
const colors = { fuel: C.mustard, water: C.sky, food: '#EA8552', hull: C.mint }
export function shop(r: Run, d: Site) {
  const keys = (Object.keys(colors) as Need[]).filter((k) =>
    k === 'hull'
      ? d.repair
      : k === 'fuel'
        ? d.fuel && Number.isFinite(BOATS[r.boat].rangeM) && !r.job?.mods.includes('short_fuel')
        : d[k],
  )
  sheet(
    d.fuel === true ? 'Fuel barge' : 'Supplies',
    '<span id="balance"></span>' +
      keys
        .map(
          (k) =>
            `<button data-fill="${k}" class="p-line row g12 refill"><img class="px" src="./img/item_c_pickup_${k === 'hull' ? 'repair' : k}.png"><span class="col g4"><span class="t-title">${{ fuel: 'Diesel', water: 'Tube well', food: 'Rice and fish', hull: 'Patch the hull' }[k]}</span><span id="bar-${k}"></span></span><span>Tk ${LIFE.pricesTk[k]}</span></button>`,
        )
        .join('') +
      row((keys.includes('fuel') ? btn('can', 'Spare can · ' + LIFE.canTk) : '') + btn('dock', 'Back')),
  )
  updateShop(r)
}
export function updateShop(r: Run) {
  if (!el('balance')) return
  el('balance').textContent =
    'Hold to fill · Tk ' + Math.floor(r.money) + ' · Cans ' + r.cans + '/' + LIMITS.maxCans
  for (const k of Object.keys(colors) as Need[])
    if (el('bar-' + k))
      el('bar-' + k).innerHTML = bar(r.needs[k], colors[k], 12, 8, 10).replaceAll(
        'rgba(163,189,181,.22)',
        'rgba(14,42,46,.14)',
      )
}
let borders = false,
  zoom = 1
export function chart(a: Atlas, b: Boat, r: Run, to: Site) {
  const scale = 32 / zoom,
    w = 59392 / scale,
    h = 77824 / scale
  const points = pathTo(b, to, BOATS[b.key].draughtM - SEASONS[r.season].level + 0.1).map((p) => [
    p.x / scale,
    p.z / scale,
  ])
  const length = points.reduce(
    (n, [x, z], i) => n + (i ? Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) * scale : 0),
    0,
  )
  const marks = a.sites
    .filter(a.isDock)
    .map(
      (d) =>
        `<button class="abs pin" style="left:${d.x / scale}px;top:${d.z / scale}px" data-act="pin-${d.id}" aria-label="${esc(d.en)}"></button>`,
    )
    .join('')
  screen(
    'chart',
    `<div id="atlas" class="abs"><div style="width:${w}px;height:${h}px;position:relative;background:var(--teal)"><img class="px abs" width="${w}" height="${h}" src="./img/chart_1x.png">${borders ? `<img class="px abs" width="${w}" height="${h}" src="./img/border_2x.png">` : ''}${pixelLine(points, 3, C.mustard, w, h)}${marks}<span class="abs p-ink" style="left:${to.x / scale}px;top:${to.z / scale - 42}px">${to.en}</span><span class="abs p-mustard" style="left:${b.x / scale - 10}px;top:${b.z / scale - 10}px">${icon('ship')}</span></div></div>
 <div id="route" class="abs sheet p-paper col g8">${to.bn ? bangla(to.bn, 14) : ''}
 <select aria-label="Destination" id="destination">${a.sites
   .filter((s) => a.isDock(s) || s === to)
   .map((s) => `<option value="${s.id}" ${s === to ? 'selected' : ''}>${s.en}</option>`)
   .join('')}</select>
 <span>${Math.round(length / 100)} km · ~${Math.ceil(length / BOATS[b.key].cruise / 60)} min · ${(length / BOATS[b.key].rangeM).toFixed(1)} tanks</span>
 ${row(btn('follow', 'Follow route', 'mustard') + btn('play', 'Close'))}
 ${row(btn('borders', borders ? 'Hide borders' : 'Borders') + btn('zoom', 'Zoom'))}
 ${!r.job && r.visited.includes(to.id) && to.id !== r.siteId && distance(a.sites[r.siteId], b) < LIFE.moorM ? btn('night', 'Night launch · Tk ' + LIFE.nightLaunchTk) : ''}
 </div>`,
  )
  const map = el('atlas')
  map.scrollLeft = (b.x + to.x) / scale / 2 - innerWidth * 0.6
  map.scrollTop = (b.z + to.z) / scale / 2 - innerHeight / 2
  el('destination').onchange = (e) => chart(a, b, r, a.sites[Number((e.target as HTMLSelectElement).value)])
  let x = 0,
    y = 0
  map.onpointerdown = (e) => {
    if ((e.target as Element).closest('button')) return
    map.setPointerCapture(e.pointerId)
    x = e.clientX
    y = e.clientY
  }
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) {
      map.scrollBy(x - e.clientX, y - e.clientY)
      x = e.clientX
      y = e.clientY
    }
  }
}
export function toggleMap(a: string) {
  if (a === 'borders') borders = !borders
  else zoom = zoom === 1 ? 2 : zoom === 2 ? 0.5 : 1
}
