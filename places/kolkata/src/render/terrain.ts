import * as THREE from 'three'
import { G, propMat, groundMaterial, waterMaterial, C, MOOD } from './look'
import { hash, nearest, type Lot, type World } from '../world'
import { rad } from '../sim/street'
const FRONT: Record<string, Record<number, string[]>> = {
    north: { 7: ['north_7a', 'north_7b'], 9: ['north_9a', 'north_9b'], 12: ['north_12'] },
    trade: { 7: ['trade_7', 'north_7b'], 9: ['trade_9a', 'trade_9b'], 12: ['trade_12'] },
    office: { 7: ['office_7'], 9: ['office_9a', 'office_9b'], 12: ['office_12'] },
    south: { 7: ['south_7'], 9: ['south_9a', 'south_9b'], 12: ['south_12'] },
  },
  CUT: Record<number, string[]> = {
    7: ['cut_7a', 'cut_7b'],
    9: ['cut_9a', 'cut_9b'],
    12: ['cut_12a', 'cut_12b'],
  }
export const modelFor = (l: Lot) => {
  const a = (l.cut ? CUT : FRONT[l.style])[l.w]
  return a[l.v % a.length]
}

export function terrain(scene: THREE.Scene, world: World) {
  const { w, h, x0, z0, road, kind } = world,
    kd = new Uint8Array(w * h * 4)
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) {
      const p = j * w + i
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const k = kind[p + b * w + a]
          if (k === 2 || k === 7) kd[p * 4] += 28
          else if (k === 3) kd[p * 4 + 1] += 28
          else if (k === 4 || k === 6) kd[p * 4 + 2] += 28
        }
    }
  const tex = (d: Uint8Array, f: THREE.PixelFormat) => {
    const t = new THREE.DataTexture(d, w, h, f)
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }
  G.uRoad.value = tex(road, THREE.RedFormat)
  G.uKinds.value = tex(kd, THREE.RGBAFormat)
  G.uBox.value.set(x0, z0, w, h)
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), groundMaterial())
  g.position.set(x0 + w / 2, 0, z0 + h / 2)
  g.receiveShadow = true
  scene.add(g)
  const wc = C('#7f9389'),
    tint = new THREE.DataTexture(
      new Float32Array([wc.r, wc.g, wc.b, 1]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.FloatType,
    )
  tint.needsUpdate = true
  const depth = new Float32Array(h * h)
  for (let j = 1; j < h; j++)
    for (let i = 0; i < w; i++)
      if (kind[j * w + i] === 3)
        depth[j * h + i] = Math.min(40, (i ? depth[j * h + i - 1] : 40) + 1, depth[j * h + i - h] + 1)
  for (let j = h - 2; j >= 0; j--)
    for (let i = w - 1; i >= 0; i--)
      depth[j * h + i] = Math.min(depth[j * h + i], depth[j * h + i + 1] + 1, depth[j * h + i + h] + 1)
  const sd = new THREE.DataTexture(depth, h, h, THREE.RedFormat, THREE.FloatType)
  sd.needsUpdate = true
  const M = MOOD.day,
    water = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h, 60, 120).rotateX(-Math.PI / 2),
      waterMaterial({
        sdf: sd,
        tint,
        origin: new THREE.Vector2(x0, z0),
        size: h,
        amp: 0.05,
        sun: new THREE.Vector3(...M.dir).normalize(),
        sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
        hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
      }),
    )
  water.position.copy(g.position)
  water.position.y = -1.1
  scene.add(water)
  const v: number[] = [],
    colors: number[] = []
  const strip = (pts: number[][], off: number, wd: number, y: number, col: string) => {
    const at = (i: number) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        n = Math.hypot(dx, dz) || 1
      return [
        pts[i][0] - (dz / n) * off,
        pts[i][1] + (dx / n) * off,
        ((-dz / n) * wd) / 2,
        ((dx / n) * wd) / 2,
      ]
    }
    for (let i = 1; i < pts.length; i++) {
      const a = at(i - 1),
        b = at(i)
      v.push(
        a[0] - a[2],
        y,
        a[1] - a[3],
        a[0] + a[2],
        y,
        a[1] + a[3],
        b[0] + b[2],
        y,
        b[1] + b[3],
        a[0] - a[2],
        y,
        a[1] - a[3],
        b[0] + b[2],
        y,
        b[1] + b[3],
        b[0] - b[2],
        y,
        b[1] - b[3],
      )
    }
    const c = C(col)
    while (colors.length < v.length) colors.push(c.r, c.g, c.b)
  }
  for (const line of Object.values(world.city.trams)) {
    const pts = line
    for (const t of [-1.75, 1.75]) {
      strip(pts, t, 2.5, 0.012, '#7f8182')
      for (const g of [-0.72, 0.72]) strip(pts, t + g, 0.11, 0.02, '#b9bdbd')
      strip(pts, t, 0.03, 6.2, '#3E4547')
    }
  }
  for (const [x, z, deg, wd] of world.city.crossings) {
    const a = (deg * Math.PI) / 180,
      ux = Math.cos(a),
      uz = Math.sin(a)
    for (let t = -wd / 2 + 0.6; t < wd / 2 - 0.4; t += 1.15) {
      const X = x + ux * t,
        Z = z + uz * t
      strip(
        [
          [X - uz * 1.5, Z + ux * 1.5],
          [X + uz * 1.5, Z - ux * 1.5],
        ],
        0,
        0.55,
        0.008,
        '#a9aca8',
      )
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      v.map((_, i) => +(i % 3 === 1)),
      3,
    ),
  )
  const rails = new THREE.Mesh(geo, propMat)
  rails.receiveShadow = true
  scene.add(rails)
  return rails
}
export interface Item {
  model: string
  x: number
  z: number
  yaw: number
  s: number
  sy: number
}
export function dress(world: World) {
  const items: Item[] = [],
    add = (model: string, x: number, z: number, yaw: number, s = 1, sy = s) =>
      items.push({ model, x, z, yaw, s, sy })
  const hides = (x: number, z: number, h: number) => {
    for (let d = 2; d < h * 1.41; d += 2) if (world.open(x - d * 0.707, z - d * 0.707)) return true
    return false
  }
  const marks: [string, number, number, number, number][] = [
    ['howrah_bridge', -78, -380.5, 74, 14],
    ['station_hall', -168, -369, 110, 19],
    ['station_hall', 338, -83, -80, 20],
    ['victoria_hall', -196, 354, 90, 25],
    ['ghat_porch', -368, 190, 60, 12],
    ['cinema_hall', -9, -77, 60, 15],
  ]
  for (const [model, x, z, d] of marks) add(model, x, z, d * rad)
  for (const l of world.lots)
    if (!marks.some(([, x, z, , r]) => Math.hypot(l.x - x, l.z - z) < r))
      add(modelFor(l), l.x, l.z, l.ry, 1, l.ring && !l.cut ? 0.74 : 1)
  const nearPitch = (x: number, z: number) =>
    world.city.pitches.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 25)
  for (let x = world.x0; x < world.x0 + world.w; x += 7)
    for (let z = world.z0; z < world.z0 + world.h; z += 7) {
      const r = hash(x, z, 9),
        X = x + hash(x, z, 11) * 7,
        Z = z + hash(x, z, 12) * 7,
        k = world.kindAt(X, Z)
      if (world.toKerb(X, Z) > -8.5) continue
      if ((k === 7 || (k === 2 && r < 0.16) || (k === 0 && r < 0.18)) && !hides(X, Z, 5))
        add(r < 0.1 ? 'krishnachura' : r < 0.5 ? 'rain_tree' : 'banyan', X, Z, r * 30, 0.75 + r * 0.4)
      else if (k === 2 && r > 0.88) add('bush', X, Z, r * 7)
    }
  const stalls: Record<string, string[]> = {
    north: ['tea_stall', 'book_stall', 'flower_stall', 'phuchka_stall'],
    trade: ['sacks', 'crate', 'cloth_stall', 'tea_stall'],
    office: ['tea_stall', 'phuchka_stall', 'flower_stall'],
    south: ['cloth_stall', 'flower_stall', 'phuchka_stall'],
  }
  for (let x = world.x0; x < world.x0 + world.w; x += 15)
    for (let z = world.z0; z < world.z0 + world.h; z += 15) {
      let best = 1,
        X = 0,
        Z = 0
      for (let i = 0; i < 225; i++) {
        const a = x + (i % 15) + 0.5,
          b = z + Math.floor(i / 15) + 0.5,
          s = world.toKerb(a, b),
          r = hash(a | 0, b | 0, 21)
        if (s < -1 && s > -1.6 && world.kindAt(a, b) === 1 && r < best) {
          X = a
          Z = b
          best = r
        }
      }
      if (best === 1 || nearPitch(X, Z)) continue
      const [gx, gz] = world.intoRoad(X, Z),
        yaw = Math.atan2(-gx, -gz),
        r = hash(x, z, 31)
      if (r < 0.52) add('trident_lamp', X, Z, r * 9)
      else if (r < 0.8 && !hides(X, Z, 4)) add('rain_tree', X, Z, r * 40, 0.72)
      const choices = stalls[nearest({ x: X, z: Z }, world.city.districts).style]
      for (const d of [-5, 5]) {
        const a = X + gz * d,
          b = Z - gx * d,
          s = world.toKerb(a, b)
        if (hash(x, z, 34 + d) < 0.65 && s < -1 && s > -2 && !nearPitch(a, b)) {
          const model = choices[Math.floor(hash(x, z, 33) * choices.length)]
          add(model, a, b, yaw)
          if (model.endsWith('stall')) add('uncle', a + gx * 0.7, b + gz * 0.7, yaw)
        }
      }
    }
  for (let i = 0; i < world.h; i += 4)
    for (const x of [world.x0 + 1, world.x0 + world.w - 1])
      if (world.toKerb(x, i + world.z0) > 0) add('bamboo_barrier', x, i + world.z0, Math.PI / 2)
  for (let i = 0; i < world.w; i += 4)
    for (const z of [world.z0 + 1, world.z0 + world.h - 1])
      if (world.toKerb(i + world.x0, z) > 0) add('bamboo_barrier', i + world.x0, z, 0)
  return items
}
