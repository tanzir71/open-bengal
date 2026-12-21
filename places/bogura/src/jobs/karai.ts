import type { Kind } from './types'
export type Task = { what: string; id: number; t: number; ready: number; hold: number }
export type Karai = ReturnType<typeof newKarai> & { warned?: number }
// The karai at night. Pure state, no drawing: milk boils down, things happen, you press at the right moment. reference/karai plays it.
// One karai: heat the milk, boil it down while you lift the froth, fold in the skin and keep the bottom from catching; put the sugar in when it is thick enough
// (or take tok off the fire), let lal darken to its shade, cool it to finger-warm, add the beej, pour, top the pots up once as the clay drinks.
import { KARAI, KIND, LIMITS } from '../tuning'
import { makeRng } from './rng'
export const PHASES = ['heat', 'reduce', 'shade', 'cool', 'pour', 'done']
const mid = (k: Kind) => (KIND[k].reduce[0] + KIND[k].reduce[1]) / 2
/** A karai with milk in it. seed decides when things happen, so a resumed night repeats. */
export function newKarai({
  litres,
  kind,
  id = 0,
  seed = 'karai',
}: {
  litres: number
  kind: Kind
  id?: number
  seed?: string
}) {
  return {
    id,
    litres,
    kind,
    seed,
    phase: 'heat',
    t: 0,
    temp: 30,
    left: 1,
    heat: 1,
    events: [] as Task[],
    next: { rise: 6, skin: 10 },
    sinceStir: 0,
    n: 0,
    scorch: 0,
    spilt: 0,
    cream: 0,
    marks: [] as string[],
    took: null as null | { left: number; thick: number; inBand: boolean },
    colour: 0,
    shade: null as null | number,
    beej: null as null | number,
    poured: 0,
    pots: 0,
    topUp: null as null | string,
  }
}
const H = (k: Karai) => KARAI.heat[k.heat]
/** The good moment of an event: ready, then a window that never shrinks under the floors, perfect in its first half. */
export function moment(k: Karai, e: Task) {
  const hold = Math.max(LIMITS.windowS, e.hold / Math.sqrt(H(k))),
    perfect = Math.max(LIMITS.perfectS, hold * 0.5),
    t = e.t
  return {
    ready: e.ready,
    hold,
    perfect,
    state: t < e.ready ? 'coming' : t < e.ready + perfect ? 'perfect' : t < e.ready + hold ? 'good' : 'late',
  }
}
/** Time passes. Returns what happened by itself: froth over the rim, a skin that caught, the bottom catching, the beej moment missed. */
export function tick(k: Karai, dt: number, { fan = false } = {}) {
  const out: { what: string; e?: Task; result?: ReturnType<typeof result> }[] = []
  k.t += dt
  const h = H(k)
  if (k.phase === 'heat') {
    k.temp = Math.min(100, k.temp + dt * 9 * h)
    if (k.temp >= 100) {
      k.phase = 'reduce'
      out.push({ what: 'boiling' })
    }
    return out
  }
  if (k.phase === 'reduce' || k.phase === 'shade') {
    k.left = Math.max(0.3, k.left - KARAI.reducePerS * h * dt * (k.phase === 'shade' ? 0.5 : 1))
    k.sinceStir += dt
    if (k.phase === 'shade') {
      k.colour = Math.min(1.4, k.colour + KARAI.colour.perS * h * dt)
      if (KIND[k.kind].colour && k.colour > 1.25) {
        k.scorch = Math.min(1, k.scorch + 0.02 * dt)
      }
    }
    const rng = makeRng(`${k.seed}:${k.id}:${k.n}`)
    for (const ev of ['rise', 'skin'] as const) {
      k.next[ev] -= dt * (ev === 'rise' ? h : 1)
      if (k.next[ev] <= 0 && !k.events.some((e) => e.what === ev)) {
        const c = KARAI[ev]
        k.events.push({
          what: ev,
          t: 0,
          ready: ev === 'rise' ? KARAI.rise.ready : 0.6,
          hold: c.hold,
          id: ++k.n,
        })
        k.next[ev] = rng.range(c.every[0], c.every[1])
      }
    }
    if (k.sinceStir > KARAI.catch.afterS / h && !k.events.some((e) => e.what === 'catch'))
      k.events.push({ what: 'catch', t: 0, ready: 0.5, hold: KARAI.catch.hold, id: ++k.n })
    for (const e of [...k.events]) {
      e.t += dt
      if (moment(k, e).state !== 'late' || e.t < e.ready + moment(k, e).hold + 0.35) continue
      k.events.splice(k.events.indexOf(e), 1)
      k.marks.push('late')
      if (e.what === 'rise') {
        k.spilt += KARAI.boilOver
        k.left = Math.max(0.3, k.left - KARAI.boilOver * 0.4)
        out.push({ what: 'over', e })
      } else if (e.what === 'skin') {
        k.scorch += 0.04
        out.push({ what: 'skin', e })
      } else {
        k.scorch += KARAI.scorch
        k.sinceStir = 0
        out.push({ what: 'caught', e })
      }
    }
    if (k.phase === 'reduce' && k.left < KIND[k.kind].reduce[0] - 0.08) {
      k.scorch = Math.min(1, k.scorch + 0.03 * dt)
      if (!k.warned) {
        k.warned = 1
        out.push({ what: 'thick' })
      }
    }
    return out
  }
  if (k.phase === 'cool') {
    k.temp = Math.max(28, k.temp - dt * (fan ? KARAI.cool.fan : KARAI.cool.perS))
    if (k.temp < KARAI.cool.window[0] - 6 && k.beej === null) {
      k.beej = k.temp
      k.marks.push('late')
      k.phase = 'pour'
      out.push({ what: 'cold' })
    }
    return out
  }
  if (k.phase === 'pour') {
    k.poured = Math.min(k.pots, k.poured + dt / KARAI.pour.perPotS)
    if (k.poured > k.pots * 0.6 && !k.topUp && !k.events.some((e) => e.what === 'topup'))
      k.events.push({ what: 'topup', t: 0, ready: 0.4, hold: KARAI.pour.topUp, id: ++k.n })
    for (const e of [...k.events]) {
      e.t += dt
      if (e.t > e.ready + moment(k, e).hold + 0.35) {
        k.events.splice(k.events.indexOf(e), 1)
        k.topUp = 'missed'
        k.marks.push('late')
        out.push({ what: 'hollow' })
      }
    }
    if (k.poured >= k.pots && k.topUp) {
      k.phase = 'done'
      out.push({ what: 'done', result: result(k) })
    }
    return out
  }
  return out
}
/** Press on an event: lift the froth with the dabu, fold the skin in, scrape the bottom, top up the pots. Too soon is ignored, not punished. */
export function press(k: Karai, id?: number) {
  const e = k.events.find((x) => x.id === id)
  if (!e) return null
  const m = moment(k, e)
  if (m.state === 'coming' && e.t < e.ready * 0.55) return null
  const mark = m.state === 'coming' ? 'early' : m.state
  k.events.splice(k.events.indexOf(e), 1)
  k.marks.push(mark)
  if (e.what === 'skin') k.cream += mark === 'perfect' ? 0.05 : mark === 'good' ? 0.03 : 0
  if (e.what === 'catch' || e.what === 'skin') k.sinceStir = 0
  if (e.what === 'rise' && mark === 'early') {
    k.spilt += KARAI.boilOver * 0.3
  }
  if (e.what === 'topup') {
    k.topUp = mark === 'early' ? 'early' : 'done'
    if (k.poured >= k.pots) k.phase = 'done'
  }
  return { mark, what: e.what }
}
/** Stir now, without an event: resets the catching clock. A free action, always allowed. */
export function stir(k: Karai) {
  k.sinceStir = 0
}
/** Feed the fire or let it fall: 0 low, 1 mid, 2 high. */
export function setHeat(k: Karai, n: number) {
  k.heat = Math.max(0, Math.min(2, n))
}
/** The decision: take it off the boil. Sweet kinds get their sugar now and go on to darken; tok comes straight off. Returns how thick it is against the recipe: -1 thin .. 0 just right .. 1 over-thick. */
export function takeOff(k: Karai) {
  if (k.phase !== 'reduce') return null
  const [a, b] = KIND[k.kind].reduce,
    m = (a + b) / 2,
    thick = Math.max(-1, Math.min(1, (m - k.left) / ((b - a) / 2 + 0.05)))
  k.took = { left: k.left, thick: +thick.toFixed(2), inBand: k.left >= a && k.left <= b }
  k.events = k.events.filter((e) => e.what === 'catch')
  if (KIND[k.kind].sugar) {
    k.phase = 'shade'
    k.colour = 0
  } else {
    k.phase = 'cool'
    k.temp = 92
  }
  return k.took
}
/** Sweet doi: stop the shade. Shada wants it pale (soon after the sugar), lal wants it at its mark. Returns -1 pale .. 0 right .. 1 too dark. */
export function stopShade(k: Karai) {
  if (k.phase !== 'shade') return null
  const want = KIND[k.kind].colour ? 1 : 0.15,
    d = (k.colour - want) / (KIND[k.kind].colour ? 0.25 : 0.2)
  k.shade = +Math.max(-1, Math.min(1, d)).toFixed(2)
  k.phase = 'cool'
  k.temp = KARAI.cool.from
  return k.shade
}
/** Add the beej. The window is finger-warm, 40 to 46 °C: hotter kills it, cooler sets slow. */
export function addBeej(k: Karai, pots?: number) {
  if (k.phase !== 'cool') return null
  k.beej = +k.temp.toFixed(1)
  k.phase = 'pour'
  k.pots = Math.max(1, Math.round(pots ?? potsFrom(k)))
  const [a, b] = KARAI.cool.window
  k.marks.push(k.beej >= a && k.beej <= b ? (Math.abs(k.beej - 43) < 1.6 ? 'perfect' : 'good') : 'late')
  return k.beej
}
/** How many sora this karai fills, counting a hari as 1.8 and a cup as 0.22. Thinner milk fills more pots and sets softer. */
export const potsFrom = (k: Karai) =>
  Math.max(
    1,
    ((k.litres * KIND[k.kind].yieldPerL * (k.took ? k.took.left : mid(k.kind))) / mid(k.kind)) *
      (1 - k.spilt),
  )
/** The one thing that needs a hand most, for the single big button: the event closest to closing, or the beej when its moment has come. */
export function urgent(k: Karai) {
  let best = null
  for (const e of k.events) {
    const m = moment(k, e)
    if (m.state !== 'coming') {
      const left = e.ready + m.hold - e.t
      if (!best || left < best.left) best = { e, left }
    }
  }
  if (best) return { id: best.e.id, what: best.e.what, left: best.left }
  if (k.phase === 'cool' && k.temp <= KARAI.cool.window[1] + 0.3)
    return { what: 'beej', left: (k.temp - KARAI.cool.window[0]) / KARAI.cool.perS }
  return null
}
/** What the night made: fed to setting.js. */
export function result(k: Karai) {
  const good = k.marks.filter((m) => m === 'perfect' || m === 'good').length,
    bad = k.marks.filter((m) => m === 'late' || m === 'early').length
  return {
    kind: k.kind,
    litres: k.litres,
    soraEq: +potsFrom(k).toFixed(1),
    thick: k.took?.thick ?? 0,
    inBand: !!k.took?.inBand,
    shade: k.shade ?? 0,
    scorch: +Math.min(1, k.scorch).toFixed(2),
    cream: +k.cream.toFixed(2),
    beej: k.beej ?? 30,
    topUp: k.topUp === 'done',
    spilt: +k.spilt.toFixed(2),
    hands: +(good / Math.max(1, good + bad)).toFixed(2),
    perfect: k.marks.filter((m) => m === 'perfect').length,
  }
}
