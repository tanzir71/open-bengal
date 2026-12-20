export const keyLabels: Record<string, string> = {
  KeyW: 'Up',
  KeyS: 'Down',
  KeyA: 'Left',
  KeyD: 'Right',
  Space: 'Brake',
  ShiftLeft: 'Altitude',
  KeyM: 'Map',
  KeyF: 'Pin',
  KeyE: 'Act',
  KeyQ: 'Release',
  KeyL: 'Lamp',
}
export const prefs = {
  music: true,
  effects: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  clear: false,
  safe: false,
  smoke: false,
  light: matchMedia('(pointer:coarse),(max-width:900px)').matches,
  keys: {} as Record<string, string>,
}
export function apply() {
  document.body.classList.toggle('clear', prefs.clear)
  document.body.classList.toggle('reduce', prefs.reduced)
  document.body.classList.toggle('safe', prefs.safe)
}
export function codeFor(code: string) {
  for (const [action, key] of Object.entries(prefs.keys)) if (key === code) return action
  return prefs.keys[code] ? '' : code
}
export const keyName = (action: string) =>
  (prefs.keys[action] || action).replace(/^Key/, '').replace('ShiftLeft', 'Shift')
