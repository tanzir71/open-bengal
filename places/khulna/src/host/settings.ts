import { keys } from './input'
import { body, button, title } from '../district/ui/kit'
import type { Mixer } from './audio'
import type { Host } from '../district'
import type { makeSaves } from '../district/jobs/save'
type Switch = 'sound' | 'music' | 'clear' | 'reduced' | 'slow'
export function settings(host: Host, mix: Mixer, saves: ReturnType<typeof makeSaves>) {
  const defaults = { ...keys },
    config = {
      sound: true,
      music: true,
      clear: false,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      slow: false,
      ...saves.settings(),
    } as Record<Switch, boolean> & { bindings?: Record<string, string> }
  Object.assign(keys, config.bindings || {})
  function apply() {
    mix.sound = config.sound
    mix.music = config.music
    document.body.classList.toggle('clear', config.clear)
    document.body.classList.toggle('reduced', config.reduced)
    if (host.options) {
      host.options.slow = config.slow
      host.options.reduced = config.reduced
      host.options.keys = keys
    }
  }
  apply()
  const labels: Record<Switch, string> = {
    music: 'Music',
    sound: 'Sound effects',
    slow: 'Slow flashes',
    reduced: 'Reduced motion',
    clear: 'Clear type',
  }
  const html = () =>
    Object.keys(labels)
      .map((t) =>
        button('toggle/' + t, labels[t as Switch] + ' · ' + (config[t as Switch] ? 'On' : 'Off'), 'line'),
      )
      .join('') + button('remap', 'Keyboard', 'teal')
  const remap = () =>
    body('Choose an action, then press a key.') +
    Object.entries(keys)
      .map(([k, code]) => button('bind/' + k, k + ' · ' + code, 'line'))
      .join('') +
    button('reset', 'Restore keys', 'teal')
  function commit() {
    config.bindings = keys
    apply()
    saves.saveSettings(config)
  }
  function bind(k: string, done: () => void) {
    window.addEventListener(
      'keydown',
      (e) => {
        e.stopImmediatePropagation()
        e.preventDefault()
        const prior = Object.keys(keys).find((n) => keys[n] === e.code)
        if (prior) keys[prior] = keys[k]
        keys[k] = e.code
        commit()
        done()
      },
      { capture: true, once: true },
    )
  }
  return {
    html,
    remap,
    bind,
    reset() {
      Object.assign(keys, defaults)
      commit()
    },
    toggle(k: string) {
      config[k as Switch] = !config[k as Switch]
      commit()
    },
  }
}
export async function sharePng(el: HTMLElement) {
  await document.fonts.ready
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')!
  c.width = 960
  c.height = 540
  ctx.scale(2, 2)
  ctx.fillStyle = '#0e2a2e'
  ctx.fillRect(0, 0, 480, 270)
  ctx.fillStyle = '#f1eddd'
  ctx.fillRect(10, 10, 460, 250)
  ctx.fillStyle = '#0e2a2e'
  ctx.font = '56px "Jersey 10"'
  ctx.fillText('Jonaki', 28, 62)
  ctx.font = '27px "Jersey 15"'
  ctx.fillText('Sahas · Khulna, Bangladesh', 28, 90)
  ctx.font = '74.667px "Jersey 10"'
  ctx.fillText(el.querySelector('.t-hero')!.textContent!, 28, 158)
  ctx.font = '27px "Jersey 15"'
  ctx.fillText(el.children[2].textContent!, 28, 192)
  ctx.fillText(el.children[3].textContent!, 28, 222)
  ctx.font = '18.667px "Jersey 10"'
  ctx.textAlign = 'right'
  ctx.fillText('tanziro.com', 452, 244)
  const link = document.createElement('a')
  link.download = 'jonaki.png'
  link.href = c.toDataURL()
  link.click()
}
export const credits = () =>
  title('Tanzir Rahman') +
  body(
    'I make browser games about places and everyday work in Bangladesh. Jonaki is the Bangla word for firefly.',
  ) +
  body(
    '© OpenStreetMap contributors, ODbL 1.0. Overture Maps Foundation, overturemaps.org. Place names under CDLA Permissive 2.0.',
  ) +
  body(
    '© ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0. Surface water from EC JRC/Google.',
  ) +
  body(
    'Jersey 10 and 15 by Sarah Cadigan-Fried. Anek Bangla by Ek Type. SIL Open Font License. Pixelarticons by Gerrit Halfmann, Three.js by its contributors and ZzFX by Frank Force. MIT licences.',
  ) +
  body(
    'Original models and Web Audio music. Flash patterns, crop protection and market days are game rules.',
  ) +
  '<a class="t-title teal" target="_blank" rel="noopener" href="https://github.com/tanzir71/khulna/blob/main/handover/credits.md">Source and licences</a>'
