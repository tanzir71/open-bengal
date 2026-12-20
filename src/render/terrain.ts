// One 64 m tile of land, and the water. From places/sky/src/render/terrain.ts. Changed: no helipads, dust beside the ROAD.
import * as THREE from 'three'
import { BIOME, WATER, C, grade, MOOD, waterMaterial } from './look'
import { World, vn, sm, hash } from '../world/world'
import { TRAVEL } from '../road/tuning'
import { tileM, scatterTile } from '../world/props'
const landMat = grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
export function terrain(world: World, ox: number, oz: number, light = false) {
  const at = (x: number, z: number) => world.shore(x, z),
    n = tileM / 4 + 1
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
    wet = C('#6f6650'),
    dust = C('#b9ab8c')
  let water = false
  const tmp = new THREE.Color()
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = r * n + c,
        x = ox + c * 4,
        z = oz + r * 4,
        jx = (hash(x, z, 1) - 0.5) * 0.9,
        jz = (hash(x, z, 2) - 0.5) * 0.9
      const X = x + jx,
        Z = z + jz,
        s = at(X, Z)
      P[i * 3] = X
      const rn = world.roads.near(X, Z)
      P[i * 3 + 1] = world.ground(X, Z, s, rn)
      if (s > 0) water = true
      P[i * 3 + 2] = Z
      let b = s > 0 ? 0 : biomeAt(X, Z)
      tmp.copy(b ? bio[b] : mud)
      if (light && (b === 1 || b === 10)) {
        const palette = ['#b1ad68', '#a1a86a', '#93a271', '#809459', '#acac80']
        tmp.set(palette[Math.floor(hash(Math.floor(X / 14), Math.floor(Z / 21), 21) * 5)])
      }
      const k = sm(0, 7, -s)
      tmp.lerpColors(b === 8 ? C('#a9a497') : b === 4 ? C('#7c7559') : sand, tmp, k)
      if (s > -1.2) tmp.lerp(wet, 0.55)
      if (s < 0 && rn && rn.d < rn.r.half + 6) tmp.lerp(dust, 0.75 * (1 - sm(rn.r.half + 1, rn.r.half + 6, rn.d)))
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

  const props = scatterTile(world, ox, oz)
  return { terr, props, water, x: ox + tileM / 2, z: oz + tileM / 2 }
}

const wc = Object.fromEntries(Object.entries(WATER).map(([k, v]) => [k, C(v)]))
export function makeWater(phone: boolean) {
  const n = phone ? TRAVEL.phoneShoreSamples : 161,
    size = 640,
    tn = phone ? TRAVEL.phoneTintSamples : 64,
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 76, 76).rotateX(-Math.PI / 2), material)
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
