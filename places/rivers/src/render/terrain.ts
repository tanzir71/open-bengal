import * as THREE from 'three'
import { BIOME, WATER, C, grade, MOOD, waterMaterial } from './look'
import { World, vn, sm, hash } from '../world/world'
export const tileM = 64
const landMat = grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
export type Prop = { name: string; x: number; y: number; z: number; ry: number; s: number }
export function terrain(world: World, ox: number, oz: number) {
  const monsoon = world.season === 'monsoon',
    at = (x: number, z: number) => world.shore(x, z),
    n = tileM / 2 + 1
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
  // --- terrain
  const g = new THREE.BufferGeometry(),
    P = new Float32Array(n * n * 3),
    K = new Float32Array(n * n * 3),
    bio = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [k, C(v)])),
    sand = C('#cdbf9f'),
    mud = C('#a08e6f'),
    wet = C('#6f6650')
  const H_ = (x: number, z: number) => {
    const s = at(x, z)
    if (s > 0) return -Math.min(6, 0.25 + s * (monsoon && s < 7 ? 0.05 : 0.16))
    const [X, Z] = cellAt(x, z),
      el = world.cell(X, Z, 0) > 128 ? 0 : (world.cell(X, Z, 1) / 2) * sm(10, 60, -s)
    return 0.15 + 1.05 * sm(0, 5, -s) + el + (vn(x * 0.09, z * 0.09) - 0.5) * 0.7 * sm(3, 14, -s)
  }
  const tmp = new THREE.Color()
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = r * n + c,
        x = ox + c * 2,
        z = oz + r * 2,
        jx = (hash(x, z, 1) - 0.5) * 0.9,
        jz = (hash(x, z, 2) - 0.5) * 0.9
      const X = x + jx,
        Z = z + jz,
        s = at(X, Z)
      P[i * 3] = X
      P[i * 3 + 1] = H_(X, Z)
      P[i * 3 + 2] = Z
      let b = s > 0 ? 0 : biomeAt(X, Z)
      tmp.copy(b ? bio[b] : mud)
      const k = sm(0, 7, -s)
      tmp.lerpColors(b === 8 ? C('#a9a497') : b === 4 ? C('#7c7559') : sand, tmp, k)
      if (s > -1.2) tmp.lerp(wet, 0.55)
      const v = 0.93 + 0.14 * vn(X * 0.16 + 40, Z * 0.16) * (hash(x, z, 3) * 0.5 + 0.75)
      K[i * 3] = tmp.r * v
      K[i * 3 + 1] = tmp.g * v
      K[i * 3 + 2] = tmp.b * v
    }
  const idx: number[] = []
  for (let r = 0; r < n - 1; r++)
    for (let c = 0; c < n - 1; c++) {
      const a = r * n + c,
        b = a + 1,
        d = a + n,
        e = d + 1
      if (Math.max(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1], P[e * 3 + 1]) < 0) continue
      if ((r + c) % 2) idx.push(a, d, b, b, d, e)
      else idx.push(a, d, e, a, e, b)
    }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3))
  g.setAttribute('color', new THREE.BufferAttribute(K, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const terr = new THREE.Mesh(g, landMat)
  terr.receiveShadow = true
  terr.visible = idx.length > 0

  const props: Prop[] = []
  function put(name: string, x: number, z: number, ry: number, s = 1, y: number | null = null) {
    if (hides(x, z, /tree|grove|palm/.test(name) ? 9 : 4)) return
    props.push({ name, x, y: y ?? H_(x, z), z, ry, s })
  }
  // Camera looks toward -X,-Z. Anything tall standing on the camera side of water hides the river, so it is not placed there.
  const hides = (x: number, z: number, h: number) => {
    for (let d = 4; d < h * 1.41; d += 4) if (at(x - d * 0.707, z - d * 0.707) > 1) return true
    return false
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
          if (k === 'town_block_b' && hides(X, Z, 15)) k = 'town_block_a'
          if (k === 'town_block_a' && hides(X, Z, 9.5)) k = 'town_block_c'
          if (k === 'town_block_c' && hides(X, Z, 7)) k = r < 0.5 ? 'house_tin' : 'banana_clump'
          put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2 + 0, 0.95)
        } else if (r < 0.25) put('mango_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 1 || B === 10) {
        if (D > 0 && r < 0.74 && s < -6) {
          put('paddy_plot', x, z, 0, 0.86, H_(x, z) + 0.02)
        } else if (r < 0.83 && !hides(X, Z, 7)) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === 2) {
        if (hides(X, Z, 7) && r > 0.13) {
          if (r < 0.5) put('banana_clump', X, Z, ry, sc * 0.9)
          else if (r < 0.7) put('kash_reeds', X, Z, ry, sc)
          continue
        }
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

  return { terr, props }
}

const wc = Object.fromEntries(Object.entries(WATER).map(([k, v]) => [k, C(v)]))
export function makeWater() {
  const n = 161,
    size = 640,
    tn = 64,
    M = MOOD.day
  // Half floats support linear sampling on mobile WebGL2.
  const sd = new Uint16Array(n * n),
    td = new Uint16Array(tn * tn * 4)
  const sdf = new THREE.DataTexture(sd, n, n, THREE.RedFormat, THREE.HalfFloatType)
  const tint = new THREE.DataTexture(td, tn, tn, THREE.RGBAFormat, THREE.HalfFloatType)
  for (const t of [sdf, tint]) t.minFilter = t.magFilter = THREE.LinearFilter
  const origin = new THREE.Vector2()
  const material = waterMaterial({
    sdf,
    tint,
    origin,
    size,
    amp: 0.06,
    sun: new THREE.Vector3(...M.dir).normalize(),
    sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
    hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 120, 120).rotateX(-Math.PI / 2), material)
  const half = THREE.DataUtils.toHalfFloat
  const raw: THREE.Color[] = []
  function center(world: World, x: number, z: number) {
    const ox = x - size / 2,
      oz = z - size / 2
    mesh.position.set(x, 0, z)
    origin.set(ox, oz)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        sd[j * n + i] = half(world.shore(ox + ((i + 0.5) * size) / n, oz + ((j + 0.5) * size) / n))
    for (let j = 0; j < tn; j++)
      for (let i = 0; i < tn; i++) {
        const X = ox + ((i + 0.5) * size) / tn,
          Z = oz + ((j + 0.5) * size) / tn
        const b =
          world.reg('waterType', X, Z) ||
          (world.cell(X, Z, 0) > 128 ? world.cell(X, Z, 2) : world.reg('waterType', x, z))
        raw[j * tn + i] = wc[b] || wc[4]
      }
    const tmp = new THREE.Color()
    for (let j = 0; j < tn; j++)
      for (let i = 0; i < tn; i++) {
        let count = 0
        tmp.setRGB(0, 0, 0)
        for (let r = Math.max(j - 2, 0); r <= Math.min(tn - 1, j + 2); r++)
          for (let c = Math.max(i - 2, 0); c <= Math.min(tn - 1, i + 2); c++) {
            tmp.add(raw[r * tn + c])
            count++
          }
        const k = (j * tn + i) * 4
        td[k] = half(tmp.r / count)
        td[k + 1] = half(tmp.g / count)
        td[k + 2] = half(tmp.b / count)
        td[k + 3] = half(1)
      }
    sdf.needsUpdate = tint.needsUpdate = true
  }
  return { mesh, center }
}
