import { cellObject } from '../sim/offshore'
import { makeWorld, hash, step, noise, type World, type Home } from '../rules/world'

export type Prop = [string, number, number, number, number, number]
export type Tile = ReturnType<typeof tile>
export function tile(ox: number, oz: number, world: World) {
  const field = new Float32Array(65 * 65 * 4),
    props: Prop[] = []
  const at = world.edge,
    ground = (x: number, z: number) => 0.02 + 1.17 * step(1.6, 14, -at(x, z)) + 0.5 * step(16, 40, -at(x, z))
  let land = false
  for (let j = 0, i = 0; j <= 64; j++)
    for (let k = 0; k <= 64; k++) {
      const x = ox + k * 2,
        z = oz + j * 2,
        [a, b] = world.field(x, z)
      const near = Math.min(a, b - 30) < 14
      if (near) land = true
      field[i++] = a
      field[i++] = b
      field[i++] = Math.max(0, world.coast(x, z))
      field[i++] = near
        ? ['water', 'sand', 'forest', 'mangrove', 'grass', 'town', 'village', 'field'].indexOf(
            world.ground(x, z),
          )
        : 0
    }
  const put = (k: string, x: number, z: number, ry = 0, s = 1, y = ground(x, z)) =>
      props.push([k, x, z, ry, s, y]),
    free = (_x: number, _z: number) => true,
    hides = (x: number, z: number, h: number) => {
      for (let d = 4; d < h * 1.41; d += 4) if (at(x - d * 0.707, z - d * 0.707) > 1) return true
      return false
    }
  if (land) {
    for (let z = oz + 3.2; z < oz + 128; z += 6.4)
      for (let x = ox + 3.2; x < ox + 128; x += 6.4) {
        const a = Math.floor(x / 6.4),
          b = Math.floor(z / 6.4),
          r = hash(a, b, 9),
          r2 = hash(a, b, 10),
          X = x + (hash(a, b, 11) - 0.5) * 4.4,
          Z = z + (hash(a, b, 12) - 0.5) * 4.4,
          s = at(X, Z)
        if (s > -7 || !free(X, Z)) {
          if (s < -2.5 && s > -7 && r < 0.05 && free(X, Z)) put('egret', X, Z, r2 * 6.28, 1.1)
          continue
        }
        const k = world.ground(X, Z),
          ry = r2 * 6.283,
          sc = 0.85 + hash(a, b, 13) * 0.35
        if (k === 'sand') {
          if (r < 0.05) put('kash_reeds', X, Z, ry, sc * 0.8)
          else if (r > 0.985) put('drift_log', X, Z, ry, 0.8)
        } else if (k === 'forest') {
          if (hides(X, Z, 8)) {
            if (r < 0.5) put('kash_reeds', X, Z, ry, sc)
          } else if (r < 0.66) put(r2 < 0.7 ? 'jhau_casuarina' : 'jhau_young', X, Z, ry, sc * 1.05)
        } else if (k === 'mangrove') {
          if (s > -14 && r < 0.5) put('golpata_nypa', X, Z, ry, sc)
          else if (!hides(X, Z, 6) && r < 0.93)
            put(r2 < 0.55 ? 'sundari_mangrove' : 'keora_mangrove', X, Z, ry, sc * 1.15)
        } else if (k === 'grass') {
          if (r < 0.42) put('kash_reeds', X, Z, ry, sc * 1.1)
          else if (r < 0.47 && !hides(X, Z, 8)) put('jhau_young', X, Z, ry, sc)
        } else if (k === 'village' || k === 'town') {
          const h = k === 'town' ? 0.3 : 0.12
          if (r < h) {
            if (!hides(X, Z, 5))
              put(r2 < 0.7 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4, 0.95)
          } else if (hides(X, Z, 7)) {
            if (r < 0.6) put('banana_clump', X, Z, ry, sc * 0.9)
          } else if (r < h + 0.3) put('coconut_palm', X, Z, ry, sc * 1.05)
          else if (r < h + 0.48) put('mango_tree', X, Z, ry, sc)
          else if (r < h + 0.56) put('banana_clump', X, Z, ry, sc)
        } else if (r < 0.7) put('paddy_plot', x, z, 0, 0.84, ground(x, z) + 0.02)
        else if (r < 0.78 && !hides(X, Z, 8)) put('coconut_palm', X, Z, ry, sc)
      }
  }
  if (land) {
    const places = world.places(ox + 64, oz + 64, 180)
    for (const p of places) {
      if (!['beach', 'port'].includes(p.kind)) continue
      const port = p.kind === 'port'
      for (let j = -7; j <= 7; j++) {
        const x = p.x + j * 7
        for (let i = 0; i < 15; i++) {
          const z = p.z - i * 4
          if (at(x, z) > -14) continue
          if (x >= ox && x < ox + 128 && z >= oz && z < oz + 128 && !hides(x, z, 7)) {
            put(
              port
                ? j === 0
                  ? 'signal_mast'
                  : j % 3 === 0
                    ? 'arot_shed'
                    : j % 2
                      ? 'ice_barrow'
                      : 'fish_basket'
                : j % 3 === 0
                  ? 'drying_rack'
                  : j % 2
                    ? 'fish_basket'
                    : 'drying_platform',
              x,
              z,
              0.1,
            )
            if (j % 2 === 0) put('fisherman', x + 1, z + 2, 1.3)
          }
          break
        }
      }
    }
  }
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const a = ox / 16 + i,
        b = oz / 16 + j,
        { x, z, k, ry } = cellObject(a, b)
      if (at(x, z) < 5) continue
      put(k, x, z, ry, 1, k === 'gull' ? 4 + hash(a, b, 34) * 5 : 0)
    }
  return { ox, oz, field, props, land }
}
