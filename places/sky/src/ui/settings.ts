import { prefs, keyLabels, keyName } from './preferences'
import { btn, panel } from './parts'
import { heading } from './screens'
export const labels = {
  light: 'Light detail',
  music: 'Music',
  effects: 'Sound effects',
  safe: 'Colour-safe calls',
  smoke: 'Smoke only',
  reduced: 'Reduced motion',
  clear: 'Clear type',
}
export function settings(ready: boolean) {
  return panel(
    heading('Settings') +
      `<div class="settingsGrid">${Object.entries(labels)
        .map(([k, v]) =>
          btn(v + ' · ' + (prefs[k as keyof typeof labels] ? 'On' : 'Off'), 'toggle:' + k, 'teal'),
        )
        .join('')}</div>` +
      btn('Remap controls', 'keys') +
      `<p>${ready ? 'Offline copy ready' : 'Offline copy needs a connection to finish'}</p>` +
      btn('Done', 'done', 'mustard'),
  )
}
export function bindings() {
  return panel(
    heading('Controls') +
      '<div class="settingsGrid">' +
      Object.entries(keyLabels)
        .map(([k, v]) => btn(v + ' · ' + keyName(k), 'bind:' + k, 'teal'))
        .join('') +
      '</div>' +
      btn('Restore defaults', 'defaults') +
      btn('Done', 'settings', 'mustard'),
  )
}
