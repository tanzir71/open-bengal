// Hash-stable placement from the look development scene. Work in cells around the camera.
import { hash, KIND } from './index'
/** Would something this tall, standing here, cover walkable ground? The camera looks toward -x, -z. */
const obscures = (world, x, z, h) => {
  for (let d = 2; d < h * 1.41; d += 2) if (world.open(x - d * 0.707, z - d * 0.707)) return true
  return false
}

export function scatter(world, cx, cz, R, add, lamps) {
  const hides = (x, z, h) => obscures(world, x, z, h),
    S = {},
    M = { night: true },
    town = world,
    clear = [],
    busy = (x, z, r) => clear.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + r),
    take = (x, z, r) => clear.push([x, z, r])
  const style = (x, z) =>
    S.place
      ? 'para'
      : town.town.districts.reduce((b, d) =>
          Math.hypot(d.x - x, d.z - z) < Math.hypot(b.x - x, b.z - z) ? d : b,
        ).style
  for (let z = Math.floor((cz - R) / 6) * 6; z < cz + R; z += 6)
    for (let x = Math.floor((cx - R) / 6) * 6; x < cx + R; x += 6) {
      const a = x / 6,
        b = z / 6,
        r = hash(a, b, 9),
        X = x + hash(a, b, 11) * 6,
        Z = z + hash(a, b, 12) * 6,
        kd = world.kindAt(X, Z),
        s = world.toKerb(X, Z)
      if (busy(X, Z, 2.5)) continue
      if (kd === KIND.grove && s < -7) {
        if (!hides(X, Z, 6))
          add(
            ['mango_tree', 'bamboo_clump', 'banana_clump', 'rain_tree', 'palm', 'mango_tree'][
              Math.floor(r * 6)
            ],
            X,
            Z,
            r * 6,
            0.85 + r * 0.3,
          )
        else if (r < 0.5) add('banana_clump', X, Z, r * 9, 0.8)
      } else if (kd === KIND.park && s < -7) {
        if (r < 0.22 && !hides(X, Z, 5.4) === !S.openPark)
          add(r < 0.08 ? 'krishnachura' : 'rain_tree', X, Z, r * 30, 0.8 + r)
        else if (r > 0.9) add('bush', X, Z, r * 9)
      } else if (
        kd === KIND.block &&
        s < -7 &&
        r < (style(X, Z) === 'para' ? 0.45 : 0.2) &&
        !hides(X, Z, 5) &&
        !(S.place ? false : town.lots.some((l) => Math.hypot(l.x - X, l.z - Z) < 6))
      )
        add(
          ['mango_tree', 'palm', 'banana_clump', 'bamboo_clump', 'rain_tree'][Math.floor(r * 5)],
          X,
          Z,
          r * 50,
          0.7 + r * 0.4,
        )
    }
  for (let z = Math.floor((cz - R) / 12) * 12; z < cz + R; z += 12)
    for (let x = Math.floor((cx - R) / 12) * 12; x < cx + R; x += 12) {
      const a = x / 12,
        b = z / 12
      let best = null
      for (let i = 0; i < 144; i++) {
        const X = x + (i % 12) + 0.5,
          Z = z + Math.floor(i / 12) + 0.5,
          s = world.toKerb(X, Z)
        if (s > -1.4 && s < -0.7 && world.kindAt(X, Z) === KIND.shoulder) {
          const d = hash(X | 0, Z | 0, 21)
          if (!best || d < best[2]) best = [X, Z, d]
        }
      }
      if (!best) continue
      const [X, Z] = best,
        [gx, gz] = world.intoRoad(X, Z),
        ry = Math.atan2(gx, gz),
        r = hash(a, b, 31)
      if (busy(X, Z, 1.5)) continue
      if (r < 0.4) {
        add('power_pole', X, Z, ry)
        take(X, Z, 1)
      } else if (r < 0.6) {
        add('lamp_post', X, Z, ry)
        lamps.push([X + gx * 1.6, Z + gz * 1.6, 8, 0.85])
        take(X, Z, 1)
      } else if (r < 0.7 && !hides(X, Z, 4)) {
        add('street_tree', X, Z, r * 40, 0.8)
        take(X, Z, 1.4)
      }
      const st = style(X, Z),
        STALLS = {
          bazar: ['veg_van', 'tea_stall', 'load_van', 'shop_row'],
          para: ['tea_stall', 'tube_well', 'cow', 'goat'],
          old: ['tea_stall', 'veg_van'],
          new: ['tea_stall', 'veg_van', 'motorbike'],
        }[st],
        m = STALLS[Math.floor(hash(a, b, 33) * STALLS.length)]
      for (const side of [4, -4]) {
        const x2 = X + gz * side - gx * 0.8,
          z2 = Z - gx * side - gz * 0.8,
          s2 = world.toKerb(x2, z2)
        if (
          hash(a, b, 34 + side) < (S.stalls ?? 0.6) &&
          s2 < -1.2 &&
          s2 > -3.4 &&
          !busy(x2, z2, 2) &&
          m !== 'shop_row'
        ) {
          add(m, x2, z2, ry + Math.PI + (m === 'veg_van' || m === 'motorbike' ? Math.PI / 2 : 0))
          take(x2, z2, 1.8)
          if (m === 'veg_van' || m === 'tea_stall')
            (S._v ||= []).push([x2 + gx * 0.9, z2 + gz * 0.9, ry + Math.PI])
          if (M.night) lamps.push([x2 - gx, z2 - gz, 5, 0.8])
        }
      }
    }

  for (const [x, z, ry] of S._v || []) add('uncle', x, z, ry)
}
