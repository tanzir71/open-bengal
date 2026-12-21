// One person, many clothes. Run after import-places:   node handover/tools/dress.mjs
// The games dress their player in models of the same family, but with different heads, skins and heights.
// This takes one man's head and one woman's head, puts it on each trade's own model, evens out the skin, and writes
// public/person/<role>_m.glb and _f.glb. Every joint, socket and hat the games look for is kept, so the bridge can hand
// these to a game in place of its own player model. Nothing in public/places is changed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cousins } from './cousins.mjs'

const HEAD = { m: ['rivers', 'majhi'], f: ['rivers', 'majhi_woman'] }
// Which models are the player comes from person in each cousin.json. dye: new colours for the shirt and the cloth below it.
// grow: for a game whose people stand shorter. The road has no cousin.json, so its two sets are here.
const CAST = {}, DIR = {} // DIR: where each place keeps its models, inside public/places/<id>. "models" in cousin.json, or models
for (const c of cousins()) DIR[c.id] = c.models || 'models'
for (const c of cousins())
  if (c.person) CAST[c.id] = { m: [c.id, c.person.m], f: [c.id, c.person.f], grow: c.person.grow, dye: Object.entries(c.person.dye || {}) }
CAST.road = { m: ['dhaka', 'man_shirt'], f: ['dhaka', 'woman_sari2'] } // yourself, travelling
CAST.helper = { m: ['dhaka', 'helper'], f: ['rangamati', 'driver_woman'] } // yourself, on a truck's step
const list = {},
  where = (place, name) => {
    list[place] ??= JSON.parse(readFileSync(`public/places/${place}/${DIR[place] || 'models'}/manifest.json`))
    return list[place].find((m) => m.name === name).file
  }
function open(place, name) {
  const b = readFileSync(`public/places/${place}/${DIR[place] || 'models'}/${where(place, name)}`),
    n = b.readUInt32LE(12)
  return { j: JSON.parse(b.subarray(20, 20 + n)), bin: Buffer.from(b.subarray(28 + n)) }
}
const WIDE = { SCALAR: 1, VEC3: 3, VEC4: 4 },
  ARR = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array }
/** A copy of an accessor, tightly packed */
function take(g, i) {
  const a = g.j.accessors[i],
    v = g.j.bufferViews[a.bufferView],
    T = ARR[a.componentType],
    w = WIDE[a.type],
    step = v.byteStride || w * T.BYTES_PER_ELEMENT,
    from = (v.byteOffset || 0) + (a.byteOffset || 0),
    out = new T(a.count * w)
  for (let k = 0; k < a.count; k++) {
    const s = g.bin.subarray(from + k * step, from + k * step + w * T.BYTES_PER_ELEMENT)
    Buffer.from(out.buffer).set(s, k * w * T.BYTES_PER_ELEMENT)
  }
  return out
}
/** Adds data at the end of the file and points an accessor at it */
function put(g, data, type, componentType, extra = {}) {
  const pad = (4 - (g.bin.length % 4)) % 4,
    byteOffset = g.bin.length + pad,
    bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  g.bin = Buffer.concat([g.bin, Buffer.alloc(pad), bytes])
  g.j.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length })
  g.j.accessors.push({ bufferView: g.j.bufferViews.length - 1, componentType, type, count: data.length / WIDE[type], ...extra })
  return g.j.accessors.length - 1
}
const box = (p) => {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
  for (let i = 0; i < p.length; i++) (min[i % 3] = Math.min(min[i % 3], p[i])), (max[i % 3] = Math.max(max[i % 3], p[i]))
  return { min, max }
}
const node = (g, name) => g.j.nodes.find((n) => n.name === name),
  prim = (g, name) => { const n = node(g, name); return n && n.mesh !== undefined ? g.j.meshes[n.mesh].primitives[0] : null },
  lin = (h) => [1, 3, 5].map((k) => { const c = parseInt(h.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }),
  isSkin = (r, g, b) => r > 0.09 && r < 0.45 && r / g > 1.75 && r / g < 2.9 && g / b > 1.5 && g / b < 2.4,
  middle = (l) => l.sort((a, b) => a - b)[l.length >> 1]
/** Goes over every coloured vertex of a part. fn gets and returns linear r, g, b */
function paint(g, name, fn) {
  const p = prim(g, name)
  if (!p) return
  const c = take(g, p.attributes.COLOR_0), a = g.j.accessors[p.attributes.COLOR_0], w = WIDE[a.type], top = a.componentType === 5123 ? 65535 : a.componentType === 5121 ? 255 : 1
  let changed = false
  for (let i = 0; i < c.length; i += w) {
    const q = fn(c[i] / top, c[i + 1] / top, c[i + 2] / top)
    if (!q) continue
    changed = true
    for (let k = 0; k < 3; k++) c[i + k] = top === 1 ? q[k] : Math.round(Math.min(1, q[k]) * top)
  }
  if (changed) p.attributes.COLOR_0 = put(g, c, a.type, a.componentType, { normalized: a.normalized })
}
const skinOf = (g, parts) => {
  const s = [[], [], []]
  for (const n of parts) paint(g, n, (r, gg, b) => { if (isSkin(r, gg, b)) s[0].push(r), s[1].push(gg), s[2].push(b) })
  return s[0].length > 8 ? s.map(middle) : null
}
function save(g, file) {
  g.j.buffers = [{ byteLength: g.bin.length }]
  let t = Buffer.from(JSON.stringify(g.j)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)])
  const b = Buffer.concat([g.bin, Buffer.alloc((4 - (g.bin.length % 4)) % 4)]), h = Buffer.alloc(20), k = Buffer.alloc(8)
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + b.length, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16)
  k.writeUInt32LE(b.length, 0); k.write('BIN\0', 4)
  writeFileSync(file, Buffer.concat([h, t, k, b]))
}

mkdirSync('public/person', { recursive: true })
const out = {}
for (const who of ['m', 'f']) {
  const one = open(...HEAD[who]), head = prim(one, 'head'), skin = skinOf(one, ['head', 'arm_l', 'arm_r'])
  const face = { p: take(one, head.attributes.POSITION), n: take(one, head.attributes.NORMAL), c: take(one, head.attributes.COLOR_0), i: take(one, head.indices), a: one.j.accessors }
  for (const [role, cast] of Object.entries(CAST)) {
    const [place, name] = cast[who], g = open(place, name), h = prim(g, 'head'), grow = cast.grow || 1
    // the head. In a model that stands shorter it is put on at its own size, and the rest grows to meet it
    if (grow !== 1) for (const n of g.j.nodes) {
      if (n.translation) n.translation = n.translation.map((v) => v * grow)
      if (n.mesh === undefined || n.name === 'head') continue
      const q = g.j.meshes[n.mesh].primitives[0], p = take(g, q.attributes.POSITION).map((v) => v * grow)
      q.attributes.POSITION = put(g, p, 'VEC3', 5126, box(p))
    }
    h.attributes = {
      POSITION: put(g, face.p, 'VEC3', 5126, box(face.p)),
      NORMAL: put(g, face.n, 'VEC3', 5126),
      COLOR_0: put(g, face.c, face.a[head.attributes.COLOR_0].type, face.a[head.attributes.COLOR_0].componentType, { normalized: face.a[head.attributes.COLOR_0].normalized }),
    }
    h.indices = put(g, face.i, 'SCALAR', face.a[head.indices].componentType)
    // the skin of the arms, legs and whatever the clothes leave open
    const mine = skinOf(g, ['arm_l', 'arm_r'])
    if (mine) for (const n of g.j.nodes) if (n.mesh !== undefined && n.name !== 'head') paint(g, n.name, (r, gg, b) => isSkin(r, gg, b) ? [r * skin[0] / mine[0], gg * skin[1] / mine[1], b * skin[2] / mine[2]] : null)
    // dye: white cloth above the waist, and the plain colour of what is worn below. Light and shade baked into them stay.
    for (const [part, hex] of cast.dye || []) {
      const to = lin(hex), parts = part === 'shirt' ? ['torso', 'arm_l', 'arm_r'] : ['lower_stand', 'lower_sit'], lum = (r, gg, b) => 0.21 * r + 0.72 * gg + 0.07 * b
      const all = []; for (const n of parts) paint(g, n, (r, gg, b) => void (isSkin(r, gg, b) || all.push([r, gg, b])))
      const l = all.map((c) => lum(...c)).sort((a, b) => a - b), hi = l[Math.floor(l.length * 0.9)], pale = (c) => Math.max(...c) / Math.max(Math.min(...c), 0.02) < 1.9 && lum(...c) > hi * 0.45
      const pick = (c) => (part === 'shirt' ? true : !pale(c)), own = all.filter(pick), ref = middle(own.map((c) => lum(...c)))
      for (const n of parts) paint(g, n, (r, gg, b) => isSkin(r, gg, b) || !pick([r, gg, b]) ? null : to.map((v) => v * Math.min(1.5, lum(r, gg, b) / ref)))
    }
    const file = `person/${role}_${who}.glb`
    save(g, 'public/' + file)
    ;(out[role] ??= {})[who] = { file, for: where(place, name) }
  }
}
writeFileSync('public/person/index.json', JSON.stringify(out))
console.log(Object.keys(out).length, 'sets of clothes for each of two people')
