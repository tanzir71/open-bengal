// From places/dhaka/src/ui/settings.ts with road controls and the reserved K key.
import { prefs } from './preferences'
import { body, title, panel, wrap, btn } from './parts'
import type { makeSaves } from '../life/save'
const names = {
  sound: 'Sound',
  music: 'Music',
  clear: 'Clear type',
  safe: 'Colour-safe',
  reduced: 'Less motion',
  light: 'Low detail',
  reminders: 'Reminders',
}
const controls: Record<string, string> = {
  KeyW: 'Forward',
  KeyS: 'Back',
  KeyA: 'Left',
  KeyD: 'Right',
  KeyE: 'Use',
  KeyJ: 'Take a job',
  KeyH: 'Horn',
  KeyZ: 'Sleep',
  KeyC: 'Look',
  KeyT: 'Truck',
  KeyR: 'Ropes',
  KeyP: 'Photo',
}
export const settings = (saves: ReturnType<typeof makeSaves>) => {
  const saved = saves.settings().road
  const values: Record<string, boolean> = {
    ...prefs,
    sound: true,
    music: true,
    clear: false,
    safe: false,
    reminders: true,
    ...saved?.values,
  }
  let keys: Record<string, string> = saved?.keys ?? {},
    pending = ''
  function apply() {
    prefs.light = values.light
    prefs.reduced = values.reduced
    for (const key of ['clear', 'safe', 'reduced']) document.body.classList.toggle(key, values[key])
  }
  apply()
  const save = () => saves.saveSettings({ ...saves.settings(), road: { values, keys } })
  const keyFor = (k: string) => keys[k] || k
  const keyLabel = (k: string) => (Object.keys(keys).find((i) => keys[i] === k) || k).slice(3)
  return {
    values,
    keyFor,
    keyLabel,
    get pending() {
      return pending
    },
    bind(k: string) {
      if (k === 'Escape') {
        pending = ''
        return
      }
      if (!/^Key[A-Z]$/.test(k) || k === 'KeyK') return
      const old = Object.keys(keys).find((i) => keys[i] === pending) || pending
      keys[old] = keyFor(k)
      keys[k] = pending
      pending = ''
      save()
    },
    change(k: string) {
      if (k in controls) pending = k
      else if (k === 'reset') {
        keys = {}
        pending = ''
        save()
      } else if (k in names) {
        values[k] = !values[k]
        apply()
        save()
      }
    },
    page(status: string) {
      return panel(
        'ink',
        title('Road settings', 'must') +
          wrap(
            Object.entries(names)
              .map(([k, label]) =>
                btn('set:' + k, label + ' · ' + (values[k] ? 'On' : 'Off'), values[k] ? 'teal' : 'ink'),
              )
              .join(''),
          ) +
          title('Keys') +
          body(
            pending
              ? 'Press a letter for ' + controls[pending] + '. Esc cancels.'
              : 'Choose an action to change its key. K always opens the map.',
          ) +
          wrap(
            Object.entries(controls)
              .map(([k, name]) =>
                btn(
                  'set:' + k,
                  name + ' · ' + keyLabel(k),
                  pending === k ? 'mustard' : 'paper',
                ),
              )
              .join(''),
          ) +
          body(status) +
          wrap(btn('back', 'Back', 'mustard') + btn('set:reset', 'Reset keys')),
        'col g12 textcard',
      )
    },
  }
}
