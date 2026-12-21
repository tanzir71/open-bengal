import type { Pot } from '../jobs/bhar'
import * as K from '../jobs/karai'
import { act } from '../jobs/run'
import { incubation } from '../jobs/setting'
import type { Day, Kind, Plan, Run } from '../jobs/types'
import { KARAI, KIND, NIGHT } from '../tuning'
import type { Pop } from './street'
export const kinds: Kind[] = ['shada', 'lal', 'tok']
export function batch(r: Run, d: Day, plan: Plan) {
  act.choose(r, plan)
  const max = Math.min(d.milk.supply, KARAI.perChula * (r.own.includes('chula') ? 2 : 1))
  const pick = kinds.slice().sort((a, b) => plan.batch.kinds[b] - plan.batch.kinds[a])
  const wraps = [0, 1, 2].concat(r.own.includes('sacks') ? [3] : [])
  if (plan.order) {
    plan.batch.mix = { [plan.order.size]: 1 }
    plan.batch.litres = max
  }
  const two = plan.batch.litres > KARAI.perChula && r.own.includes('chula')
  return {
    max,
    litres: Math.min(max, two ? 2 * KARAI.perChula : KARAI.perChula, plan.batch.litres),
    kinds: two ? [pick[0], plan.order ? pick[0] : pick[1]] : pick.slice(0, 1),
    mix: plan.batch.mix,
    wrap: wraps.sort(
      (a, b) => Math.abs(incubation(d, a) - NIGHT.idealC) - Math.abs(incubation(d, b) - NIGHT.idealC),
    )[0],
    pans: [] as K.Karai[],
    sel: 0,
    clock: NIGHT.startMin,
    keep: true,
    reserve: [] as Pot[],
    refuse: false,
  }
}
export type Night = ReturnType<typeof batch>
export function light(n: Night, r: Run, d: Day) {
  const milk = act.milk(r, d, n.litres, { refuseWatered: n.refuse })
  n.pans = n.kinds.map((kind, id) =>
    K.newKarai({ kind, litres: milk / n.kinds.length, id, seed: r.seed + ':' + r.day }),
  )
}
export const ready = (k: K.Karai) =>
  k.phase === 'reduce'
    ? k.left <= KIND[k.kind].reduce[1]
    : k.phase === 'shade'
      ? k.colour >= (KIND[k.kind].colour ? 0.85 : 0.05)
      : false
export function cook(n: Night, a: string, pop: Pop) {
  if (a === 'tab' || a === '1' || a === '2') {
    n.sel = (a === 'tab' ? n.sel + 1 : +a - 1) % n.pans.length
    return
  }
  if (a.startsWith('pan-')) {
    n.sel = +a.slice(4)
    a = ' '
  }
  let k = n.pans[n.sel]
  if (a === 'f') K.setHeat(k, (k.heat + 1) % 3)
  if (a === 'e') {
    if (k.phase === 'shade') {
      K.stopShade(k)
      k.events.length = 0
      pop('Off the fire · Cool to 40–46°C')
    } else if (k.phase === 'reduce') {
      const t = K.takeOff(k)!
      if (!KIND[k.kind].sugar) k.events.length = 0
      pop(t.inBand ? 'Right thickness' : t.thick < 0 ? 'Still thin' : 'Very thick')
    }
  }
  if (a === 'b' && k.phase === 'cool') {
    K.addBeej(k)
    pop('Beej at ' + k.beej + '°C')
  }
  if (a === ' ') {
    let left = Infinity
    for (const p of n.pans) {
      const u = K.urgent(p)
      if (u && u.left < left) {
        k = p
        left = u.left
      }
    }
    const u = K.urgent(k)
    if (!u) {
      if (ready(k)) cook(n, 'e', pop)
      else {
        K.stir(k)
        if (k.phase === 'reduce') pop('Stirred')
      }
      return
    }
    if (u.what === 'beej') {
      K.addBeej(k)
      pop('Beej at ' + k.beej + '°C')
    } else {
      const hit = K.press(k, u.id)
      if (hit) pop(hit.mark === 'perfect' ? 'Perfect' : hit.mark === 'late' ? 'Late' : 'Good')
    }
  }
}
const reports: Record<string, string> = {
  over: 'Boiled over',
  caught: 'The bottom caught',
  skin: 'The skin caught',
  thick: 'Too thick · Press E',
  cold: 'Too cold for the beej',
  hollow: 'The tops sank',
}
export function tickNight(n: Night, r: Run, fan: boolean, dt: number, pop: Pop) {
  n.clock += dt * NIGHT.minutesPerS
  for (const p of n.pans) {
    const events = K.tick(p, dt, { fan: p.id === n.sel ? fan : r.helper || !!r.next?.lend })
    for (const e of events) {
      // The reference enters pour automatically on a missed window. Supply the missing count.
      if (e.what === 'cold') p.pots = Math.max(1, Math.round(K.potsFrom(p)))
      if (reports[e.what]) pop(reports[e.what])
    }
  }
  return n.pans.every((k) => k.phase === 'done')
}
export function cover(n: Night, r: Run, d: Day) {
  act.cook(r, d, n.pans.map(K.result), { mix: n.mix, wrap: n.wrap })
}
