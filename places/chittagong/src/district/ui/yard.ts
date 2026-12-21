import type { Shift } from '../jobs/shift'
import { can, dueAmount } from '../jobs/run'
import { YARD, CARE, TICKETS, TOOLS } from '../tuning'
import { button, pane } from './hud'
import * as u from './parts.js'
import { calledNow, tag, where } from '../sim/stack'
import { pixelLine, C } from './pixel.js'
export function yard(g: Shift) {
  const y = g.r.sim,
    b = y.b,
    c = y.crane,
    box = y.boxes[c.carry],
    clerk = can(g.r).hours
  const bays = y.S.map((_: any, i: number) =>
    button('bay' + i, String(i + 1), b === i ? 'teal' : 'paper'),
  ).join('')
  const cols = y.S[b]
    .map((ids: string[], i: number) => {
      const cells = Array.from({ length: y.tiers }, (_, j) => {
        const id = ids[j],
          v = y.boxes[id]
        return v
          ? u.cell(
              v.hold ? 'hold' : calledNow(y, id) ? 'next' : v.reefer ? 'cold' : 'box',
              v.hold
                ? 'Hold'
                : clerk
                  ? String(tag(y, id, true))
                  : String(tag(y, id)).split(' ')[0].slice(0, 3),
              44,
              26,
            )
          : u.cell('', '', 44, 26)
      })
      return `<button data-key="row${i}" class="col g4 cell ${y.row === i ? 'selected' : ''}">${cells.reverse().join('')}${u.body((i < YARD.reeferRows ? '⚡' : '') + (i + 1))}</button>`
    })
    .join('')
  const q = y.lane[0],
    at = q && where(y, q.box)
  const request = q
    ? `${q.kind === 'in' ? 'Arrival' : q.kind === 'wagon' ? 'Wagon' : 'Truck'} · ${q.box} · Bay ${q.bay + 1}${at && at[1] >= 0 ? ', row ' + (at[1] + 1) : ''}`
    : 'Next trailer in ' + Math.ceil((y.events[y.next]?.t ?? y.T) - y.t) + ' s'
  const selected = y.boxes[y.S[b][y.row]?.at(-1)]
  return pane(`<div class="row sp">${u.title('Bay ' + (b + 1))}${u.body(Math.max(0, Math.ceil(y.T - y.t)) + ' s · ' + y.stats.moves + ' moves · ' + y.stats.rehandles + ' digs')}</div>
 <div class="row g4">${bays}</div>
 <div class="row g4">${cols}</div>
 ${u.body(request)}${u.body(`Quay boxes → bay ${y.plan[0] + 1} · Power in rows 1–2`, 'mutp')}
 ${u.body(box ? `Carrying ${box.id} · weight ${box.w} · ${tag(y, box.id, clerk)}` : selected ? `${selected.id} · weight ${selected.w} · ${tag(y, selected.id, clerk)}` : 'Light under heavy causes damage')}
 <div class="row g6">${button('row-1', 'Truck lane', y.row === -1 ? 'teal' : 'paper')}${button('act', y.delay > 0 ? Math.ceil(y.delay) + ' s' : box ? 'Set down' : 'Lift', 'mustard')}</div>`)
}
export function stall(g: Shift) {
  const r = g.r,
    need = r.needs
  const tools = Object.entries(TOOLS)
    .map(([k, v]) => {
      const l = r.tools[k as keyof typeof r.tools]
      return `<div class="row sp g12">${u.body(v.en)}${v.price[l] ? button(k, 'Tk ' + v.price[l]) : u.body('Owned', 'mut')}</div>`
    })
    .join('')
  const tickets = Object.entries(TICKETS)
    .filter(([k]) => k !== 'trailer')
    .map(
      ([k, v]) =>
        `<div class="row sp g12">${u.body(v.en + ' · ' + ('minJobs' in v ? v.minJobs : 0) + ' jobs')}${r.tickets.includes(k) ? u.body('Owned') : button(k, 'Tk ' + v.price)}</div>`,
    )
    .join('')
  return `<div class="board col g8"><div class="row sp">${u.title('Gate 1 · Tea stall')}${u.taka(r.money)}</div>
 ${u.body(`Energy ${Math.round(need.energy * 100)}% · Fuel ${Math.round(need.fuel * 100)}%`)}
 <div class="row g4">${button('tea', 'Tea ' + CARE.tea, 'mustard')}${button('meal', 'Paratha ' + CARE.meal)}${button('diesel', 'Diesel ' + CARE.diesel)}</div>
 ${u.title('Tools and tickets', 'must')}${tools}${tickets}
 ${u.body(`Mess and home · Day ${r.dues.next} at 20:00 · Tk ${dueAmount(r)}`)}${g.till > r.min ? u.body(g.note, 'mint') : ''}
 ${button('sleep', 'Sleep at Maizpara · 6 h')}${button('close', 'Back')}</div>`
}
export function chart(g: Shift) {
  const w = innerWidth,
    h = innerHeight,
    k = Math.min(w / 9216, h / 10240),
    cx = w / 2 - 4608 * k,
    cy = h / 2 - 5120 * k
  const dot = (x: number, z: number, t: string, color: string) =>
    `<span class="abs t-body" style="left:${cx + x * k}px;top:${cy + z * k}px;background:${color};color:var(--ink);padding:0 4px">${t}</span>`
  const path = g.r.sim?.route
  return `<div class="chart"><img alt="Port and river chart" class="abs px" style="left:${cx}px;top:${cy}px;width:${9216 * k}px;height:${10240 * k}px" src="${g.h.assets.url('ctg-port/ui/chart_2x.png')}">
 ${g.w.places.map((p, i) => dot(p.x, p.z, String(i + 1), C.paper)).join('')}
 ${
   path
     ? pixelLine(
         path.map(([x, z]: number[]) => [cx + x * k, cy + z * k]),
         4,
         C.mustard,
         w,
         h,
       )
     : ''
 }
 ${g.aim ? dot(g.aim.x, g.aim.z, 'Goal', C.mint) : ''}${dot(g.p.x, g.p.z, 'You', C.mustard)}
 <div class="legend col g4">${u.title('Karnaphuli')}${button('close', 'Back to port')}${g.w.places.map((p, i) => u.body(`${i + 1}  ${p.en}`)).join('')}</div></div>`
}
