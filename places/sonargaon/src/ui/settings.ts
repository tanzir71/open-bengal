import { button, card, escapeText } from './screens'
import { setMillions } from '../jobs/money'
const defaults = {
  sound: true,
  menders: true,
  clear: false,
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
  millions: false,
  keys: {} as Record<string, string>,
}
export type Settings = typeof defaults
export const prefs: Settings = { ...defaults }
const options = {
  sound: 'Sound',
  menders: 'Menders',
  clear: 'Clear type',
  still: 'Reduced motion',
  millions: 'Millions',
}
const keys = {
  w: 'Up',
  s: 'Down',
  a: 'Left',
  d: 'Right',
  shift: 'Run',
  e: 'Use',
  ' ': 'Cart',
  q: 'Wind',
  f: 'Swear',
  j: 'Work',
  m: 'Chart',
  b: 'Book',
  tab: 'Compare',
}
export function applySettings(data: Partial<Settings>) {
  Object.assign(prefs, data)
  document.documentElement.classList.toggle('clear', prefs.clear)
  document.documentElement.classList.toggle('still', prefs.still)
  setMillions(prefs.millions)
}
export function settings() {
  return card(
    'Settings',
    `${Object.entries(options)
      .map(
        ([k, v]) =>
          `<div class="row sp">${v}${button('toggle:' + k, prefs[k as keyof typeof options] ? 'On' : 'Off')}</div>`,
      )
      .join('')}<p>With menders off, the thread is safe and the streak stops at ×1.5.</p>
 <div class="row g8">${button('remap', 'Change keys')}${button('back', 'Done', 'mustard')}</div>`,
  )
}
export function remap(which: string) {
  return card(
    'Change keys',
    `<p>${which ? 'Press a key for ' + keys[which as keyof typeof keys] : 'Select an action, then press a key.'}</p>
 <div class="row g8">${Object.entries(keys)
   .map(([k, v]) =>
     button(
       'map:' + k,
       v + ' · ' + escapeText((prefs.keys[k] || k).replace(' ', 'Space')),
       which === k ? 'mustard' : 'ink',
     ),
   )
   .join('')}</div>
 ${button('reset', 'Restore defaults')}${button('settings', 'Back')}`,
  )
}
export function translate(key: string) {
  return (
    Object.keys(keys).find((k) => (prefs.keys[k] || k) === key) ?? (Object.hasOwn(keys, key) ? 'unused' : key)
  )
}
export function mapKey(which: string, key: string) {
  if (!key || ['escape', 'enter', 'control', 'alt', 'meta'].includes(key) || /^[0-9]$/.test(key)) return
  const old = translate(key)
  if (Object.hasOwn(keys, old)) prefs.keys[old] = prefs.keys[which] || which
  prefs.keys[which] = key
}
export function credits() {
  return card(
    'Tana Poren',
    `<p>A time travel game set in Sonargaon, Bangladesh.</p>
 <p>I’m <a href="https://tanziro.com/" target="_blank" rel="noopener">Tanzir Rahman</a>. I design software and make browser games about everyday life in Bangladesh. In Tana Poren, a weaver’s thread marks the path back to the same house across six centuries.</p>
 <p>This is a game map based on modern geography. Plots, prices and earlier streets are imagined. Panam is a protected site. Look and do not touch.</p>
 <p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">Map data from OpenStreetMap contributors</a>. The town, sites and lots data are available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database Licence 1.0</a>.</p>
 <p>Jamdani is still woven in Sonargaon. These new drawings use traditional motif names.</p>
 <p>Jersey 10 and 15 by Sarah Cadigan-Fried and Anek Bangla by Ek Type · SIL Open Font License. Pixelarticons by Gerrit Halfmann and Three.js · MIT.</p>
 <p>Original Web Audio score. Effects from Kenney’s Impact Sounds and RPG Audio · CC0.</p>
 <a href="https://github.com/tanzir71/sonargaon/blob/main/handover/credits.md" target="_blank" rel="noopener">Source and licences</a>${button('title', 'Back', 'mustard')}`,
  )
}
