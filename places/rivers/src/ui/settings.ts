import { prefs, keyLabels, keyName, apply } from './preferences'
import { sheet, row, btn, esc } from './screens'
import { el } from './hud'
import credits from '../../handover/credits.md?raw'

const labels = {
  music: 'Music',
  effects: 'Sounds',
  clear: 'Clear type',
  reduced: 'Reduced motion',
  safe: 'Colour-safe warnings',
}
export function settings(save: () => void) {
  const buttons = Object.entries(labels)
    .map(([k, v]) => btn('pref-' + k, v + ' · ' + (prefs[k as keyof typeof labels] ? 'On' : 'Off')))
    .join('')
  sheet(
    'Settings',
    row(buttons) +
      row(btn('remap', 'Controls') + btn('credits', 'Credits') + btn('back', 'Done', 'mustard')) +
      '<span id="cache"></span>',
  )
  el('cache').textContent = navigator.serviceWorker?.controller
    ? 'Offline copy available'
    : 'Offline copy downloads in the background when supported.'
  el('cache').parentElement!.style.width = 'min(510px,90vw)'
  for (const node of document.querySelectorAll<HTMLElement>('[data-act^="pref-"]'))
    node.onclick = () => {
      const k = node.dataset.act!.slice(5) as keyof typeof labels
      prefs[k] = !prefs[k]
      apply()
      save()
      settings(save)
    }
}
export function remap(save: () => void) {
  sheet(
    'Controls',
    '<span id="capture">Pick an action, then press its new key.</span>' +
      row(
        Object.entries(keyLabels)
          .map(([k, label]) => btn('bind-' + k, label + ' · ' + keyName(k)))
          .join(''),
      ) +
      '<span>Touch steering uses the left stick. Pull it down to hold.<br>Double tap Go for cruise. Drag down for reverse.</span>' +
      row(btn('defaults', 'Reset controls') + btn('settings', 'Done', 'mustard')),
  )
  el('capture').parentElement!.style.width = 'min(480px,90vw)'
  const ac = new AbortController()
  for (const node of document.querySelectorAll<HTMLElement>('[data-act^="bind-"]'))
    node.onclick = () => {
      el('capture').textContent = 'Press a key for ' + keyLabels[node.dataset.act!.slice(5)]
      addEventListener(
        'keydown',
        (e) => {
          if (!el('capture')) return
          e.stopImmediatePropagation()
          e.preventDefault()
          const action = node.dataset.act!.slice(5)
          if (e.code !== 'Escape') {
            const old = prefs.keys[action] || action
            const conflict = Object.keys(keyLabels).find((k) => (prefs.keys[k] || k) === e.code)
            if (conflict) prefs.keys[conflict] = old
            prefs.keys[action] = e.code
            save()
          }
          ac.abort()
          remap(save)
        },
        { capture: true, once: true, signal: ac.signal },
      )
    }
}
export function creditScreen() {
  const lines =
    credits.split('**Credits screen**')[1].split('The baked map')[0] + credits.split('## Audio')[1]
  const content = lines
    .replace('**Say this too:** ', '')
    .split('\n')
    .filter(Boolean)
    .map(
      (s) =>
        '<p>' +
        esc(s.replace(/^- /, '')).replace(
          /https?:\/\/[^\s)]+/g,
          (url) => '<a href="' + url + '" target="_blank" rel="noopener">Source</a>',
        ) +
        '</p>',
    )
    .join('')
  sheet(
    'Credits',
    '<div class="col g8" style="width:min(650px,76vw)">' +
      content +
      '</div>' +
      btn('settings', 'Back', 'mustard'),
  )
}
