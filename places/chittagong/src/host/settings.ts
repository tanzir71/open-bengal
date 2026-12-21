import { body, title } from '../district/ui/parts.js'
import type { Input } from './input'
export const initial = () => ({
  sound: true,
  music: true,
  reduce: matchMedia('(prefers-reduced-motion:reduce)').matches,
  clear: false,
  safe: false,
  keys: {} as Record<string, string>,
})
export type Settings = ReturnType<typeof initial>
export function apply(settings: Settings, input: Input) {
  document.body.classList.toggle('clear-type', settings.clear)
  document.body.classList.toggle('safe', settings.safe)
  document.body.classList.toggle('reduced', settings.reduce)
  Object.assign(input.keys, settings.keys)
}
export function controls(s: Settings, input: Input) {
  const items = {
    sound: 'Port sounds',
    music: 'Music',
    reduce: 'Reduced motion',
    clear: 'Clear type',
    safe: 'Colour-safe warnings',
  }
  const keys = [
    'up',
    'left',
    'down',
    'right',
    'act',
    'second',
    'crew',
    'chart',
    'fast',
    'bike',
    'board',
    'stall',
  ]
  return `<div class="options">${Object.entries(items)
    .map(
      ([key, text]) =>
        `<label class="row g6"><input type="checkbox" data-pref="${key}" ${s[key as keyof Settings] ? 'checked' : ''}> ${text}</label>`,
    )
    .join('')}</div>${title('Keys')}
 ${body('Choose an action, then press a key. Esc cancels.', 'mut')}
 <div class="options keys">${keys.map((a) => `<button class="p-paper btn" data-bind="${a}">${a} · ${((s.keys && Object.keys(s.keys).find((k) => s.keys[k] === a)) || Object.keys(input.keys).find((k) => input.keys[k] === a) || '—').replace('Key', '')}</button>`).join('')}</div>`
}
