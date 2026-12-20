// What stands on the ground at each stop. Turns the timeline's answer into model names.
import { townAt, lotFill } from '../jobs/timeline.js'
import { hash, sites, lots, road, wet, roadClass } from './world.js'
const same = (a) => [a, a, a]
/** use -> stop -> [level 1, level 2, level 3] */
export const LOOKS = {
  home: [
    same('homestead'),
    ['homestead', 'homestead', 'sultan_house'],
    ['panam_one', 'panam_two', 'panam_three'],
    ['tin_home', 'tin_home', 'flats_small'],
    ['tin_home', 'flats_small', 'flats_tall'],
    ['water_home', 'water_home', 'green_tower'],
  ],
  craft: [
    same('weaver_shed'),
    same('weaver_shed'),
    ['weaver_shed', 'panam_blue', 'panam_two'],
    same('loom_shed_tin'),
    ['loom_shed_tin', 'craft_hall', 'craft_hall'],
    ['craft_hall', 'craft_hall', 'weave_tower'],
  ],
  trade: [
    same('haat_old'),
    ['haat_old', 'haat_old', 'sultan_house'],
    ['haat_old', 'panam_arcade', 'panam_arcade'],
    same('shop_row'),
    ['shop_row', 'market_new', 'market_new'],
    same('petal_market'),
  ],
  learn: [
    same('pathshala'),
    same('pathshala'),
    same('school_brick'),
    same('school_brick'),
    same('school_new'),
    ['school_new', 'school_new', 'green_tower'],
  ],
  works: [
    same('haat_old'),
    same('haat_old'),
    same('jute_godown'),
    same('mill_shed'),
    same('factory_new'),
    same('sky_works'),
  ],
  green: [
    same('banyan'),
    same('grove'),
    same('grove'),
    same('grove'),
    same('grove'),
    ['grove', 'grove', 'green_tower'],
  ],
}
/** A new cause shows itself for its first years. Later the plot grows into what it led to. */
const FRESH = {
  ghat: ['ghat_steps'],
  dighi: ['grove'],
  banyan: ['banyan'],
  looms: ['weaver_shed', 'weaver_shed', 'weaver_shed', 'loom_shed_tin'],
  haat: ['haat_old', 'haat_old', 'haat_old', 'shop_row'],
  school: ['pathshala', 'pathshala', 'school_brick', 'school_brick'],
  cotton: ['cotton_field'],
  bandh: ['embankment'],
}
const LANDMARK = {
  loom: ['loom_hut', 'loom_hut', 'loom_house', 'loom_house', 'loom_house', 'loom_house'],
  mosque: [0, ...Array(5).fill('goaldi_mosque')],
  sardar: [0, 0, ...Array(4).fill('sardar_bari')],
  haat: ['haat_old', 'haat_old', 'haat_old', 'shop_row', 'market_new', 'petal_market'],
  kachari: ['sultan_house', ...Array(5).fill('kachari')],
  school: [0, 0, 0, 'school_brick', 'school_new', 'school_new'],
}
export function plotLook(p, era) {
  const fresh = p.causes.filter((c) => FRESH[c.kind]).sort((a, b) => a.age - b.age)[0]
  if (p.state === 'river') return null
  if (fresh && fresh.age < 40) return FRESH[fresh.kind][Math.min(era, FRESH[fresh.kind].length - 1)]
  return p.use === 'field'
    ? p.causes.some((c) => c.kind === 'cotton')
      ? 'cotton_field'
      : 'field'
    : LOOKS[p.use][era][p.level - 1]
}
/** Everything standing inside a square: [{ name, x, z, ry, s, r, plot }]. r: how far it takes up the ground. */
export function standing(run, era, cx, cz, half) {
  const town = townAt(sites, run, era),
    out = [],
    inside = (x, z, m = 12) => Math.abs(x - cx) < half + m && Math.abs(z - cz) < half + m
  for (const s of sites) {
    if (!inside(s.x, s.z)) continue
    if (s.kind === 'plot') {
      const p = town[s.id],
        name = plotLook(p, era)
      if (name) out.push({ name, x: s.x, z: s.z, ry: s.ry, s: 1, r: name === 'field' ? 0 : 7, plot: p })
      else out.push({ name: null, x: s.x, z: s.z, plot: p, r: 0 })
    } else {
      const m = LANDMARK[s.kind]?.[era]
      if (m) out.push({ name: m, x: s.x, z: s.z, ry: s.ry, s: 1, r: 7 })
    }
  }
  const near = (x, z) => {
    let b = null,
      d = 1e9
    for (const s of sites)
      if (s.kind === 'plot') {
        const q = (s.x - x) ** 2 + (s.z - z) ** 2
        if (q < d) {
          d = q
          b = town[s.id]
        }
      }
    return d < 260 ** 2 ? b.sum : 0
  }
  for (const [x, z, ry, rank, d, low] of lots) {
    if (!inside(x, z)) continue
    const lane = Math.hypot(x + 20, z * 1.6) < 190 && road(x, z) > -10.5,
      fill = Math.max(lane ? [0.2, 0.34, 0.95, 0.86, 0.82, 0.9][era] : 0, lotFill(era, d / 255, near(x, z)))
    if (rank / 255 > fill) continue
    const k = hash(Math.round(x), Math.round(z), 5)
    let name
    if (lane)
      name = [
        k < 0.4 ? 'weaver_shed_s' : 'house_thatch',
        k < 0.3 ? 'house_thatch' : k < 0.5 ? 'house_tin_old' : 'house_thatch',
        low ? 'panam_one' : ['panam_two', 'panam_blue', 'panam_one', 'panam_two'][(k * 4) | 0],
        low ? 'panam_ruin_one' : k < 0.6 ? 'panam_ruin_two' : 'panam_ruin_one',
        low ? 'panam_ruin_one' : k < 0.5 ? 'panam_ruin_two' : k < 0.8 ? 'panam_ruin_one' : 'panam_two',
        low ? 'panam_one' : ['panam_two', 'panam_blue', 'panam_one', 'panam_two'][(k * 4) | 0],
      ][era]
    else
      name = [
        'house_thatch',
        'house_thatch',
        k < 0.3 ? 'house_tin' : 'house_thatch',
        k < 0.62 ? 'house_tin' : 'house_thatch',
        low
          ? k < 0.7
            ? 'house_tin'
            : 'town_block_a'
          : k < 0.34
            ? 'house_tin'
            : k < 0.62
              ? 'town_block_a'
              : k < 0.86
                ? 'flats_small'
                : 'town_block_b',
        low ? 'house_tin' : k < 0.3 ? 'town_block_a' : k < 0.7 ? 'flats_small' : 'town_block_b',
      ][era]
    out.push({
      name: { weaver_shed_s: 'house_thatch', house_tin_old: 'house_thatch' }[name] || name,
      x,
      z,
      ry,
      s: 1,
      r: 4.6,
      lot: true,
      rank,
    })
  }
  return { town, things: out }
}
export const treeChance = [0.26, 0.24, 0.2, 0.17, 0.11, 0.2]
export { road, wet, roadClass }
