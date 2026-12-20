import type { World, Point } from './world'
import type { Sky } from './sky'
export type Camp = Point & {
  ry: number
  fire: boolean
  tarp: boolean
  cooked: boolean
  moored: string
  pitched: boolean
  found: boolean
  fixed: boolean
  walk: number
  morning: string[]
  at: string
}
type Report = { k: string; t: string; d: string; diesel?: number; tk?: number; shoal?: number }
// A night ashore. Pure. Where you pitch and what you bring decides how you wake. A bad night costs you things, never the run.
import { CAMP, GEAR, TIDE } from './tuning.js'
import { makeRng } from './rng.js'

/** Look at a spot before pitching. above: how far the next high water stays below your tarp, in metres. Under the margin is red. */
export function survey(world: World, sky: Sky, x: number, z: number, t: number) {
  const e = world.edge(x, z, 0),
    ground = world.ground(x, z),
    high = [0, 1, 2].reduce(
      (h, i) =>
        Math.max(
          h,
          (() => {
            let u = t,
              m = -9
            for (; u < t + 780; u += 15) m = Math.max(m, sky.tide(u))
            return m
          })(),
        ),
      -9,
    )
  const rise = (Math.max(0, -e) / TIDE.shoreShift) * 0.55,
    above = rise - high,
    f = sky.forecast(t, true),
    wind = sky.wind(t).to,
    trees = ground === 'forest' || ground === 'mangrove',
    lee = 1 - Math.min(1, world.exposure(x - Math.cos(wind) * 4, z - Math.sin(wind) * 4, wind)),
    cover = Math.min(1, (trees ? 0.6 : ground === 'grass' ? 0.25 : 0) + lee * 0.4)
  return {
    ground,
    above: +above.toFixed(2),
    dry: above > CAMP.tideMarginM,
    walk: Math.round(-e),
    cover: +cover.toFixed(2),
    wood: trees ? 'plenty' : ground === 'grass' ? 'some' : 'driftwood only',
    storm: f,
    ok: e < -2,
  }
}
/**
 * From pitching to getting up. kit: gear step. o: { tarp, fire, woodKg, cooked, moored: 'anchor' | 'rope' | 'both', from, to }
 * Returns rest gained and a short list of what happened, each with what it did, for the morning card.
 */
export function night(
  world: World,
  sky: Sky,
  seed: string,
  spot: Point,
  o: {
    from: number
    to: number
    kit?: number
    tarp: boolean
    fire: boolean
    cooked: boolean
    moored: string
    woodKg?: number
  },
) {
  const r = makeRng(`${seed}:camp:${Math.round(spot.x)}:${Math.round(spot.z)}:${sky.dayOf(o.from)}`),
    s = survey(world, sky, spot.x, spot.z, o.from),
    hours = (o.to - o.from) / 60,
    kit = GEAR.camp.steps[o.kit || 0],
    log: Report[] = []
  let storm = 0
  for (let t = o.from; t < o.to; t += 30) storm = Math.max(storm, sky.force(t) * (sky.now(t)?.level || 0))
  let rest = hours * CAMP.restPerH * kit.rest * (o.tarp ? 1 : 0.7) * (o.fire ? 1 : 0.8),
    fishLost = 0,
    hull = 0,
    boat = true,
    drift = 0
  if (!s.dry) {
    rest *= 0.45
    log.push({ k: 'tide', t: 'The tide came in under the tarp', d: 'You slept half as well' })
  }
  if (storm >= 1) {
    const soak = Math.max(0, storm * 0.28 - s.cover * 0.6 - (o.tarp ? 0.15 : 0))
    rest *= 1 - Math.min(0.6, soak)
    log.push(
      soak > 0.3
        ? { k: 'storm', t: 'Rain got in all night', d: 'Little rest. The wood is wet' }
        : { k: 'storm', t: 'The storm went over the trees', d: 'You stayed dry' },
    )
  }
  const hold = o.moored === 'both' ? 1 : o.moored === 'anchor' ? 0.8 : o.moored === 'rope' ? 0.7 : 0,
    pull = 0.25 + storm * 0.22 + sky.spring(o.from) * 0.1
  if (hold < 1 && r.chance(Math.max(0, pull - hold * 0.6) * 0.8)) {
    boat = false
    drift = Math.round(r.range(60, 400))
    log.push({
      k: 'boat',
      t: `The boat slipped its line and lies ${drift * 10} m off`,
      d: 'Wade or swim to it at low water',
    })
  }
  if (storm >= 2 && boat) {
    hull = +(storm * 0.02 * (1 - s.cover * 0.6)).toFixed(2)
    log.push({ k: 'hull', t: 'She bumped the sand all night', d: `Hull down ${Math.round(hull * 100)}%` })
  }
  if (!o.fire && r.chance(0.4)) {
    fishLost = +r.range(0.03, 0.12).toFixed(2)
    log.push({
      k: 'jackal',
      t: s.ground === 'sand' ? 'Crabs found the catch' : 'A jackal found the catch',
      d: `${Math.round(fishLost * 100)}% of it is gone`,
    })
  }
  if (o.cooked) {
    rest += 0.12
    log.push({ k: 'meal', t: 'Hot rice and fish', d: 'A good start' })
  }
  if (r.chance(0.3) && boat)
    log.push(
      r.pick([
        { k: 'find', t: 'A jerrycan on the tide line', d: 'Diesel up 5 litres', diesel: 5 },
        { k: 'find', t: 'A lost float and 20 m of good net', d: 'Worth Tk 400', tk: 400 },
        { k: 'birds', t: 'Birds working south of the char', d: 'A shoal is marked on the chart', shoal: 1 },
        { k: 'crabs', t: 'The sand is red with crabs', d: 'They go under when you stand up' },
      ]),
    )
  return {
    rest: +Math.min(1, rest).toFixed(2),
    boat,
    drift,
    hull,
    fishLost,
    log: log.slice(0, 4),
    woodKg: o.fire ? CAMP.woodKg : 0,
  }
}
