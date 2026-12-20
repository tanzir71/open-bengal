import { logo, band } from './parts.js'
import { icon, bangla } from './pixel.js'
import { GAME } from './game.js'
import type { Run } from '../jobs/run'
import { ERAS } from '../tuning'
export const button = (a: string, label: string, k = 'ink', disabled = false) =>
  `<button class="btn p-${k}" data-act="${a}" ${disabled ? 'disabled' : ''}>${label}</button>`
export const escapeText = (s: string) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const card = (heading: string, html: string) =>
  `<article class="col g12 p-paper"><h2 class="t-head">${heading}</h2>${html}</article>`
export function titleScreen(last: Run | null, safe: boolean) {
  return `<div class="cover"><section class="titleSide col g16">
 <div class="must" lang="bn">${bangla(GAME.native, 20, 2)}</div>
 <h1 aria-label="Tana Poren"><span class="sr">Tana Poren · A time travel game set in Sonargaon, Bangladesh</span>${logo(innerHeight < 560 ? 4 : 7)}</h1>
 <p class="mut">Warp and weft. Also, coming and going.</p>
 <div class="col g8 menuList">
 ${last ? button('resume', icon('play') + ' Resume · ' + ERAS[last.era].year, 'mustard') : ''}
 ${button('new', (!last ? icon('play') : '') + ' New run', last ? 'ink' : 'mustard')}
 ${button('past', 'Past runs & saves')}${button('settings', 'Settings')}${button('credits', 'About & credits')}
 </div>
 ${safe ? '' : '<p class="must">Storage unavailable. This run cannot be saved.</p>'}
 <p class="mut">Sonargaon, Bangladesh<br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Map data from OpenStreetMap contributors</a></p>
 <div class="yearsSide">${band(innerHeight, { tall: true, open: last?.open || [2, 4, 5], at: last?.era ?? 2 })}</div>
 </section></div>`
}
export function newScreen(seed: string, who: string, replacing = false) {
  return card(
    'New run',
    `<p>Nani left you a loom, a house on Panam Lane and a ledger. It says the family once held half of Sonargaon. It does not say how it was lost.</p>
 <div class="row g12">${['f', 'm'].map((k, i) => `<button data-act="who${k}" class="row g8 p-${who === k ? 'pick' : 'line'} t-title"><img class="px" src="img/p_hero_${k}.png" alt="">${i ? 'Ratan' : 'Jui'}</button>`).join('')}</div>
 <label class="row g12">Town seed <input class="t-body" id="seed" maxlength="32" value="${escapeText(seed)}"></label>
 <p>Each year has its own coins. The gold thread shows you the way back to the loom.</p>
 ${replacing ? '<p class="red">Starting a new run replaces your current save. Export it first to keep a copy.</p>' : ''}
 <div class="row g8">${button('start', 'To the loom', 'mustard')}${button('title', 'Back')}</div>`,
  )
}
