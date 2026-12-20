import { ground, hash, noise, edge, road, roadClass, roadTurn } from '../world/world.js'
import { treeChance } from '../world/town.js'
export function props(st, ox, oz, era, S, size = 128) {
  const list = {}
  const put = (nm, x, z, ry = 0, s = 1, y = null, rank = 0) =>
    (list[nm] ||= []).push([x, y ?? ground(x, z), z, ry, s, rank])
  for (const o of st.things) {
    if (o.x < ox || o.x >= ox + size || o.z < oz || o.z >= oz + size) continue
    if (o.name === 'field') {
      if (era < 4)
        for (const [a, b] of [
          [-4, -4],
          [4, -4],
          [-4, 4],
          [4, 4],
        ])
          put(
            'paddy_plot',
            o.x + a * Math.cos(o.ry) + b * Math.sin(o.ry),
            o.z - a * Math.sin(o.ry) + b * Math.cos(o.ry),
            o.ry,
            0.98,
          )
    } else if (o.name) put(o.name, o.x, o.z, o.ry, o.s, null, o.lot ? o.rank + 1 : 0)
    if (o.plot?.state === 'mine')
      put(
        'flag_yours',
        o.x + 8 * Math.sin(o.ry) + 7.4 * Math.cos(o.ry),
        o.z + 8 * Math.cos(o.ry) - 7.4 * Math.sin(o.ry),
        0.6,
      )
    if (o.plot?.state === 'disputed')
      put('sign_dispute', o.x + 8.6 * Math.sin(o.ry), o.z + 8.6 * Math.cos(o.ry), o.ry)
    if (S.sale?.includes(o.plot?.id))
      put('sign_sale', o.x + 8.6 * Math.sin(o.ry), o.z + 8.6 * Math.cos(o.ry), o.ry)
  }
  // the camera looks toward -x,-z, so anything tall just below a road on screen would hide it
  const hides = (x, z, h) => {
      for (let d = 2; d < h * 1.2; d += 3) if (road(x - d * 0.707, z - d * 0.707) > -1) return true
      return false
    },
    busy = (x, z, m) =>
      (S.put || []).some((a) => Math.hypot(a[1] - x, a[2] - z) < (a[0] === 'haat_old' ? 13 : 4)) ||
      st.things.some(
        (o) =>
          (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + m) ** 2 || (o.plot && Math.hypot(o.x - x, o.z - z) < 10.5),
      )
  for (let z = oz + 4; z < oz + size; z += 8)
    for (let x = ox + 4; x < ox + size; x += 8) {
      const a = Math.floor(x / 8),
        b = Math.floor(z / 8),
        r = hash(a, b, 9),
        X = x + (hash(a, b, 11) - 0.5) * 6,
        Z = z + (hash(a, b, 12) - 0.5) * 6,
        s = edge(X, Z),
        T = treeChance[era] * (0.5 + noise(X * 0.02, Z * 0.02))
      if (s > 0.3 && s < 2.6 && r < 0.22) {
        put('kash_reeds', X, Z, r * 40, 0.9 + r)
        continue
      }
      if (s < 3 || r > T || road(X, Z) > -3.2 || busy(X, Z, 2.6) || hides(X, Z, 5)) continue
      const k = hash(a, b, 14)
      put(
        k < 0.4
          ? 'mango_tree'
          : k < 0.62
            ? 'rain_tree'
            : k < 0.8
              ? 'coconut_palm'
              : k < 0.9
                ? 'banana_clump'
                : 'date_palm',
        X,
        Z,
        r * 50,
        0.8 + 0.35 * hash(a, b, 13),
      )
    }
  if (era >= 3)
    for (let z = oz; z < oz + size; z += 2)
      for (let x = ox; x < ox + size; x += 2) {
        const r = road(x, z)
        if (
          r > -2.2 &&
          r < -1.2 &&
          hash(x, z, 31) < 0.012 &&
          roadClass(x, z, 4) >= (era === 4 ? 1 : 2) &&
          !busy(x, z, 0)
        )
          put(era === 5 ? 'solar_lamp' : 'power_pole', x, z, roadTurn(x, z))
      }
  if (ox <= 1250 && ox + size > 1250 && oz <= -15 && oz + size > -15) {
    put('ghat_steps', 1243.5, -12, 1.35)
    put('sampan', 1256, 8, 2.2, 1, 0)
    put('dingi', 1250, 22, 0.6, 1, 0)
    if (era < 2) put('trade_junk', 1268, -30, 0.5, 1, 0)
  }
  return list
}
export const GROW = {
  people: 1.55,
  hand_cart: 1.3,
  horse_cart: 1.3,
  bullock_cart: 1.3,
  rickshaw: 1.3,
  easy_bike: 1.3,
  glide_pod: 1.2,
  bus: 1.15,
  truck: 1.15,
}
