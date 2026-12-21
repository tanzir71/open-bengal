// From ../sylhet/src/ui/options.ts
export const options = {
  music: true,
  sound: true,
  easy: false,
  safe: false,
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  plain: false,
  low: false,
}
export type Option = keyof typeof options
export const labels: Record<Option, string> = {
  music: 'Music',
  sound: 'Sound effects',
  easy: 'Easy hands · longer rest',
  safe: 'Colour-safe grades and alerts',
  motion: 'Reduced motion',
  plain: 'Clear type',
  low: 'Low detail',
}
export const bindings: Record<string, string> = {}
export const actionNames: Record<string, string> = {
  w: 'Forward',
  s: 'Brake / back',
  a: 'Left',
  d: 'Right',
  e: 'Interact',
  f: 'Pull / work',
  g: 'Gather',
  t: 'Trap',
  j: 'Jobs',
  m: 'Map',
  p: 'Bargain',
  r: 'Tea stall',

  q: 'Next tree / crew / porter',
  l: 'Lamp',
  c: 'Calendar',
  shift: 'Run / cruise',
  ' ': 'Horn / whistle',
}
export function applyOptions() {
  const cl = document.body.classList
  cl.toggle('clear', options.plain)
  cl.toggle('safe', options.safe)
  cl.toggle('reduced', options.motion)
}
export const mapped = (key: string) => bindings[key] || key
export const label = (act: string) => {
  const k = Object.keys(bindings).find((k) => bindings[k] === act) || act
  return k === ' ' ? 'Space' : k.toUpperCase()
}
export function bind(action: string, key: string) {
  const old = Object.keys(bindings).find((k) => bindings[k] === action) || action
  bindings[old] = mapped(key)
  bindings[key] = action
}
