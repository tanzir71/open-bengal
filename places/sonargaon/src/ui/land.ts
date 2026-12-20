import { chest } from './trade'
import { places } from '../world/map'
import { act, type Run } from '../jobs/run'
import { townAt, rentOf, papersMissing, breaksAt, ripple, untouched, askFor } from '../jobs/timeline'
import { short } from '../jobs/money'
import { ERAS, MOTIFS, CAUSES, HOME } from '../tuning'
import { band, weave } from './parts.js'
import { button, card } from './screens'
export const town = (r: Run, i = r.era) => townAt(places(), r, i)
export const causes: Record<string, string> = {
  ghat: 'ghat_steps',
  dighi: 'grove',
  banyan: 'banyan',
  looms: 'weaver_shed',
  haat: 'haat_old',
  school: 'school_brick',
  road: 'brick_road',
  cotton: 'cotton_field',
  bandh: 'embankment',
}
export function plotCard(r: Run, id: number) {
  const p = town(r)[id],
    s = places()[id],
    e = ERAS[r.era],
    ask = askFor(r, r.era, p),
    balance = r.purse[r.era]
  const rights = p.deed && p.state === 'mine' ? papersMissing(p.deed) : 0
  return card(
    s.name + ' · ' + e.year,
    `<div class="row sp"><span class="t-title">${p.use} · ${p.state}</span>Value ${short(p.price)} ${e.coin}</div>
 ${ERAS.map((e, i) => {
   const q = town(r, i)[id]
   return `<div class="row sp ${i === r.era ? 'teal' : ''}"><span>${e.year} · ${q.state} · ${q.use}</span> ${short(q.price)} ${e.coin}</div>`
 }).join('')}
 <p>${p.causes.map((c) => CAUSES[c.kind].name).join(' · ')} ${s.bank ? 'River bank · Build an embankment before 1988.' : ''}</p>
 <p>${rights ? 'Get ' + rights + ' papers at Krishnapura. First book · ' + breaksAt(p.deed!) : p.state === 'disputed' ? 'Return to a year before ' + breaksAt(p.deed!) + ' for papers.' : 'Purse · ' + short(balance) + ' ' + e.coin}</p>
 <div class="row g8">${ask ? button('buy', 'Buy · ' + short(ask), 'mustard', ask > balance) : p.state === 'mine' ? button('build', 'Plant or build', 'mustard') + button('sell', 'Sell plot') + chest(r, id) : p.state === 'wild' ? 'No seller this season' : ''}
 ${button('j', 'Work')}${p.use === 'trade' ? button('market', 'Market') : ''}${button('play', 'Back')}</div>`,
  )
}
export function buildCard(r: Run, id: number) {
  return card(
    'Leave something in ' + ERAS[r.era].year,
    `<p>${places()[id].name} · ${short(r.purse[r.era])} ${ERAS[r.era].coin} · Choose to preview</p><div class="buildgrid">${Object.entries(
      causes,
    )
      .map(
        ([k, f]) =>
          `<button data-act="see${k}" class="row p-line" ${act.canBuild(places(), r, id, k) ? '' : 'disabled'}><img src="img/s_${f}.png" class="px" alt=""><span>${CAUSES[k].name}<br>${short(act.buildCost(r, k))}</span></button>`,
      )
      .join('')}</div>${button('e', 'Back')}`,
  )
}
export function office(r: Run) {
  return card(
    'Krishnapura · Land office',
    `<p>Each paper protects a deed through one more survey.</p>
 ${
   r.deeds
     .map((d, i) => {
       const missing = papersMissing(d),
         cost = act.paperCost(r, d)
       return `<div class="row sp"><span>${places()[d.plot].name} · ${missing} missing</span>${missing ? button('paper' + i, 'File · ' + short(cost), 'mustard', town(r)[d.plot].state !== 'mine' || r.era < d.era || r.era >= HOME || cost > r.purse[r.era]) : 'In order'}</div>`
     })
     .join('') || 'No deeds yet.'
 }
 <div class="row g8">${button('j', 'Work')}${button('tea', 'Tea')}${button('play', 'Back')}</div>`,
  )
}
export function book(r: Run) {
  return card(
    'Land book · ' + ERAS[r.era].year,
    `${band(440, { at: r.era, open: r.open })}
 <div class="row g8">${button('account', 'Purses')}${button('cloth', 'The cloth')}${button('play', 'Back', 'mustard')}</div>
 ${town(r)
   .filter((p) => p.deed || askFor(r, r.era, p))
   .map((p) => {
     const ask = askFor(r, r.era, p)
     return `<button data-act="track${p.id}" class="p-line col"><span class="t-title">${places()[p.id].name} · ${p.use}</span><span>${ask ? 'For sale · ' + short(ask) : p.state + ' · ' + short(p.price) + ' · Rent ' + short(rentOf(p))} ${ERAS[r.era].coin}</span></button>`
   })
   .join('')}`,
  )
}
export function cloth(r: Run) {
  return card(
    'The cloth',
    `${Object.entries(MOTIFS)
      .map(([k, m]) => {
        const found = r.motifs.some((a) => a.startsWith(k + ':'))
        return `<div class="row g12">${weave(k, 38, 16, 2, found ? '#2B6E62' : '#CDC3A6')}<span class="col"><span class="t-title">${m.name}</span>${found ? m.line : m.need.map((n) => CAUSES[n].name).join(' + ')}</span></div>`
      })
      .join('')}${button('b', 'Land book')}`,
  )
}
export function changes(r: Run) {
  return ripple(town(untouched(r)), town(r))
    .slice(0, 4)
    .map(
      (q) =>
        `${places()[q.id].name} · ${q.from.use} → ${q.to.use} · ${q.gain > 0 ? '+' : ''}${short(q.gain)} ${ERAS[r.era].coin}`,
    )
}
