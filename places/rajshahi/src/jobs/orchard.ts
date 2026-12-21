// From reference/missions/orchard.js
// Your trees through one season. Pure: the game calls these at the start of each played day and when the player acts.
// A tree is { id, variety, young, crop (kg still on it), bagged (share of its fruit in bags), spot (share with hail spots), water (played days of moisture left), sprayed, trapped, picked }.
import { makeRng } from './rng.js'
import { VARIETY, ORCHARD, DAYS, FRUIT, KOTA } from '../tuning.js'
export type Tree = {
  id: string
  variety: string
  young: boolean
  crop: number
  bagged: number
  spot: number
  water: number
  sprayed: boolean
  trapped: boolean
  picked: number
  lastSpray?: number
}
export type Lot = {
  variety: string
  grade: string
  kg: number
  bagged: boolean
  soft: boolean
  early: boolean
  day: number
  permit?: boolean
}
export const variety = (v: string) => VARIETY[v as keyof typeof VARIETY]

/** Trees for a home, in the order of baganTrees() in the look reference: old block first, then young. */
export function plant(
  home: { old: (string | number)[][]; young: (string | number)[][] },
  seed: string,
  year: { yield: number },
) {
  const r = makeRng(`${seed}:plant`),
    trees: Tree[] = [],
    add = (list: (string | number)[][], young: boolean, block: string) => {
      let i = 0
      for (const [v, n] of list)
        for (let k = 0; k < Number(n); k++, i++) {
          const V = variety(String(v))
          trees.push({
            id: `${block}:${i}`,
            variety: String(v),
            young,
            crop: Math.round((young ? V.kgYoung : V.kgOld) * (0.8 + 0.4 * r.next()) * year.yield),
            bagged: 0,
            spot: 0,
            water: 0,
            sprayed: false,
            trapped: false,
            picked: 0,
          })
        }
    }
  add(home.old, false, 'old')
  add(home.young, true, 'young')
  return trees
}
/** What the day does to trees that were not cared for. Returns a note per thing that happened, for the morning card. Call once at the start of each played day. */
export function morning(
  run: { seed: string; season: number; year: { heat: number } },
  trees: Tree[],
  dayIndex: number,
) {
  const D = DAYS[dayIndex],
    r = makeRng(`${run.seed}:${run.season}:morning:${dayIndex}`),
    notes = [],
    lost = { hopper: 0, heat: 0 }
  const hop = D.phase === 'bloom' || dayIndex === 2 ? ORCHARD.hopper.risk[Math.min(dayIndex, 2)] : 0
  for (const t of trees) {
    if (t.crop <= 0) continue
    if (hop && r.next() < hop) {
      const d = t.sprayed ? 0 : t.trapped ? ORCHARD.hopper.dropTrapped : ORCHARD.hopper.dropUnsprayed
      lost.hopper += t.crop * d
      t.crop *= 1 - d
    }
    if (D.phase === 'set' || dayIndex === 6) {
      if (t.water > 0) t.water -= 1
      else if (r.next() < 0.5 * run.year.heat) {
        const d = ORCHARD.heat.dropDry * Math.min(1.5, run.year.heat)
        lost.heat += t.crop * d
        t.crop *= 1 - d
      }
    }
    t.sprayed = false
  }
  if (lost.hopper > 1) notes.push({ k: 'hopper', kg: Math.round(lost.hopper) })
  if (lost.heat > 1) notes.push({ k: 'heat', kg: Math.round(lost.heat) })
  return notes
}
/** A nor'wester. Unbagged fruit drops and spots. Returns kg on the ground, which can be gathered for pulp before it rots. */
export function storm(run: unknown, trees: Tree[], strength = 1) {
  let down = 0
  for (const t of trees) {
    if (t.crop <= 0) continue
    const d = (t.young ? ORCHARD.storm.dropYoung : ORCHARD.storm.dropOld) * strength,
      open = 1 - t.bagged * ORCHARD.storm.bagSaves,
      kg = t.crop * d * open
    down += kg
    t.crop -= kg
    t.spot = Math.min(1, t.spot + ORCHARD.storm.hailSpot * strength * (1 - t.bagged))
  }
  return Math.round(down)
}
export const spray = (t: Tree, dayIndex: number) => {
  t.sprayed = true
  return dayIndex === 1 ? ORCHARD.hopper.sprayInBloom : 0
} // the share of set lost to dead bees
export const trap = (t: Tree) => {
  t.trapped = true
}
export const water = (t: Tree) => {
  t.water = ORCHARD.heat.moistureDays
}
/** Bag a share of the tree. Bags cost money and time; a tree takes about 90 (old) or 26 (young). */
export const bag = (t: Tree, share = 1) => {
  const before = t.bagged
  t.bagged = Math.min(1, t.bagged + share)
  return Math.round((t.bagged - before) * ORCHARD.bag.perTree[t.young ? 1 : 0])
}
/** Can this tree be picked today without breaking the calendar? `permit` is the upazila's early-pick note, given when a storm is forecast. */
export const ready = (t: Tree, dayIndex: number, permit = false) =>
  t.crop > 0 && (dayIndex >= variety(t.variety).from || (permit && dayIndex >= variety(t.variety).from - 1))
/** Pick a tree. hands: share of pulls made in the good moment (0..1). sheet: someone holds a sheet under the tree. Returns lots by grade. */
export function pick(t: Tree, dayIndex: number, hands: number, sheet = false, kg = t.crop) {
  kg = Math.min(kg, t.crop)
  t.crop -= kg
  t.picked += kg
  const miss = (1 - hands) * (sheet ? 1 - KOTA.sheetSaves : 1) * KOTA.dropBruise,
    clean = 1 - t.spot * 0.8
  const A = kg * FRUIT.gradeA * clean * (1 - miss),
    C = kg * (FRUIT.gradeC + miss * FRUIT.bruiseToC),
    B = Math.max(0, kg - A - C),
    early = dayIndex < variety(t.variety).from
  return ['A', 'B', 'C']
    .map((g, i) => ({
      variety: t.variety,
      grade: g,
      kg: Math.round([A, B, C][i] * 10) / 10,
      bagged: g !== 'C' && t.bagged > 0.5,
      soft: false,
      early,
      day: dayIndex,
    }))
    .filter((l) => l.kg > 0)
}
/** Ripening between played days. Lots picked more than ripeD days back go soft; soft lots that wait again become C. */
export function ripen(lots: Lot[], dayIndex: number, daysBetween: number) {
  for (const l of lots) {
    const age = daysBetween
    if (l.soft && age > 2) {
      l.grade = 'C'
    } else if (age >= variety(l.variety).ripeD) l.soft = true
  }
  return lots.filter((l) => l.kg > 0)
}
