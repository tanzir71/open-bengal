import type { Game } from '../game'
import { button } from './hud'
export const defaults: Record<string, string> = {
  w: 'Ahead',
  s: 'Reverse',
  a: 'Left',
  d: 'Right',
  ' ': 'Brake',
  shift: 'Cruise',
  e: 'Stop',
  m: 'Chart',
  o: 'Engine',
  l: 'Lamp',
  c: 'Picture',
  f: 'Fish',
  z: 'Sleep',
  t: 'Camp',
  q: 'Pole',
  h: 'Help',
  g: 'Horn',
}
export const toggles: Record<string, string> = {
  mute: 'Sound off',
  musicOff: 'Music off',
  forest: 'Heard, not met',
  clear: 'Clear type',
  reduce: 'Reduced motion',
  safe: 'Colour-safe warnings',
}
const label = (k: string) => (k === ' ' ? 'Space' : k.toUpperCase().replace(/[<>&]/g, ''))
export function settingsMenu(g: Game) {
  const pref = g.settings
  return (
    '<div class="row wrap g8">' +
    Object.keys(toggles)
      .map((k) =>
        button('set-' + k, toggles[k] + ' · ' + (pref[k] ? 'On' : 'Off'), pref[k] ? 'lake' : 'line'),
      )
      .join('') +
    '</div><div class="t-title">Keyboard</div><div class="keylist">' +
    Object.entries(defaults)
      .map(([key, name]) => {
        const value = Object.keys(pref.keys ?? {}).find((k) => pref.keys[k] === key) ?? key
        return button('key-' + key, name + ' · ' + (g.remap === key ? 'Press key' : label(value)), 'line')
      })
      .join('') +
    '</div>' +
    button('reset-keys', 'Restore keys')
  )
}
export function apply(g: Game) {
  document.body.classList.toggle('clear', !!g.settings.clear)
  document.body.classList.toggle('reduce', !!g.settings.reduce)
  document.body.classList.toggle('safe', !!g.settings.safe)
}
export function change(g: Game, k: string) {
  if (k.startsWith('key-')) {
    g.remap = k.slice(4)
    g.show('settings')
    return true
  }
  if (k.startsWith('set-')) {
    const key = k.slice(4)
    g.settings[key] = !g.settings[key]
    if (key === 'forest' && g.conditions.hazard?.kind === 'elephants') g.conditions.hazard = undefined
  } else if (k === 'reset-keys') g.settings.keys = {}
  else return false
  apply(g)
  g.saves.saveSettings({ ...g.saves.settings(), ...g.settings })
  g.show('settings')
  return true
}
export function remap(g: Game, k: string) {
  if (!g.remap) return g.settings.keys?.[k] ?? k
  if (k !== 'escape' && !['1', '2', '3', 'r', 'enter', 'tab'].includes(k)) {
    const map = (g.settings.keys ??= {})
    const old = Object.keys(map).find((x) => map[x] === g.remap) ?? g.remap
    map[old] = map[k] ?? k
    map[k] = g.remap
    g.saves.saveSettings({ ...g.saves.settings(), ...g.settings })
  }
  g.remap = ''
  g.show('settings')
  return ''
}
