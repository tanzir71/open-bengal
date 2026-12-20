import { setBites, loadTown, hash, noise, step, wet, road, dens, roadClass, roadAt } from '../world/world.js'
const FIELD = ['#8f9c78', '#97a37d', '#869574', '#a3a684', '#8b9d78', '#aca98a'],
  WETSEASON = ['#7c9472', '#859c79', '#768e71', '#8ea27f', '#809878', '#869b81']
const ROAD = [
  ['#b7a384', '#b7a384'],
  ['#b7a384', '#b39f80'],
  ['#b3957a', '#b59f80'],
  ['#b7a68a', '#8f8f88', '#6f7474'],
  ['#b5b1a4', '#80847f', '#62686a'],
  ['#cfcabb', '#c3c4b6', '#8c9794'],
] // lane, main road, highway
const rgb = (h) => {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
}
function paint(S, size, ox, oz, era, st) {
  const px = 5,
    n = size * px,
    D = new Uint8ClampedArray(n * n * 4),
    F = (S.season === 'wet' ? WETSEASON : FIELD).map(rgb),
    earth = rgb('#ada58a'),
    bund = rgb('#a89c74'),
    mud = rgb('#a3926f'),
    grass = rgb('#869672'),
    R = ROAD[era].map(rgb),
    brick = rgb('#a8705c'),
    joint = rgb('#c2a48a')
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ox + (i + 0.5) / px,
        z = oz + (j + 0.5) / px,
        s = -wet(x, z),
        r = road(x, z),
        d = dens(x, z) * [0.35, 0.4, 0.55, 0.7, 1, 0.8][era]
      let k
      const a = 0.35 + Math.floor(noise(x * 0.006, z * 0.006) * 4) * 0.4,
        u = x * Math.cos(a) + z * Math.sin(a),
        v = z * Math.cos(a) - x * Math.sin(a),
        gu = u / 17,
        gv = v / 11,
        h = hash(Math.floor(gu), Math.floor(gv), 3),
        eu = Math.abs(gu - Math.round(gu)) * 17,
        ev = Math.abs(gv - Math.round(gv)) * 11
      const yard = d + (noise(x * 0.09, z * 0.09) - 0.5) * 0.5 > 0.58
      k = yard ? earth : Math.min(eu, ev) < 0.32 ? bund : F[(h * F.length) | 0]
      let m = 1 + (hash(i >> 1, j >> 1, 7) - 0.5) * 0.07
      if (!yard && Math.min(eu, ev) > 0.6) m *= 1 + (Math.floor(v * 1.6) % 2 ? 0.025 : -0.02)
      if (s < 5) {
        const t = step(5, 1.2, s)
        k = [0, 1, 2].map((q) => k[q] * (1 - t) + (s < 1.4 ? mud : grass)[q] * t)
      }
      if (r > -1.3) {
        let cl = roadClass(x, z, 2)
        if (!roadAt(era, cl)) cl = 0
        if (cl) {
          const wd = era < 2 && cl > 0 ? 1.1 : era === 2 && cl === 1 ? 0.6 : 0
          if (r > wd) {
            const lane = era === 2 && Math.hypot(x + 20, z * 1.6) < 190
            k = R[Math.min(cl, R.length) - 1]
            if (lane) {
              const by = Math.floor(z * 3),
                bx = (x * 1.6 + (by % 2) * 0.5) % 1
              k = Math.abs(bx) < 0.12 || (((z * 3) % 1) + 1) % 1 < 0.16 ? joint : brick
            }
            if (cl === 3 && era < 5 && r > 0.9 && r < 1.3) k = [205, 203, 192]
          } else if (r > wd - 0.5) {
            k = [0, 1, 2].map((q) => k[q] * 0.9)
          }
        }
      }
      const o = (j * n + i) * 4
      D[o] = k[0] * m
      D[o + 1] = k[1] * m
      D[o + 2] = k[2] * m
      D[o + 3] = 255
    }
  return D
}
let ready
self.onmessage = async ({ data }) => {
  const { url, id, ox, oz, era, season, bites, sale, things } = data
  await (ready ||= loadTown(url))
  setBites(bites)
  const bitmap = paint({ season, sale }, 128, ox, oz, era, { things })
  self.postMessage({ id, bitmap }, [bitmap.buffer])
}
