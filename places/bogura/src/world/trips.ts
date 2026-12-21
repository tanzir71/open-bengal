import { FAR } from '../jobs/generator'
import { outskirts } from '../render/terrain.js'
import { World } from './index'
export const sites: Record<string, [number, number, [string, number, number, number?][]]> = {
  highway: [
    12,
    0,
    [
      ['highway_stop', 6, -8, 270],
      ['bus_red', -7, -3],
      ['bus_blue', -7, 14],
      ['rival', 4, 7],
      ['bhar_loaded', 4, 8, 90],
      ['doi_shop', 18, 12, 270],
      ['tea_stall', 18, -4, 270],
    ],
  ],
  mela: [
    -14,
    2,
    [
      ['brick_mound', -24, -16, 20],
      ['mela_stall', -6, -9, 90],
      ['mela_stall', -6, 9, 90],
      ['mela_stall', -20, -12],
      ['mela_stall', -22, 10, 180],
      ['tea_stall', -12, 16, 180],
      ['cow', -26, 2, 40],
    ],
  ],
  village: [
    8,
    0,
    [
      ['wedding_house', 12, -2, 270],
      ['host', 4.5, 1.5, 270],
      ['uncle', 6, 3, 250],
      ['aunty', 7, -1, 280],
      ['grandma', 9.5, 2.5, 260],
      ['parcel_basket', 3.2, -1.4],
      ['banana_clump', -6, -6],
      ['palm', -8, 8],
      ['cow', -10, -14, 20],
      ['goat', 12, 12, 80],
      ['bamboo_clump', 14, -14],
    ],
  ],
}
export function destination(base: World, id: string, district: string): World {
  const far = FAR[id],
    [x, z] = sites[far.scene],
    grid = outskirts(far.scene)
  const pitch = { id: 0, x, z, face: 90, links: [], district, name: far.name }
  const town = {
    ...base.town,
    bridges: [],
    gates: [],
    rail: [],
    home: { x, z, pitch: 0 },
    pitches: [pitch],
    districts: [{ x, z, id: district, style: 'para', name: far.name, bn: far.bn }],
  }
  return { ...base, ...grid, town, lots: [], pitch: () => pitch }
}
