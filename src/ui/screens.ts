// From reference/ui/screens.js 01–04 and 16–18, with setup from places/dhaka/src/ui/setup.ts and live save data.
import { ROLES, country, dayAndTime, type Role } from '../life/roles'
import type { Life } from '../life/life'
import type { Run } from '../life/seam'
import { bangla, C, pixelLine } from './pixel'
import { GAME } from './game'
import { title, body, btn, glyph, spr, wrap, panel, logo, escape } from './parts'
import './screens.css'

const person = (who: string, id = 'road') => spr('person_' + id + '_' + who)
const names = { m: 'Rahim', f: 'Rima' }
const headline = (t: string) => `<h2 class="t-big">${t}</h2>`
const back = btn('back', 'Back')
export function home(resume: string, storage: boolean, extra = '') {
  return `<div class="home col g16"><h1 class="col g16 must" aria-label="Open Bengal · মুক্ত বাংলা">${bangla(GAME.native, 20, 3)}${logo()}</h1>
    <div class="col g4 menu">${resume ? btn('resume', 'Continue', 'mustard', 'play') + body(resume) : ''}
    ${btn('new', 'New life', resume ? 'ink' : 'mustard', 'human')}
    ${btn('map', 'Map and trades', 'ink', 'map')}${extra}${btn('about', 'About Open Bengal')}
    ${storage ? '' : body('Storage is blocked. This game cannot save here.', 'must')}</div>
    <div class="credit t-body">${GAME.credit}</div></div>`
}
export const about = panel(
  'ink',
  headline('Open Bengal') +
    title('About me', 'must') +
    body(
      'I’m Tanzir Rahman. I make browser games about places and the work people do there. I wanted to finish an ambulance shift in Dhaka, catch a bus to the coast and go fishing as the same person. That idea became Open Bengal.',
      'pap',
    ) +
    body(
      'Start in Dhaka, catch a bus to the coast or use the map to change trades. Each trade waits where you left it. Your earnings go with you.',
      'pap',
    ) +
    body(
      'The roads follow real ones. Fares, drivers and timetables are fictional. Please use a travel guide to plan a real trip.',
    ) +
    wrap(
      back +
        '<a class="t-title must" href="https://github.com/tanzir71/open-bengal" target="_blank" rel="noopener">Source on GitHub</a>',
    ),
  'col g16 textcard',
)
export function setup(who: Life['who'], old: boolean) {
  const cards = (['m', 'f'] as const)
    .map(
      (k) =>
        `<button class="portrait col g8 p-${who === k ? 'pick' : 'ink'}" data-act="who:${k}">${person(k)}${title(names[k])}</button>`,
    )
    .join('')
  return `<div class="wide col g16">${headline('New life')}${body('Choose one person for the whole journey. Only your clothes change.')}
    <div class="row g8">${cards}<div class="p-ink preview col g12">${title(names[who] + ' at work · ' + ROLES.length + ' trades', 'must')}<div class="row sp g4 lineup">${ROLES.map((r) => person(who, r.id)).join('')}</div></div></div>
    ${title('Mohakhali, Dhaka · 06:40 · Tk 1,500')}
    ${old ? body('Starting replaces your previous life. You can still go back.', 'must') : ''}
    ${wrap(btn('start', 'Start as ' + names[who], 'mustard', 'play') + back)}</div>`
}
export function pause(l: Life, where: string, extra = '') {
  return panel(
    'paper',
    headline('Paused') +
      title(names[l.who] + ' · ' + where) +
      body(dayAndTime(l.road.t) + ' · Tk ' + l.purse.Tk + ' · ₹' + l.purse['₹'], 'mutp') +
      wrap(
        btn('back', 'Continue', 'mustard', 'play') +
          btn('map', 'Map and trades', 'ink', 'map') +
          extra +
          btn('title', 'Quit to title'),
      ),
    'col g12 textcard',
  )
}
const mapPoint = (p: number[]) => p.map((n) => n / 104)
const pin = (r: Role) => mapPoint(country(r.pin[0], r.pin[1]))
const pos = ([x, y]: number[]) => `left:${(100 * x) / 570}%;top:${(100 * y) / 748}%`
function region(you: number[], selected: Role, lifting = false) {
  const taken: number[][] = []
  const size = Math.min(innerWidth * (innerWidth < 660 ? 0.86 : 0.46), innerHeight * 0.6, 570)
  const sep = (38 * 570) / size
  const pins = [selected, ...(lifting ? [] : ROLES.filter((r) => r !== selected))]
    .map((r) => {
      const [x, y] = pin(r)
      let p = [x, y]
      for (let i = 1; i < 140 && taken.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < sep); i++) {
        const d = sep * Math.sqrt(i / 3)
        p = [
          Math.max(20, Math.min(550, x + Math.cos(i * 2.4) * d)),
          Math.max(20, Math.min(724, y + Math.sin(i * 2.4) * d)),
        ]
      }
      taken.push(p)
      return `<button data-act="pick:${r.id}" class="pin p-${r === selected ? 'mustard' : 'ink'}" aria-label="${r.place}" title="${r.place}" style="${pos(p)}">${glyph(r.icon)}</button>`
    })
    .join('')
  return `<div class="region">${lifting ? pixelLine([mapPoint(you), pin(selected)], 6, C.red, 570, 748, 2) : ''}<i class="you" style="${pos(mapPoint(you))}"></i>${pins}</div>`
}
export function lift(r: Role, you: number[]) {
  return `<div class="atlas">${region(you, r, true)}<div class="col g12">${bangla(r.bn, 18)}${headline(r.place)}${title(r.job, 'must')}${body('On the way…')}${btn('cancel', 'Return')}</div></div>`
}
export function atlas(
  mode: string,
  index: number,
  l: Life,
  you: number[],
  where: string,
  peek: (id: string) => Run,
  extra = '',
) {
  const r = ROLES[index - 1],
    run = r && peek(r.id)
  const when = (c: Role, s: Run) => (s ? escape(c.when(s)) : 'Not started')
  const tabs = wrap(
    btn('map', 'Map', mode === 'map' ? 'teal' : 'ink', 'map') +
      btn('trades', 'Your trades', mode === 'trades' ? 'teal' : 'ink', 'human') +
      back,
  )
  const go = btn('go', r ? 'Be the ' + r.job.toLowerCase() : 'Back to the road', 'mustard', r?.icon || 'bus')
  const goal = r ? escape(run ? r.now(run).text : r.goal) : where
  if (mode === 'map' && r)
    return `<div class="atlas">${region(you, r)}<section class="col g16">${tabs}
    ${wrap(headline(r.place) + bangla(r.bn, 18))}${title(r.job, 'must')}${body(goal, 'pap')}${body(when(r, run))}
    ${wrap(go + btn('road', 'Return to road'))}${extra}
    ${wrap(btn('prev', 'Previous', 'ink', 'left') + btn('next', 'Next', 'ink', 'right'))}
    ${body('Arrows to choose · Enter to switch · Tab for trades', 'mut desktop')}</section></div>`
  const cards = [null, ...ROLES]
    .map((c, i) => {
      const on = i === index
      return `<button data-act="pick:${c?.id || 'road'}" class="portrait col g6 p-${on ? 'pick' : 'ink'}" aria-pressed="${on}">
      <span class="figure">${person(l.who, c?.id)}</span>${title(c?.place || 'On the road')}
      ${body(c?.job || names[l.who], on ? 'mutp' : 'mut')}${body(c ? when(c, peek(c.id)) : where, on ? 'teal' : 'must')}</button>`
    })
    .join('')
  return `<div class="wide col g12">${wrap(headline('Your trades') + tabs, 'sp')}<div class="deck row g8">${cards}</div>
    ${panel('paper', title((r?.job || names[l.who]) + ' · Tk ' + l.purse.Tk + ' · ₹' + l.purse['₹']) + body(goal, 'mutp'))}
    ${wrap(go + body('Arrows to choose · 1–9 straight there · Tab for map', 'mut desktop') + body(goal, 'touch-goal'))}</div>`
}
