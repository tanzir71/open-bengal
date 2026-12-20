// The player's settings that drawing needs. Grow this from places/dhaka/src/ui/settings.ts.
export const prefs = {
  /** Fewer, simpler things on small or slow screens */
  light: matchMedia('(pointer:coarse),(max-width:900px)').matches,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
}
