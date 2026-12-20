import { type World, hash, vn } from './world'
import { RESCUE, LAND } from '../tuning'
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
  const pads = world.front.sites.filter((p) => Math.hypot(p.x - ox - 32, p.z - oz - 32) < 100)
  const H_ = (x: number, z: number, s = at(x, z)) => world.ground(x, z, s, pads[0] ?? null)
  const props: Prop[] = []
  function put(name: string, x: number, z: number, ry: number, s = 1, y: number | null = null) {
    if (world.clearings.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < RESCUE.clearM ** 2)) return
    if (pads.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 36 ** 2)) return
    if (/house|town_block/.test(name) && world.near(x, z, 220)?.kind === 'post') return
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
        if ((a + b) % 2 && s < -5) {
          let k =
            r2 < 0.4 ? 'town_block_a' : r2 < 0.58 ? 'town_block_b' : r2 < 0.84 ? 'town_block_c' : 'house_tin'
          put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2 + 0, 0.95)
        } else if (r < 0.25) put('mango_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 1 || B === 10) {
        if (D > 0 && r < 0.74 && s < -6) {
          const p_ = hash(Math.floor(a / 2), Math.floor(b / 3), 21) * 0.6 + vn(X * 0.011, Z * 0.011) * 0.4,
            mix = { winter: 'eebdabc', summer: 'cabaeba', monsoon: 'ddadbda', autumn: 'aabaacb' }[
              world.season
            ]
          put('field_' + mix[Math.min(6, Math.floor(p_ * 7))], x, z, 0, 1, H_(x, z) + 0.02)
        } else if (r < 0.83) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (
        ['tea', 'foothill', 'hills'].includes(world.front.kind) &&
        (B === 2 || B === 3) &&
        vn(X * 0.012 + 3, Z * 0.012) > 0.36
      ) {
        if (r < 0.86) put('tea_rows', x, z, 0.35, 0.95, H_(x, z) - 0.1)
        else if (r < 0.95) put('rain_tree', X, Z, ry, sc)
        continue
      }
      if (B === 2 && r2 < 0.07 && s < -8) {
        put('pond', X, Z, ry, sc)
        continue
      }
      if (B === 2) {
        if (r < 0.13)
          put(r2 < 0.6 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4, 1)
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

// Use the same placements at both detail levels, including the neighbouring
// tile when a rotor overlaps the edge. Keep only a small working set.
type GroundCache = {
  clearings: World['clearings']
  season: World['season']
  front: World['front']
  tiles: Map<number, Prop[]>
}
const caches = new WeakMap<World, GroundCache>()
const soft = /^(field_|kash_reeds|paddy_flooded)/
const structure = /house|town_block|pond/
export function obstruction(w: World, x: number, z: number, radius: number) {
  let c = caches.get(w)
  if (!c || c.front !== w.front || c.season !== w.season || c.clearings !== w.clearings) {
    c = { tiles: new Map(), front: w.front, season: w.season, clearings: w.clearings }
    caches.set(w, c)
  }
  const reach = radius + LAND.neighbourM
  for (let a = (x - reach) >> 6; a <= (x + reach) >> 6; a++)
    for (let b = (z - reach) >> 6; b <= (z + reach) >> 6; b++) {
      const key = a + b * 2048
      let props = c.tiles.get(key)
      if (!props) {
        props = scatterTile(w, a * tileM, b * tileM).filter((p) => !soft.test(p.name))
        if (c.tiles.size >= 32) c.tiles.delete(c.tiles.keys().next().value!)
        c.tiles.set(key, props)
      }
      for (const p of props) {
        const building = structure.test(p.name)
        const r = radius + p.s * (building ? LAND.structureM : LAND.treeM)
        if ((x - p.x) ** 2 + (z - p.z) ** 2 < r * r)
          return building ? 'Building or pond' : p.name === 'tea_rows' ? 'Tea bushes' : 'Trees'
      }
    }
  return ''
}
