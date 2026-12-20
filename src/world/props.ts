// What stands on the land, from a hash of the place it stands on. From places/sky/src/world/props.ts.
// Changed: no helipads, no clearings, tea by place instead of by front, and ROAD, which keeps the road clear and in sight.
import { type World, hash, vn } from './world'
import { TRAVEL as T } from '../road/tuning'
import { country } from '../life/roles'
// Tea country: Moulvibazar, Habiganj and Sylhet
const [teaW, teaN] = country(91.3, 25.2),
  [teaE, teaS] = country(92.5, 24.1)
export const tileM = 64
export type Prop = { name: string; x: number; y: number; z: number; ry: number; s: number }
export function scatterTile(world: World, ox: number, oz: number) {
  const monsoon = world.season === 'monsoon',
    at = (x: number, z: number) => world.shore(x, z)
  const cellAt = (x: number, z: number) => {
    const X = x + (vn(x * 0.07 + 5, z * 0.07) - 0.5) * 14,
      Z = z + (vn(x * 0.07, z * 0.07 + 5) - 0.5) * 14
    return [X, Z]
  }
  const biomeAt = (x: number, z: number) => {
    const [X, Z] = cellAt(x, z)
    if (world.cell(X, Z, 0) <= 128) return world.cell(X, Z, 2) || 2
    for (let d = 8; d < 40; d += 8)
      for (const [a, b] of [
        [d, 0],
        [0, d],
        [-d, 0],
        [0, -d],
      ])
        if (world.cell(x + a, z + b, 0) <= 128) return world.cell(x + a, z + b, 2) || 2
    return 2
  }
  const H_ = (x: number, z: number) => world.ground(x, z)
  const tea = ox > teaW && ox < teaE && oz > teaN && oz < teaS
  const props: Prop[] = []
  function put(name: string, x: number, z: number, ry: number, s = 1, y: number | null = null) {
    if (world.yardDistance(x, z) < T.clearRadiusM) return
    const n = world.roads.near(x, z)
    if (n) {
      const [room, tall] = /block/.test(name)
        ? [T.blockSetbackM, 14]
        : /house/.test(name)
          ? [8, 5]
          : /^(field|paddy|tea|pond)/.test(name)
            ? [10, 0]
            : /reeds/.test(name)
              ? [3, 0]
              : [T.treeSetbackM, 7]
      if (n.d < n.r.half + room) return
      if (tall > 0 && tall < 14 && hash(Math.floor(x), Math.floor(z), 15) > T.canopyShare) return
      // The camera looks toward -x, -z. Nothing tall stands between it and the road.
      for (let d = 3; d < tall * 1.41 + 4; d += 5) {
        const m = world.roads.near(x - d * 0.707, z - d * 0.707)
        if (m && m.d < m.r.half + 1) return
      }
    }
    props.push({ name, x, y: y ?? H_(x, z), z, ry, s })
  }
  const ok = (x: number, z: number, r: number) => at(x, z) < -r
  for (let z = Math.ceil(oz / 7) * 7; z < oz + tileM; z += 7)
    for (let x = Math.ceil(ox / 7) * 7; x < ox + tileM; x += 7) {
      const a = (x / 7) | 0,
        b = (z / 7) | 0,
        r = hash(a, b, 9),
        r2 = hash(a, b, 10),
        X = x + (hash(a, b, 11) - 0.5) * 4,
        Z = z + (hash(a, b, 12) - 0.5) * 4,
        s = at(X, Z),
        B = s > -0.2 ? 0 : biomeAt(X, Z),
        D = 1
      if (!B) {
        if (monsoon && s < 9 && s > 2 && world.cell(X, Z, 2) === 10 && vn(X * 0.05, Z * 0.05) > 0.42)
          put('paddy_flooded', X, Z, r2 < 0.5 ? 0 : 1.57, 0.9, 0)
        continue
      }
      const ry = r2 * 6.283,
        sc = 0.85 + hash(a, b, 13) * 0.35
      if (B === 4 && ok(X, Z, 0.2)) {
        if (s > -5 && r < 0.5) put('golpata_nypa', X, Z, ry, sc)
        else if (r < 0.93) put(r2 < 0.6 ? 'sundari_mangrove' : 'keora_mangrove', X, Z, ry, sc * 1.15)
        if (r2 < 0.55) put('sundari_mangrove', X + 3, Z + 2.4, ry + 1, sc, null)
        continue
      }
      if (!ok(X, Z, 2.6)) {
        if (s < -0.6 && r < 0.16 && B !== 8) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (B === 8) {
        if (!ok(X, Z, 5)) continue
        if ((a + b) % 2 && s < -5 && hash(a, b, 14) < T.blockShare) {
          let k = r2 < 0.4 ? 'town_block_a' : r2 < 0.58 ? 'town_block_b' : r2 < 0.84 ? 'town_block_c' : 'house_tin'
          put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2, T.blockScale)
        } else if (r < 0.25) put('mango_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 1 || B === 10) {
        if (D > 0 && r < 0.74 && s < -6) {
          const p_ = hash(Math.floor(a / 2), Math.floor(b / 3), 21) * 0.6 + vn(X * 0.011, Z * 0.011) * 0.4,
            mix = { winter: 'eebdabc', summer: 'cabaeba', monsoon: 'ddadbda', autumn: 'aabaacb' }[world.season]
          put('field_' + mix[Math.min(6, Math.floor(p_ * 7))], x, z, 0, 1, H_(x, z) + 0.02)
        } else if (r < 0.83) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (tea && (B === 2 || B === 3) && vn(X * 0.012 + 3, Z * 0.012) > 0.36) {
        if (r < T.teaPlotShare) put('tea_rows', x, z, 0.35, T.teaPlotScale, H_(x, z) - 0.1)
        else if (r > 0.91) put('rain_tree', X, Z, ry, sc)
        continue
      }
      if (B === 2 && r2 < 0.07 && s < -8) {
        put('pond', X, Z, ry, sc)
        continue
      }
      if (B === 2) {
        if (r < 0.13) put(r2 < 0.6 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4, 1)
        else if (r < 0.42) put('mango_tree', X, Z, ry, sc)
        else if (r < 0.6) put('rain_tree', X, Z, ry, sc * 1.15)
        else if (r < 0.8) put('coconut_palm', X, Z, ry, sc * 1.05)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        else if (r < 0.95) put('date_palm', X, Z, ry, sc)
        continue
      }
      if (B === 3) {
        if (vn(X * 0.02 + 7, Z * 0.02) < 0.26) {
          if (r < 0.3) put('kash_reeds', X, Z, ry, sc * 1.3)
          else if (r < 0.38) put('banana_clump', X, Z, ry, sc)
          else if (r < 0.42) put('house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4, 1)
          continue
        }
        if (r < 0.16) {
          put('bamboo_grove', X, Z, ry, sc)
          continue
        }
        if (r < 0.62) {
          put(r2 < 0.5 ? 'far_hill_a' : 'far_hill_b', X, Z, ry, sc * 1.1)
          continue
        }
        if (r < 0.8) put(r2 < 0.5 ? 'rain_tree' : 'mango_tree', X, Z, ry, sc * 1.2)
        continue
      }
      if (B === 6 || B === 9) {
        if (r < 0.22) put('kash_reeds', X, Z, ry, sc * 1.1)
        else if (B === 9 && r < 0.4) put('coconut_palm', X, Z, ry, sc)
        continue
      }
      if (B === 5 || B === 7) {
        if (r < 0.5) put('kash_reeds', X, Z, ry, sc)
        else if (r < 0.56) put('rain_tree', X, Z, ry, sc)
      }
    }

  return props
}
