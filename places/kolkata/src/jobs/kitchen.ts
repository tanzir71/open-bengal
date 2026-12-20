// The tawa. Pure state, no drawing: start food, let time pass, press at the right moment. The page in reference/tawa plays it.
// Three dishes, three hands: a roll is flipped, chowmein is tossed, pav bhaji is mashed and then dished out.
import { LIMITS } from '../tuning'
/** Each step: how long it cooks before it is right (s), how long it stays right (s), what the hand does. */
import { STEPS, YIELD, SIZE, FLAME, BURN, POT, SHELF } from '../tuning'
export { STEPS, YIELD, SIZE, FLAME }
export type Dish = keyof typeof STEPS
export type Quality = 'perfect' | 'good' | 'poor'
export type Item = { id: number; dish: Dish; onWok: boolean; step: number; t: number; marks: string[] }
export type Kitchen = {
  places: number
  burner: boolean
  flame: keyof typeof FLAME
  items: Item[]
  pot: null | { plates: number; quality: Quality; t: number }
  ready: { dish: Dish; quality: Quality; t: number }[]
  next: number
}
/** hands: 1 fresh, .7 worn out. It narrows the good moment, never under the floors in LIMITS. */
export const newKitchen = ({ places = 6, burner = false } = {}): Kitchen => ({
  places,
  burner,
  flame: 'mid',
  items: [],
  pot: null,
  ready: [],
  next: 1,
})
export const used = (k: Kitchen) =>
  k.items.reduce((n, i) => n + (i.onWok ? 0 : SIZE[i.dish]), 0) + (k.pot ? SIZE.bhaji : 0)
/** Start a dish if there is room. Returns the item, or null. */
export function start(k: Kitchen, dish: Dish) {
  const onWok = dish === 'chow' && k.burner
  if (onWok ? k.items.some((i) => i.onWok) : used(k) + SIZE[dish] > k.places) return null
  if (dish === 'bhaji' && (k.pot || k.items.some((i) => i.dish === 'bhaji'))) return null
  const it: Item = { id: k.next++, dish, onWok, step: 0, t: 0, marks: [] }
  k.items.push(it)
  return it
}
const speed = (k: Kitchen) => FLAME[k.flame].speed
/** Where an item is in its step: share 0..1 to ready, then the good moment, with the perfect part in its first half. */
export function moment(k: Kitchen, it: Item, hands = 1) {
  const s = STEPS[it.dish][it.step],
    v = speed(k),
    hold = Math.max(LIMITS.windowS, (s.hold * hands) / v),
    ready = s.ready / v,
    perfect = Math.max(LIMITS.perfectS, hold * 0.5)
  return {
    act: s.act,
    say: s.say,
    ready,
    hold,
    perfect,
    t: it.t,
    state:
      it.t < ready
        ? 'cooking'
        : it.t < ready + perfect
          ? 'perfect'
          : it.t < ready + hold
            ? 'good'
            : it.t < ready + hold + BURN
              ? 'late'
              : 'burnt',
  }
}
/** Time passes. Returns what happened by itself: burnt food, a pot that dried. */
export function tick(k: Kitchen, dt: number, hands = 1) {
  const out = []
  for (let i = 0; i < k.items.length; i++) {
    const it = k.items[i]
    it.t += dt
    const step = STEPS[it.dish][it.step],
      v = speed(k)
    if (it.t >= step.ready / v + Math.max(LIMITS.windowS, (step.hold * hands) / v) + BURN) {
      k.items.splice(i--, 1)
      out.push({ what: 'burnt', item: it })
    }
  }
  if (k.pot) {
    k.pot.t += dt
    if (k.pot.t > POT.keepS + POT.rescueS) {
      out.push({ what: 'dried', plates: k.pot.plates })
      k.pot = null
    }
  }
  for (let i = 0; i < k.ready.length; i++) {
    const p = k.ready[i]
    p.t += dt
    if (p.t > SHELF.gone) {
      k.ready.splice(i--, 1)
      out.push({ what: 'cold', dish: p.dish })
    } else if (p.t > SHELF.stale) p.quality = 'poor'
    else if (p.t > SHELF.cool && p.quality === 'perfect') p.quality = 'good'
  }
  return out
}
/** Press on an item. Early is raw and costs quality, late is dry. Returns { mark } or, on the last step, { mark, done }. */
export function act(k: Kitchen, id: number, hands = 1) {
  const it = k.items.find((i) => i.id === id)
  if (!it) return null
  const m = moment(k, it, hands)
  if (m.state === 'cooking' && m.t < m.ready * 0.55) return null // too soon to mean anything: ignored, not punished
  const mark = m.state === 'cooking' ? 'early' : m.state
  it.marks.push(mark)
  it.t = 0
  it.step += 1
  if (it.step < STEPS[it.dish].length) return { mark, item: it }
  k.items.splice(k.items.indexOf(it), 1)
  const bad = it.marks.filter((q) => q === 'early' || q === 'late').length,
    quality: Quality = it.marks.every((q) => q === 'perfect') ? 'perfect' : bad > 1 ? 'poor' : 'good'
  const done = { dish: it.dish, plates: YIELD[it.dish], quality }
  if (it.dish === 'bhaji') k.pot = { plates: YIELD.bhaji, quality, t: 0 }
  else for (let i = 0; i < done.plates; i++) k.ready.push({ dish: it.dish, quality, t: 0 })
  return { mark, item: it, done }
}
/** A plate from the pot. Stir it before it dries: a press resets its clock once it starts to catch. */
export const potState = (k: Kitchen) => (!k.pot ? 'none' : k.pot.t < POT.keepS ? 'ready' : 'catching')
export function stir(k: Kitchen) {
  if (potState(k) !== 'catching') return false
  k.pot!.t = POT.keepS * 0.45
  return true
}
/** Food goes by itself to whoever has waited longest for it. Returns a plate of this dish, hot ones first, or null. */
export function hand(k: Kitchen, want: Dish) {
  if (want === 'bhaji') return potState(k) === 'none' ? null : dish(k)
  const i = k.ready.findIndex((p) => p.dish === want)
  return i < 0 ? null : k.ready.splice(i, 1)[0]
}
/** The one thing that needs a hand most, for the single big button. An item, 'pot', or null. */
export function urgent(k: Kitchen, hands = 1) {
  let best = null
  for (const it of k.items) {
    const m = moment(k, it, hands),
      left = m.ready + m.hold - m.t
    if (m.state !== 'cooking' && (!best || left < best.left)) best = { it, left }
  }
  if (best) return best.it
  return potState(k) === 'catching' ? 'pot' : null
}
export function dish(k: Kitchen) {
  if (!k.pot) return null
  const q = k.pot.quality
  k.pot.plates -= 1
  if (!k.pot.plates) k.pot = null
  return { dish: 'bhaji', plates: 1, quality: q }
}
