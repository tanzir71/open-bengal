import { body, title } from './parts.js'
import { button, card, row } from './screens'
export const defaults = () => ({
  sound: true,
  slow: false,
  clear: false,
  committee: true,
  bindings: {} as Record<string, string>,
})
export type Prefs = ReturnType<typeof defaults>
export const controls: Record<string, string> = {
  w: 'Up',
  a: 'Left',
  s: 'Down',
  d: 'Right',
  ' ': 'Tend or steady',
  shift: 'Lean in',
  e: 'Lift or set down',
  enter: 'Hand over',
  t: 'Taste',
  c: 'Price slate',
  f: 'Fire',
  g: 'Fan',
  b: 'Beej',
  m: 'Chart',
  h: 'Helper',
  tab: 'Switch pans',
}
export function settings(p: Prefs) {
  return card(
    'Settings',
    (
      [
        ['slow', 'Slow mornings'],
        ['committee', 'Committee round'],
        ['clear', 'Clear type'],
        ['sound', 'Music and sounds'],
      ] as const
    )
      .map(([key, label]) =>
        button('opt-' + key, label + ' · ' + (p[key] ? 'On' : 'Off'), p[key] ? 'pick' : 'line'),
      )
      .join('') + row(button('keys', 'Controls') + button('back', 'Done', 'mustard')),
  )
}
export const mapped = (p: Prefs, key: string) =>
  Object.keys(p.bindings).find((k) => p.bindings[k] === key) ?? key
export function keys(p: Prefs, binding: string) {
  return card(
    'Controls',
    body(
      binding
        ? 'Press a new key for ' + controls[binding] + ' or Esc to cancel.'
        : 'Pick an action, then a key. K is reserved for the map in Open Bengal.',
    ) +
      row(
        Object.entries(controls)
          .map(([k, label]) =>
            button(
              'key-' + k,
              label + ' · ' + (mapped(p, k) === ' ' ? 'Space' : mapped(p, k).toUpperCase()),
              binding === k ? 'pick' : 'line',
            ),
          )
          .join(''),
      ) +
      body('Gamepad · Left stick to walk · A to tend or serve · B to lift · Start to pause') +
      row(button('reset', 'Reset keys') + button('back', 'Done', 'mustard')),
  )
}
export function credits() {
  return card(
    'Doi Pata · দই পাতা',
    title('A browser game by Tanzir Rahman', 'teal') +
      body(
        'Bogura’s streets are shortened and some lanes are omitted. The workshop, people, shops, prices and committee round are fictional.',
      ) +
      body(
        'Map © OpenStreetMap contributors · Open Database Licence 1.0. The map files are in the public/world directory of tanzir71/doi-pata on GitHub.',
      ) +
      body(
        'Jersey 10 and Jersey 15 by Sarah Cadigan-Fried · Anek Bangla by Ek Type · SIL Open Font License. Pixelarticons by Gerrit Halfmann and Three.js · MIT.',
      ) +
      body(
        'Models, sprites and screens made for Doi Pata. Original music and sound effects synthesised in the browser.',
      ) +
      button('back', 'Back', 'mustard'),
  )
}
