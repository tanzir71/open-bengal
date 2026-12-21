export interface Task {
  id: string
  kind: string
  x: number
  z: number
  need: number
  done: number
  onlyAfter?: number
  onlyBefore?: number
}
// The signal: a cyclone is coming and the port has a few hours to make itself safe. You cannot do it all; choose.
// Plain data. Tasks sit around the port; you go to one and hold it until it is done. Dock crew, once with you, can be sent to one.
import { makeRng } from '../jobs/rng'
import { STORM as K } from '../tuning'

/**
 * kind: stack (lower empties stacked over two high), crane (storm pins in), lighter (take it up above the bridge),
 * lines (let the last ship go on the high water: only then), shed (close the shed doors). x, z: game metres.
 * @typedef {{id:string, kind:string, x:number, z:number, need:number, done:number, by?:number, onlyAfter?:number, onlyBefore?:number}} Task
 */
export function newStorm({ seed, heat = 1, spots, highWaterS }: any) {
  const rng = makeRng('storm:' + seed),
    tasks: Task[] = []
  let n = 0
  const add = (kind: keyof typeof K.work, p: any, extra = {}) =>
    tasks.push({
      id: kind + ++n,
      kind,
      x: p.x,
      z: p.z,
      need: K.work[kind as keyof typeof K.work],
      done: 0,
      ...extra,
    })
  for (const p of rng.shuffle(spots.blocks).slice(0, rng.int(3, 3 + Math.floor(heat / 1.5)))) add('stack', p)
  for (const p of rng.shuffle(spots.cranes).slice(0, rng.int(2, 3))) add('crane', p)
  for (const p of rng.shuffle(spots.lighters).slice(0, rng.int(1, 2))) add('lighter', p)
  for (const p of rng.shuffle(spots.sheds).slice(0, rng.int(1, 2))) add('shed', p)
  const hw = highWaterS ?? Math.round(rng.range(150, 260))
  add('lines', rng.pick(spots.berths), { onlyAfter: hw - 40, onlyBefore: hw + 50 })
  const to4 = Math.round(rng.range(K.alert3To4S[0], K.alert3To4S[1])),
    land = Math.round(rng.range(K.landfallS[0], K.landfallS[1]) - heat * 12)
  return { v: 1, tasks, t: 0, alert: 3, to4, land, hw, crew: [], stats: { done: 0 }, over: false }
}
/** Alert 3 at the start, 4 later. Lighters and lines must be done before Alert 4; the rest before the storm comes in. */
const openFor = (s: any, task: any) =>
  task.kind === 'lighter'
    ? s.t < s.to4
    : task.kind === 'lines'
      ? s.t >= task.onlyAfter && s.t <= task.onlyBefore
      : s.t < s.land
/** Work on a task for dt seconds at rate. Returns true when it is finished. */
export function work(s: any, id: any, dt: number, rate = 1) {
  const t = s.tasks.find((q: any) => q.id === id)
  if (!t || t.done >= t.need || !openFor(s, t)) return false
  t.done = Math.min(t.need, t.done + dt * rate)
  if (t.done >= t.need) {
    t.by = s.t
    s.stats.done += 1
    return true
  }
  return false
}
export function advance(s: any, dt: number) {
  s.t += dt
  if (s.t >= s.to4) s.alert = 4
  if (s.t >= s.land) s.over = true
  return s
}
/** The share of the port made safe, by weight. 0.75 wins, 0.92 is a perfect night. */
export function secured(s: any) {
  const w = (t: any) => K.weight[t.kind as keyof typeof K.weight]
  const all = s.tasks.reduce((p: any, t: any) => p + w(t), 0)
  return s.tasks.reduce((p: any, t: any) => p + (t.done >= t.need ? w(t) : 0), 0) / all
}
export const result = (s: any) => Math.min(1, secured(s) / K.winShare)
export const isOpen = (s: any, t: any) => openFor(s, t)
