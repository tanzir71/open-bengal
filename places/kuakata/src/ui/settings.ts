export const commands: Record<string, string> = {
  KeyW: 'Ahead',
  KeyS: 'Back',
  KeyA: 'Left',
  KeyD: 'Right',
  ShiftLeft: 'Cruise',
  KeyE: 'Action',
  Space: 'Wait',
  KeyC: 'Can',
  KeyM: 'Chart',
  KeyX: 'Drogue',
  KeyB: 'Bail',
  KeyL: 'Lamp',
  KeyF: 'Sail',
  KeyQ: 'Trim',
  KeyR: 'Row',
  KeyG: 'Gear',
  KeyH: 'Ashore',
  KeyJ: 'Work',
  Escape: 'Pause',
}
export const labels = {
  sound: 'Sound',
  music: 'Music',
  clear: 'Clear type',
  steady: 'No screen sway',
  safe: 'Colour-safe warnings',
  tap: 'Tap to pull',
}
export const options = {
  sound: true,
  music: true,
  clear: false,
  steady: false,
  safe: false,
  tap: false,
  keys: {} as Record<string, string>,
}
export const bindTo = { current: '' }
export function applySettings() {
  for (const key of ['safe', 'clear'] as const) document.body.classList.toggle(key, options[key])
}
export const keyName = (k: string) =>
  (options.keys[k] || k).replace(/^Key/, '').replace('ShiftLeft', 'Shift').replace('Escape', 'Esc')
export function bind(code: string) {
  const target = bindTo.current
  if (code === 'Escape' && target !== 'Escape') {
    bindTo.current = ''
    return
  }
  const old = Object.keys(commands).find((k) => (options.keys[k] || k) === code)
  if (old) options.keys[old] = options.keys[target] || target
  options.keys[target] = code
  bindTo.current = ''
}
