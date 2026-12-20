// The endless sea. Pure: a seed and a point give the same answer for ever. No Three.js, no page, no Math.random.
// Home waters (Patharghata to Char Kukri Mukri, 102 x 66 km) are the real coast, read from home.bin. Past that the coast and the sea are made up as you go, and never stop.
// Units: game metres. +x east, +z south, (0, 0) is the beach at Kuakata. 1 game metre = 10 real metres.
import { TIDE } from './tuning.js'
import { hash as strHash } from './rng.js'

export const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const hash = (x: number, z: number, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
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

const CELL = 760,
  MACRO = 4,
  EDGE = 420,
  FAR = 500 // char cells, cells in a shelter block, width of the seam between real and made-up coast, how far an edge distance is measured
const NAMES = [
  ['Moyna', 'ময়না'],
  ['Shalik', 'শালিক'],
  ['Kakra', 'কাঁকড়া'],
  ['Jhinuk', 'ঝিনুক'],
  ['Nolua', 'নলুয়া'],
  ['Hogla', 'হোগলা'],
  ['Gangchil', 'গাঙচিল'],
  ['Keora', 'কেওড়া'],
  ['Bok', 'বক'],
  ['Harin', 'হরিণ'],
  ['Mohish', 'মহিষ'],
  ['Tara', 'তারা'],
  ['Joar', 'জোয়ার'],
  ['Bhata', 'ভাটা'],
  ['Megh', 'মেঘ'],
  ['Roddur', 'রোদ্দুর'],
  ['Nona', 'নোনা'],
  ['Kheya', 'খেয়া'],
  ['Batash', 'বাতাস'],
  ['Shamuk', 'শামুক'],
  ['Jhau', 'ঝাউ'],
  ['Mora', 'মরা'],
  ['Lata', 'লতা'],
  ['Boyra', 'বয়রা'],
]
const SIDE = [
  ['', ''],
  ['', ''],
  ['Uttar ', 'উত্তর '],
  ['Dakkhin ', 'দক্ষিণ '],
  ['Notun ', 'নতুন '],
  ['Choto ', 'ছোট '],
]
const TOWN = [
  ['ganj', 'গঞ্জ'],
  ['khali', 'খালী'],
  ['hat', 'হাট'],
  ['para', 'পাড়া'],
]

/** Real places, placed from their coordinates. kind: port (sells, buys, repairs), beach (your home camp), char (land to camp on), sea (a name on the chart). */
export const PLACES = [
  { id: 'kuakata', en: 'Kuakata', bn: 'কুয়াকাটা', kind: 'beach', x: 10, z: 60 },
  { id: 'alipur', en: 'Alipur', bn: 'আলীপুর', kind: 'port', x: 20, z: -400, big: true },
  { id: 'lebur', en: 'Lebur Char', bn: 'লেবুর চর', kind: 'char', x: -330, z: -150, yard: true },
  { id: 'gangamati', en: 'Gangamati', bn: 'গঙ্গামতি', kind: 'char', x: 900, z: 190 },
  { id: 'fatrar', en: 'Fatrar Char', bn: 'ফাতরার চর', kind: 'char', x: -800, z: -480 },
  { id: 'patharghata', en: 'Patharghata', bn: 'পাথরঘাটা', kind: 'port', x: -1400, z: -1600, big: true },
  { id: 'montaz', en: 'Char Montaz', bn: 'চর মোন্তাজ', kind: 'port', x: 4760, z: -700 },
  { id: 'sonar', en: 'Sonar Char', bn: 'সোনার চর', kind: 'char', x: 3950, z: 80 },
  { id: 'kukri', en: 'Char Kukri Mukri', bn: 'চর কুকরি মুকরি', kind: 'port', x: 5450, z: -800 },
  { id: 'bijoy', en: 'Char Bijoy', bn: 'চর বিজয়', kind: 'char', x: 2850, z: 2350 },
  { id: 'rabnabad', en: 'Rabnabad', bn: 'রাবনাবাদ', kind: 'sea', x: 1750, z: -700 },
  { id: 'swatch', en: 'Swatch of No Ground', bn: 'অতল স্পর্শ', kind: 'sea', x: -5900, z: 4400 },
]

/** @param {{seed:string, home:{x0:number,z0:number,cell:number,w:number,h:number,unit:number,data:Int16Array}}} o */
export function makeWorld({ seed, home }: { seed: string; home: Home }) {
  const S = strHash(seed) % 99991,
    hx1 = home.x0 + home.w * home.cell,
    hz1 = home.z0 + home.h * home.cell,
    R = (x: number, z: number, s: number) => hash(x, z, S + s)

  const real = (x: number, z: number) => {
    const c = Math.min(home.w - 1.001, Math.max(0, (x - home.x0) / home.cell - 0.5)),
      r = Math.min(home.h - 1.001, Math.max(0, (z - home.z0) / home.cell - 0.5)),
      i = c | 0,
      j = r | 0,
      f = c - i,
      g = r - j,
      D = home.data,
      k = j * home.w + i
    return (
      ((D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + home.w] * (1 - f) + D[k + home.w + 1] * f) * g) /
      home.unit
    )
  }
  // ---- the made-up coast: a wandering shoreline cut by river mouths
  const shore = (x: number) => -260 + (noise(x / 1500, 3, S) - 0.5) * 760 + (noise(x / 340, 7, S) - 0.5) * 190
  const river = (x: number, z: number) => {
    let best = -1e9
    const k = Math.floor(x / 1300)
    for (let i = k - 1; i <= k + 1; i++) {
      if (R(i, 0, 21) < 0.12) continue
      const at = (i + 0.2 + 0.6 * R(i, 0, 22)) * 1300,
        half = 32 + 90 * R(i, 0, 23) ** 2,
        up = shore(at) - z,
        c = at + (noise(z / 420, i * 3.1, S + 5) - 0.5) * 520 * step(0, 700, up)
      best = Math.max(best, half * (1 + 0.9 * step(500, -60, up)) - Math.abs(x - c))
    }
    return best
  }
  const made = (x: number, z: number) => Math.max((z - shore(x)) * 0.82, river(x, z))
  /** Metres to the mainland shore. Above 0 is water. The north is closed: rivers end at a low bridge there. */
  const coast = (x: number, z: number) => {
    const k = Math.min(step(home.x0, home.x0 + EDGE, x), step(hx1, hx1 - EDGE, x)),
      far = z > hz1 - 60 ? z - hz1 + 60 : 0
    const s = k <= 0 ? made(x, z) : k >= 1 ? real(x, z) + far : mix(made(x, z), real(x, z) + far, k),
      north = z + 3300
    const w =
      Math.abs(s) < 40
        ? s +
          ((noise(x * 0.045, z * 0.045) - 0.5) * 8 + (noise(x * 0.15 + 9, z * 0.15) - 0.5) * 3) *
            (1 - Math.abs(s) / 40)
        : s
    return Math.min(w, north)
  }

  /** The Swatch of No Ground, the undersea canyon south-west of here: 1 over the deep. */
  const swatch = (x: number, z: number) => {
    const dx = x + 5900,
      dz = z - 4400,
      u = dz * 0.78 - dx * 0.62,
      v = dx * 0.78 + dz * 0.62
    return step(1.15, 0.8, Math.hypot(u / (z > 4400 ? 4200 : 1900), v / (560 + 260 * noise(u / 500, 2, 8))))
  }

  // ---- chars: islands of silt. Every block of 4 x 4 cells has at least one, so shelter is never out of reach
  const memo = new Map<string, Island | null>(),
    BIJOY = PLACES.find((p) => p.id === 'bijoy')!
  function cell(i: number, j: number): Island | null {
    const key = i + ',' + j
    let c = memo.get(key)
    if (c !== undefined) return c
    const x = (i + 0.25 + 0.5 * R(i, j, 31)) * CELL,
      z = (j + 0.25 + 0.5 * R(i, j, 32)) * CELL,
      d = coast(x, z),
      bi = Math.floor(i / MACRO),
      bj = Math.floor(j / MACRO),
      deep = swatch(x, z) > 0.05,
      must =
        i - bi * MACRO === 1 + Math.floor(R(bi, bj, 30) * 2) &&
        j - bj * MACRO === 1 + Math.floor(R(bi, bj, 33) * 2)
    const bijoy = Math.floor(BIJOY.x / CELL) === i && Math.floor(BIJOY.z / CELL) === j,
      p = d < 1900 ? 0.17 : d < 4600 ? 0.08 : 0.03
    if (d < 260 || deep) c = null
    else if (bijoy)
      c = {
        i,
        j,
        x: BIJOY.x,
        z: BIJOY.z,
        a: 300,
        b: 88,
        turn: 0.7,
        kind: 'sand',
        en: 'Char Bijoy',
        bn: 'চর বিজয়',
        crest: 1.9,
        real: true,
      }
    else if (must || R(i, j, 34) < p) {
      const n = NAMES[(((i * 7 + j * 11 + S) % NAMES.length) + NAMES.length) % NAMES.length],
        s = SIDE[Math.floor(R(i, j, 36) * SIDE.length)],
        isl = R(i, j, 37) < 0.3,
        g = R(i, j, 38),
        size = 0.5 + 0.5 * R(i, j, 39)
      c = {
        i,
        j,
        x,
        z,
        a: 60 + 130 * size,
        b: 30 + 46 * size * (0.6 + 0.4 * R(i, j, 40)),
        turn: R(i, j, 41) * Math.PI,
        kind: d > 3200 ? (g < 0.7 ? 'sand' : 'grass') : g < 0.4 ? 'sand' : g < 0.72 ? 'grass' : 'forest',
        en: s[0] + (isl ? n[0] + ' Dwip' : 'Char ' + n[0]),
        bn: s[1] + (isl ? n[1] + ' দ্বীপ' : 'চর ' + n[1]),
        crest: 1.6 + 0.8 * R(i, j, 42),
      }
    } else if (R(i, j, 43) < (d < 2200 ? 0.42 : d < 4200 ? 0.12 : 0.03))
      c = {
        i,
        j,
        x,
        z,
        a: 50 + 120 * R(i, j, 44),
        b: 18 + 26 * R(i, j, 45),
        turn: 0.4 + 0.7 * R(i, j, 41),
        kind: 'bar',
        crest: -0.95 + 1.25 * R(i, j, 46),
      } // a doba char: dries at low water, hides at high
    else c = null
    memo.set(key, c)
    if (memo.size > 4000) memo.delete(memo.keys().next().value!)
    return c
  }
  // Reuse a cell neighbourhood for the many distance samples in a physics step.
  let cachedI = NaN,
    cachedJ = NaN,
    neighbours: Island[] = []
  const near = (x: number, z: number, r = 1) => {
    const I = Math.floor(x / CELL),
      J = Math.floor(z / CELL)
    if (r === 1 && I === cachedI && J === cachedJ) return neighbours
    const l: Island[] = []
    for (let i = I - r; i <= I + r; i++)
      for (let j = J - r; j <= J + r; j++) {
        const c = cell(i, j)
        if (c) l.push(c)
      }
    if (r === 1) {
      cachedI = I
      cachedJ = J
      neighbours = l
    }
    return l
  }
  const inside = (c: Island, x: number, z: number) => {
    const dx = x - c.x,
      dz = z - c.z,
      u = dx * Math.cos(c.turn) + dz * Math.sin(c.turn),
      v = -dx * Math.sin(c.turn) + dz * Math.cos(c.turn),
      q = Math.hypot(u / c.a, (v + c.b * 0.35 * (u / c.a) ** 2) / c.b)
    return (
      (1 - q) * c.b * mix(1, 1.6, step(1, 4, q)) +
      (Math.abs(q - 1) < 0.9 ? (noise(x * 0.05, z * 0.05) - 0.5) * 9 : 0)
    )
  }
  const charEdge = (x: number, z: number, tide: number) => {
    let e = FAR
    for (const c of near(x, z))
      e = Math.min(
        e,
        c.kind === 'bar' ? (tide - c.crest) * TIDE.barShift - inside(c, x, z) : -inside(c, x, z),
      )
    return e
  }

  /** Metres to the edge of the water the boat can use. Above 0 is water. The tide (metres, mean is 0) moves the line and covers or bares the bars. */
  const edge = (x: number, z: number, tide = 0) => {
    const s = Math.min(coast(x, z), charEdge(x, z, tide))
    return s + tide * TIDE.shoreShift * (1 - step(60, 120, Math.abs(s)))
  }
  /** Water under the boat, in metres. */
  const depth = (x: number, z: number, tide = 0) => {
    const s = edge(x, z, tide)
    if (s <= 0) return 0
    const c = Math.min(9000, Math.max(0, coast(x, z)))
    const d =
      0.4 +
      (1.9 * (c / 200) ** 0.62 + (noise(x / 260, z / 260, S) - 0.5) * Math.min(3, c / 160)) *
        (0.12 + 0.88 * step(0, 240, s))
    return Math.max(0.3, d + tide * step(0, 80, s) + swatch(x, z) * 380)
  }
  /** 0 in the lee of land, 1 in open sea. wind is where it blows TO, radians from +x toward +z. Hiding behind a char is a real move. */
  const exposure = (x: number, z: number, wind: number) => {
    const ux = -Math.cos(wind),
      uz = -Math.sin(wind)
    let open = 1
    for (const [d, k] of [
      [40, 0.8],
      [90, 0.72],
      [160, 0.6],
      [260, 0.42],
      [420, 0.24],
      [700, 0.1],
    ]) {
      const e = edge(x + ux * d, z + uz * d)
      if (e < 0) {
        open = Math.min(open, 1 - k)
        break
      }
    }
    return open * step(4, 120, edge(x, z))
  }

  /** Ground under a point on land, for drawing and for camp rules. */
  function ground(x: number, z: number) {
    const s = edge(x, z)
    if (s > 0) return 'water'
    const ch = near(x, z).find((c) => c.kind !== 'bar' && inside(c, x, z) > 0 && coast(x, z) > 0)
    if (near(x, z).some((c) => c.kind === 'bar' && inside(c, x, z) > 0) && coast(x, z) > 0 && !ch)
      return 'sand'
    if (ch)
      return s > -9
        ? 'sand'
        : ch.kind === 'forest'
          ? 'forest'
          : ch.kind === 'grass'
            ? 'grass'
            : noise(x / 30, z / 30, S) < 0.25
              ? 'grass'
              : 'sand'
    const seaFacing = coast(x + 30, z + 150) > 20 || coast(x - 60, z + 170) > 20,
      n = noise(x / 170, z / 170, S),
      q = (noise(x / 420, z / 420, S + 2) - 0.5) * 900,
      west = x + q < -2900 && x - q > home.x0 - 1500,
      fatra = Math.hypot((x + 860) / (290 + q * 0.3), (z + 520) / (330 + q * 0.3)) < 1,
      east = x - q > 2700 && z + q * 0.4 > -420
    if (west || fatra || east) return s > -14 && seaFacing ? 'sand' : 'mangrove'
    if (seaFacing && s > -26) return 'sand'
    if (seaFacing && s > -74) return noise(x / 120, z / 120, S) < 0.8 ? 'forest' : 'grass'
    if (Math.hypot(x - 20, z + 400) < 130 || Math.hypot(x - 10, z - 40) < 70) return 'town'
    return n < 0.42 ? 'village' : n < 0.8 ? 'field' : 'grass'
  }

  // ---- landing places on the made-up coast: one near most river mouths, for ever
  const snap = (p: Place) => {
    if (edge(p.x, p.z) > 6 && edge(p.x, p.z) < 18) return { ...p, x: Math.round(p.x), z: Math.round(p.z) }
    for (let r = 4; r < 900; r += 6)
      for (let a = 0; a < 28; a++) {
        const x = p.x + Math.cos((a / 28) * 6.283) * r,
          z = p.z + Math.sin((a / 28) * 6.283) * r,
          e = edge(x, z)
        if (e > 8 && e < 15 && (p.id === 'bijoy' || coast(x, z) < 400))
          return { ...p, x: Math.round(x), z: Math.round(z) }
      }
    return p
  }
  const known = PLACES.map((p) => (p.kind === 'sea' ? p : snap(p)))
  const portMemo = new Map<number, Place | null>()
  const madePort = (k: number) => {
    if (portMemo.has(k)) return portMemo.get(k)
    let p = null
    const x = (k + 0.5) * 1300 + (R(k, 1, 51) - 0.5) * 500
    if ((x < home.x0 - 200 || x > hx1 + 200) && R(k, 1, 52) < 0.78) {
      const n = NAMES[(((k * 7 + S) % NAMES.length) + NAMES.length) % NAMES.length],
        t = TOWN[Math.floor(R(k, 1, 54) * TOWN.length)]
      p = snap({
        id: 'p' + k,
        en: n[0] + t[0],
        bn: n[1] + t[1],
        kind: 'port',
        x,
        z: shore(x) + 12,
        made: true,
        yard: R(k, 1, 55) < 0.4,
      })
    }
    portMemo.set(k, p)
    return p
  }
  const charPlace = (c: Island) => ({
    id: `c${c.i}_${c.j}`,
    en: c.en!,
    bn: c.bn!,
    kind: 'char',
    x: c.x,
    z: c.z,
    ground: c.kind,
  })
  /** Every place within r metres: real ones, made-up ports, and chars with names. Sorted by distance. */
  function places(x: number, z: number, r = 4000) {
    const out: Place[] = known.filter((p) => p.kind !== 'sea'),
      k0 = Math.floor((x - r) / 1300) - 1,
      k1 = Math.ceil((x + r) / 1300)
    for (let k = k0; k <= k1; k++) {
      const p = madePort(k)
      if (p) out.push(p)
    }
    for (const c of near(x, z, Math.ceil(r / CELL))) if (c.kind !== 'bar' && !c.real) out.push(charPlace(c))
    return out
      .map((p) => ({ ...p, d: Math.hypot(p.x - x, p.z - z) }))
      .filter((p) => p.d <= r)
      .sort((a, b) => a.d - b.d)
  }
  const ports = (x: number, z: number, r = 9000): Located[] => {
    const l = places(x, z, r).filter((p) => p.kind === 'port')
    return l.length || r > 60000 ? l : ports(x, z, r * 2)
  }
  /** What the place sign says here. */
  function region(x: number, z: number) {
    const p = places(x, z, 260)[0]
    if (p) return { en: p.en, bn: p.bn }
    const d = coast(x, z)
    if (swatch(x, z) > 0.4) return { en: 'Swatch of No Ground', bn: 'অতল স্পর্শ' }
    if (x > 1200 && x < 2300 && z < -100 && z > -1900) return { en: 'Rabnabad', bn: 'রাবনাবাদ' }
    return d < 350
      ? { en: 'Inshore', bn: 'কিনার' }
      : d < 2200
        ? { en: 'Near ground', bn: 'কাছের সাগর' }
        : d < 5200
          ? { en: 'Far ground', bn: 'দূরের সাগর' }
          : { en: 'Deep Bay', bn: 'গভীর সাগর' }
  }
  const field = (x: number, z: number) => {
    let a = Math.min(FAR, coast(x, z)),
      b = 1000
    for (const c of near(x, z))
      if (c.kind === 'bar') b = Math.min(b, -c.crest * TIDE.barShift - inside(c, x, z))
      else a = Math.min(a, -inside(c, x, z))
    return [a, b]
  }
  return {
    field,
    seed,
    edge,
    coast,
    depth,
    exposure,
    ground,
    places,
    ports,
    region,
    near,
    snap,
    real: (x: number, z: number) => x > home.x0 + EDGE && x < hx1 - EDGE && z < hz1,
    known,
  }
}

export type Home = {
  x0: number
  z0: number
  cell: number
  w: number
  h: number
  unit: number
  data: Int16Array
}
export type Point = { x: number; z: number }
export type Place = Point & {
  id: string
  en: string
  bn: string
  kind: string
  big?: boolean
  made?: boolean
  yard?: boolean
  ground?: string
}
type Island = Point & {
  i: number
  j: number
  a: number
  b: number
  turn: number
  kind: string
  crest: number
  en?: string
  bn?: string
  real?: boolean
}
export type Located = Place & { d: number }
export type World = ReturnType<typeof makeWorld>
