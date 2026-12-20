// The lake past the edge of the real map. Pure: a seed and a place always give the same water, hills and villages. No Three.js, no page.
// Four real rivers leave the map: those are the gates. Past a gate the river keeps going for ever, with side arms, small lakes and a stop every 800 m or so.
export const MAP = { w: 7680, h: 11520 } // game metres. Inside this the real map is used, always
export const GATES = [
  // x, z: where the river leaves. half: half its width there. out: the direction it leaves in
  { key: 'kassalong', en: 'Kassalong', side: 'n', at: 4230, half: 40 },
  { key: 'chengi', en: 'Chengi', side: 'n', at: 200, half: 20 },
  { key: 'karnaphuli', en: 'Upper Karnaphuli', side: 'e', at: 1545, half: 18 },
  { key: 'rainkhiang', en: 'Rainkhiang', side: 's', at: 6130, half: 22 },
]
const hs = (s: string) => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
export const hash = (x: number, z: number, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const noise = (x: number, z: number, s = 0) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    a = f * f * (3 - 2 * f),
    b = g * g * (3 - 2 * g)
  return (
    (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) +
    (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b
  )
}
export const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const seedOf = (s: string | number) => hs(String(s)) % 100000
/** How far outside the real map a point is. 0 inside. */
export const outside = (x: number, z: number) => Math.max(0, -x, x - MAP.w, -z, z - MAP.h)
const local = (g: Gate, x: number, z: number) =>
  g.side === 'n' ? [-z, x] : g.side === 's' ? [z - MAP.h, x] : [x - MAP.w, z] // [t outward, s along the edge]
type Gate = (typeof GATES)[number]
const world = (g: Gate, t: number, s: number) =>
  g.side === 'n' ? [s, -t] : g.side === 's' ? [s, MAP.h + t] : [MAP.w + t, s]
const k = (g: Gate) => GATES.indexOf(g) + 1
const lean: Record<string, number> = { kassalong: 0.12, chengi: -0.3, karnaphuli: -0.05, rainkhiang: 0.25 } // keeps the two northern rivers apart
const middle = (g: Gate, t: number, S: number) =>
  g.at +
  lean[g.key] * t +
  step(0, 340, t) *
    ((noise(t / 1300 + 9, k(g), S) - noise(9, k(g), S)) * 820 + (noise(t / 240, k(g) + 40, S) - 0.5) * 120)
const half = (g: Gate, t: number, S: number) => {
  const n = noise(t / 620 + 3, k(g) + 80, S)
  return g.half + step(0, 340, t) * (20 + 96 * n * n * n - g.half)
}
/** Metres to the shore past the edge, at the three lake levels: [low, mid, full]. Above 0 is water. */
export function farWater(x: number, z: number, S: number) {
  let best = [-99, -99, -99]
  for (const g of GATES) {
    const [t, s] = local(g, x, z)
    if (t <= 0) continue
    const m = middle(g, t, S),
      slope = (middle(g, t + 8, S) - middle(g, t - 8, S)) / 16,
      d = Math.abs(s - m) / Math.hypot(1, slope),
      trunk = half(g, t, S) - d
    if (d > 760) continue
    const wx = x + (noise(x / 90, z / 90, S + 5) - 0.5) * 70,
      wz = z + (noise(x / 90 + 7, z / 90, S + 6) - 0.5) * 70,
      a = Math.abs(noise(wx / 190, wz / 190, S + 7) * 2 - 1),
      arm = (0.17 * (1 - step(180, 620, d)) * step(0, 200, t) - a) * 62
    best = [
      Math.max(best[0], trunk - 6, arm - 9),
      Math.max(best[1], trunk - 2, arm - 3),
      Math.max(best[2], trunk, arm),
    ]
  }
  return best
}
/** Height of dry land past the edge: long ridges running the way the real ones do, north-west to south-east. */
export const farHeight = (x: number, z: number, S: number, shore: number) => {
  const u = x * 0.93 + z * 0.37,
    v = z * 0.93 - x * 0.37,
    r = 1 - Math.abs(noise(u / 420, v / 1500, S + 11) * 2 - 1),
    n = noise(x / 120, z / 120, S + 12)
  return 0.6 + step(0, 34, shore) * (3 + 20 * r * r + 5 * n)
}
/** Ground type, same numbers as the real map: 1 forest, 2 scrub, 3 open hill, 4 field. */
export const farType = (x: number, z: number, S: number) => {
  const n = noise(x / 150 + 5, z / 150, S + 13)
  return n > 0.46 ? 1 : n > 0.34 ? 2 : n > 0.2 ? 3 : 4
}

// ---------- stops along the far rivers. Invented names, built from words common in the hills
const A = [
  ['Kala', 'কালা'],
  ['Ranga', 'রাঙা'],
  ['Bor', 'বড়'],
  ['Dhup', 'ধুপ'],
  ['Shila', 'শিলা'],
  ['Lemu', 'লেমু'],
  ['Harin', 'হরিণ'],
  ['Moina', 'ময়না'],
  ['Tula', 'তুলা'],
  ['Ujan', 'উজান'],
  ['Gach', 'গাছ'],
  ['Digol', 'দিগল'],
  ['Kola', 'কলা'],
  ['Bet', 'বেত'],
  ['Mon', 'মন'],
  ['Jhiri', 'ঝিরি'],
]
const B = [
  ['chhari', 'ছড়ি'],
  ['chhara', 'ছড়া'],
  ['mukh', 'মুখ'],
  ['tila', 'টিলা'],
  ['para', 'পাড়া'],
  ['dor', 'দোর'],
]
const KIND: [string, number][] = [
  ['village', 5],
  ['bazar', 2],
  ['fall', 2],
  ['stay', 2],
  ['bay', 3],
]
/** Stop number i past a gate. The same for the whole run, so a place you found stays found. */
export function farSite(gate: string, i: number, S: number) {
  const g = GATES.find((q) => q.key === gate)!,
    t = 760 + i * 820 + (hash(i, k(g), S + 20) - 0.5) * 360,
    side = hash(i, k(g), S + 21) < 0.5 ? -1 : 1
  let r = hash(i, k(g), S + 22) * 14,
    kind = 'village'
  for (const [n, w] of KIND) {
    if ((r -= w) < 0) {
      kind = n
      break
    }
  }
  if (i % 4 === 3) kind = 'bazar'
  const n = Math.floor(hash(k(g), 7, S + 23) * 96),
    a = A[(n + i * 7 + k(g) * 4) % 16],
    b = B[(n + i * 5 + Math.floor(i / 16)) % 6],
    w = half(g, t, S),
    m = middle(g, t, S),
    P = (o: number) => world(g, t, m + side * o).map((v) => Math.round(v * 10) / 10) as [number, number]
  const moor = P(Math.max(0, w - 12)),
    off =
      [18, 30, 42, 60, 80, 110, 150].find((q) => farWater(...(P(w + q) as [number, number]), S)[2] < -9) ||
      18,
    land = P(w + off)
  return {
    id: `${gate}:${i}`,
    gate,
    step: i,
    kind,
    en: a[0] + b[0],
    bn: a[1] + b[1],
    x: land[0],
    z: land[1],
    moor,
    land,
    level: 'low',
    far: true,
    sell: kind === 'bazar' ? 'jfr' : kind === 'village' && i % 2 ? 'j' : '',
    spot: kind === 'fall' ? 'fall' : kind === 'stay' ? 'valley' : '',
  }
}
/** Metres along the river from a gate to stop i, by walking the middle of the channel. */
export function farRun(gate: string, i: number, S: number) {
  const g = GATES.find((q) => q.key === gate)!,
    end = 760 + i * 820
  let d = 0,
    p = [0, middle(g, 0, S)]
  for (let t = 20; t <= end; t += 20) {
    const q = [t, middle(g, t, S)]
    d += Math.hypot(20, q[1] - p[1])
    p = q
  }
  return Math.round(d)
}

export const channelPoint = (g: Gate, t: number, seed: number) => world(g, t, middle(g, t, seed))
