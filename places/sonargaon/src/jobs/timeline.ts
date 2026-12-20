import type { History, Site, Plot, Deed } from './types'
// The town through time. Pure: the same deeds and causes always give the same town. Nothing here is stored, so a change in 1586 shows up in 2071 the moment it is made.
import { hash } from './rng.js'
import { BASELINE, BOOKS, CAUSES, ERAS, FIRST_PRICE, HOME, LAND, MOTIFS, RIVER_TAKES } from '../tuning.js'
export const PULLS = ['trade', 'craft', 'learn', 'works', 'green']
const rnd = (...k: (number | string)[]) => {
  let h = hash(k.join('|'))
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
} // stirred once more, or neighbouring plots come out alike
const way = (sites: Site[], a: number, b: number) =>
  a === b ? 0 : Math.hypot(sites[a].x - sites[b].x, sites[a].z - sites[b].z)
export const booksAfter = (year: number, until = ERAS[HOME].year) =>
  BOOKS.filter((b) => b > year && b <= until).length
/** Papers a deed still needs to stand all the way to the last stop. */
export const papersMissing = (deed: Deed) => Math.max(0, booksAfter(ERAS[deed.era].year) - deed.paper)
/** The book year that breaks this deed, or 0 if it stands. */
export function breaksAt(deed: Deed) {
  const b = BOOKS.filter((y) => y > ERAS[deed.era].year)
  return b[deed.paper] || 0
}

/** Motifs alive at a year: [{ key, plots, since }]. Needs every cause in place and within reach of the first. */
export function motifsAt(sites: Site[], run: History, year: number) {
  const c = run.causes.filter((q) => ERAS[q.era].year < year),
    out = []
  for (const [key, m] of Object.entries(MOTIFS)) {
    const done = new Set()
    for (const first of c.filter((q) => q.kind === m.need[0])) {
      const set = m.need.map(
        (k) => c.filter((q) => q.kind === k && way(sites, q.plot, first.plot) <= LAND.reach)[0],
      )
      if (set.some((q) => !q)) continue
      const area = sites[first.plot].area
      if (done.has(area)) continue
      done.add(area)
      out.push({
        key,
        area,
        plots: set.map((q) => q.plot),
        at: first.plot,
        since: Math.max(...set.map((q) => ERAS[q.era].year)),
      })
    }
  }
  return out
}
const seen = new Map()
/** Every plot at one stop. state: wild (nobody you know), mine, disputed, river. Remembers the last answers, so call it as often as you like. Treat the result as read only. */
export function townAt(sites: Site[], run: History, era: number): Plot[] {
  const key = `${run.seed}|${era}|${run.deeds.map((d) => d.plot + '.' + d.era + '.' + d.paper + '.' + (d.soldAt ?? ''))}|${run.causes.map((c) => c.plot + c.kind + c.era)}`,
    hit = seen.get(key)
  if (hit && hit.sites === sites) return hit.town
  const town = look(sites, run, era)
  if (seen.size > 40) seen.delete(seen.keys().next().value)
  seen.set(key, { sites, town })
  return town
}
function look(sites: Site[], run: History, era: number): Plot[] {
  const year = ERAS[era].year,
    plots = sites.filter((s) => s.kind === 'plot'),
    motifs = motifsAt(sites, run, year),
    causes = run.causes.filter((c) => ERAS[c.era].year < year || c.era === era)
  return plots.map((s) => {
    const P = Object.fromEntries(PULLS.map((k) => [k, 0]))
    for (const [k, v] of Object.entries(BASELINE[s.area]))
      P[k] += v[era] * (0.75 + 0.5 * rnd(run.seed, 'b', s.id, k))
    const add = (pull: Record<string, number>, w: number) => {
      for (const k in pull) P[k] += pull[k] * w
    }
    for (const c of causes) {
      const d = way(sites, c.plot, s.id),
        C = CAUSES[c.kind]
      if (d > LAND.reach) continue
      add(
        C.pull,
        (d === 0 ? 1 : LAND.near * (1 - d / LAND.reach)) * (1 - Math.exp(-(year - ERAS[c.era].year) / C.tau)),
      )
    }
    for (const m of motifs) {
      const d = way(sites, m.at, s.id)
      if (d <= LAND.reach)
        add(MOTIFS[m.key].pull, (m.plots.includes(s.id) ? 1 : 0.5) * (1 - Math.exp(-(year - m.since) / 60)))
    }
    const sum = PULLS.reduce((a, k) => a + P[k], 0),
      lead = PULLS.reduce((a, k) => (P[k] > P[a] ? k : a), 'trade'),
      level = sum < 0.8 ? 0 : sum < 1.9 ? 1 : sum < 3.6 ? 2 : 3
    const fails = (d: Deed) => Number(!!breaksAt(d) && breaksAt(d) <= year),
      deed = run.deeds
        .filter((d) => d.plot === s.id && d.era <= era && (d.soldAt ?? Infinity) > era)
        .sort((a, b) => fails(a) - fails(b) || b.era - a.era)[0],
      safe = run.causes.some(
        (c) =>
          c.kind === 'bandh' &&
          c.era <= era &&
          ERAS[c.era].year < RIVER_TAKES &&
          way(sites, c.plot, s.id) <= CAUSES.bandh.holds!,
      )
    const river = s.bank && year >= RIVER_TAKES && !safe,
      broke = deed && fails(deed),
      mineHere = run.deeds.filter(
        (d) =>
          d.plot !== s.id && d.era <= era && (d.soldAt ?? Infinity) > era && sites[d.plot].area === s.area,
      ).length
    const price = river
      ? 0
      : ERAS[era].base *
        FIRST_PRICE[s.area] *
        (1 + LAND.pull * sum) *
        (deed ? 1 + LAND.area * Math.min(6, mineHere) * 0.5 : 1)
    return {
      id: s.id,
      use:
        level === 0
          ? 'field'
          : level === 1 && lead !== 'green'
            ? lead === 'craft'
              ? 'craft'
              : 'home'
            : lead,
      level,
      sum: +sum.toFixed(2),
      P,
      price: nice(price),
      state: river ? 'river' : !deed ? 'wild' : broke ? 'disputed' : 'mine',
      deed: deed || null,
      causes: causes
        .filter((c) => c.plot === s.id)
        .map((c) => ({ kind: c.kind, age: year - ERAS[c.era].year })),
      motif: motifs.find((m) => m.plots.includes(s.id))?.key || null,
    }
  })
}
/** Two or three clean digits: 2,860,000 not 2,861,417. */
export const nice = (v: number) => {
  if (v <= 0) return 0
  const q = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2)
  return Math.round(v / q) * q
}
export const rentOf = (p: Plot) => (p.state === 'mine' ? nice(p.price * LAND.rent) : 0)
export const worthAt = (town: Plot[]) =>
  town.reduce(
    (a, p) => a + (p.state === 'mine' ? p.price : p.state === 'disputed' ? p.price * LAND.disputed : 0),
    0,
  )
/** Is this plot on the market on this visit, and for how much. */
export function askFor(run: History, era: number, p: Plot) {
  if (p.state !== 'wild') return 0
  const k = [run.seed, 'ask', era, run.clocks[era], p.id]
  return rnd(...k) < LAND.forSale
    ? nice(
        p.price *
          (LAND.askLo + (LAND.askHi - LAND.askLo) * rnd(...k, 2)) *
          (1 + LAND.greed * run.deeds.filter((d) => d.era <= era && (d.soldAt ?? Infinity) > era).length),
      )
    : 0
}
/** What one change did, for the cards of the ride forward. Compares two towns at the same stop, biggest first. */
export function ripple(before: Plot[], after: Plot[]) {
  return after
    .map((b, i) => ({ id: b.id, from: before[i], to: b, gain: b.price - before[i].price }))
    .filter(
      (r) => r.gain || r.from.use !== r.to.use || r.from.level !== r.to.level || r.from.state !== r.to.state,
    )
    .sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
}
/** The same seed with nothing done to it: the town that would have been. */
export const untouched = <T extends History>(run: T): T => ({ ...run, deeds: [], causes: [] })
/** Share of a neighbour's lot that is built at a stop, 0 to 1. Compare with lot rank / 255. pull: the sum of the nearest plot, so streets fill in around what you did. */
export const lotFill = (era: number, density: number, pull: number) =>
  Math.min(
    0.97,
    [0.1, 0.16, 0.3, 0.42, 0.72, 0.6][era] * (0.35 + density * 1.3) + 0.07 * Math.max(0, pull - 1.2),
  )
