// Night fishing with a lamp and a lift net. Pure: step it with the frame time, read what to draw, lift when it looks right.
// The lamp gathers them, noise scatters them. The shoal breathes in and out, so the best moment to lift keeps coming back, a little better each time, until it thins.
import { makeRng } from './rng'
import { FISH } from '../tuning'
export function newCast({
  seed,
  place,
  night,
  moon = 0.5,
  mate = false,
  rich = 1,
}: {
  seed: string
  place: string | number
  night: number
  moon?: number
  mate?: boolean
  rich?: number
}) {
  const r = makeRng(`${seed}:cast:${night}:${place}`)
  return {
    t: 0,
    calm: 1,
    crowd: 0,
    peakS: r.range(26, 44),
    beat: r.range(4.6, 6.4),
    phase: r.range(0, 6.28),
    rui: r.int(...FISH.ruiKg),
    most: r.range(7, 15) * rich * (1.35 - 0.7 * moon) * (mate ? 1.5 : 1),
    mate,
    lifted: null as null | { kg: number; rui: number; clean: boolean; golden: boolean },
  }
}
/** noise 0 to 1: engine on 1, moving .5, horn 1, another boat passing .4. */
export function step(c: ReturnType<typeof newCast>, dt: number, noise = 0) {
  if (c.lifted) return c
  c.t += dt
  c.calm = Math.min(1, Math.max(0, c.calm + dt * (noise > 0.05 ? -0.5 * noise : 0.09)))
  const want = Math.exp(-(((c.t - c.peakS) / (c.peakS * 0.62)) ** 2)) * c.calm
  c.crowd += (want - c.crowd) * Math.min(1, dt * 0.8)
  return c
}
/** 0 to 1: how tight the shoal is under the net right now. Draw it as the ring closing. */
export const tight = (c: ReturnType<typeof newCast>) => 0.5 + 0.5 * Math.sin((c.t / c.beat) * 6.283 + c.phase)
/** Lifting on a tight shoal catches nearly all of it. Lifting on a loose one, about a third. */
export function lift(c: ReturnType<typeof newCast>) {
  if (c.lifted) return c.lifted
  const t = tight(c),
    share = 0.28 + 0.72 * t ** 1.6,
    kg = +(c.most * c.crowd * share).toFixed(1),
    big = t > 0.93 && c.crowd > 0.6
  return (c.lifted = { kg, rui: big ? c.rui : 0, clean: t > 0.8, golden: big })
}
/** The catch sorted for the landing screen: [{ en, bn, kg, price }]. The kilos always add up to what was caught. */
export function sorted(kg: number, rui: number, r: import('./types').Rng) {
  const a = Math.round(kg * r.range(0.5, 0.7)),
    l = [
      { en: 'Kechki', bn: 'কেচকি', kg: a, price: FISH.priceKg },
      { en: 'Chapila', bn: 'চাপিলা', kg: Math.round(kg) - a, price: FISH.priceKg },
    ]
  if (rui) l.push({ en: 'One big rui', bn: 'রুই', kg: rui, price: FISH.rui })
  return l.filter((q) => q.kg > 0)
}
/** What the catch is worth at the landing, by the hour. Ice slows the loss. */
export const value = (kg: number, hour: number, ice: boolean, rui = 0) =>
  Math.round(
    ((kg * FISH.priceKg + rui * FISH.rui) *
      Math.max(0.25, 1 - Math.max(0, hour - 6) * (ice ? FISH.iceLoss : FISH.warmLoss))) /
      10,
  ) * 10
