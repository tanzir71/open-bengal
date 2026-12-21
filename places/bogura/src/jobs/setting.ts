import type { Pot } from './bhar'
import type { Batch, Beej, Day, Mix } from './types'
// Overnight. The batch sits in its pots under the domes, and at dawn each pot is one of: firm, set, soft, runny, sour, cracked. Pure and seeded.
import { SET, SIZE } from '../tuning'
import { makeRng } from './rng'
export const STATES = ['firm', 'set', 'soft', 'runny', 'sour', 'cracked']
/** How warm the pots sit tonight, °C. wrap: 0 uncovered, 1 dome, 2 dome and sack, 3 dome and two sacks. */
export const incubation = (day: Day, wrap: number) =>
  SET.night[day.season as keyof typeof SET.night] +
  SET.room +
  SET.wrap[wrap] +
  (day.sky === 'fog' ? SET.fog : 0) +
  (['rain', 'storm'].includes(day.sky) ? SET.rain : 0)
/** Split a batch into pots. mix: share of the batch, in sora, that goes to each size. Leftover becomes sora. */
export function splitPots(soraEq: number, mix: Mix = { sora: 1 }) {
  const out = { cup: 0, sora: 0, hari: 0 }
  let left = soraEq
  for (const s of ['hari', 'cup'] as const) {
    const n = Math.floor((soraEq * (mix[s] || 0)) / SIZE[s].sora)
    out[s] = n
    left -= n * SIZE[s].sora
  }
  out.sora = Math.max(0, Math.floor(left + 1e-6))
  return out
}
/** Every pot's fate. batch: from karai.js. beej: the starter's strength 0..1. cheapPots: no deal with a potter. Returns { pots: [{size, kind, state}], why: [...], warm } */
export function settle(
  batch: Batch,
  {
    day,
    wrap,
    beej,
    cheapPots = true,
    seed,
    mix,
  }: { day: Day; wrap: number; beej: number; cheapPots?: boolean; seed: string; mix?: Mix },
) {
  const warm = incubation(day, wrap),
    rng = makeRng(`${seed}:set:${day.day}:${batch.kind}:${batch.litres}`),
    why = [],
    count = splitPots(batch.soraEq, mix),
    pots: Pot[] = []
  let base =
    1 +
    0.22 * batch.thick -
    0.3 * Math.max(0, -batch.thick) * 0 +
    (beej - 0.7) * 0.8 +
    batch.cream * 1.5 -
    (batch.topUp ? 0 : 0.15) -
    batch.scorch * 0.4
  if (batch.beej > SET.kill) {
    base -= 1.2
    why.push('killed')
  } else if (batch.beej > SET.beejIdeal[1]) {
    base -= (batch.beej - SET.beejIdeal[1]) * 0.07
    why.push('hot beej')
  } else if (batch.beej < SET.slow) {
    base -= 0.45
    why.push('cold beej')
  } else if (batch.beej < SET.beejIdeal[0]) {
    base -= (SET.beejIdeal[0] - batch.beej) * 0.05
    why.push('cool beej')
  }
  if (warm < SET.ideal[0]) {
    base -= (SET.ideal[0] - warm) * 0.075
    why.push('cold night')
  } else if (warm > SET.ideal[1]) why.push('warm night')
  if (batch.thick < -0.6) why.push('thin')
  if (batch.scorch > 0.25) why.push('scorched')
  if (beej < 0.5) why.push('weak beej')
  const sourP =
      Math.max(0, (warm - SET.hot) * 0.16) +
      (batch.kind === 'tok' ? 0 : Math.max(0, (warm - SET.ideal[1]) * 0.03)),
    crack = cheapPots ? SET.crackCheap : SET.crack
  for (const size of ['hari', 'sora', 'cup'] as const)
    for (let i = 0; i < count[size]; i++) {
      if (rng.chance(crack)) {
        pots.push({ size, kind: batch.kind, state: 'cracked' })
        continue
      }
      const s = base + rng.range(-0.16, 0.16)
      let state = s >= 0.9 ? 'firm' : s >= 0.6 ? 'set' : s >= 0.32 ? 'soft' : 'runny'
      if (state !== 'runny' && batch.kind !== 'tok' && rng.chance(sourP)) state = 'sour'
      pots.push({ size, kind: batch.kind, state, bitter: batch.scorch > 0.25 || undefined, sweetH: 0 })
    }
  return { pots, why, warm: +warm.toFixed(1), base: +base.toFixed(2) }
}
/** The beej for tomorrow comes from tonight's best pot. Keeping it grows the line by a day; a line of firm nights gets stronger. */
export function nextBeej(pots: Pot[], beej: Beej, kept = true) {
  if (!kept) return { strength: 0.62, line: 0, bought: true }
  const firm =
      pots.filter((p) => p.state === 'firm').length /
      Math.max(1, pots.filter((p) => p.state !== 'cracked').length),
    best = pots.find((p) => p.state === 'firm') || pots.find((p) => p.state === 'set')
  if (!best) return { strength: Math.max(0.3, beej.strength - 0.22), line: 0, broke: true }
  return {
    strength: +Math.min(1, beej.strength * 0.7 + (0.55 + 0.5 * firm) * 0.3).toFixed(2),
    line: beej.line + 1,
  }
}
