// Ground and water from lookdev, sampled once for the full map.
import * as THREE from 'three'
import { G, C, groundMaterial, waterMaterial, MOOD } from './look.js'
import { KIND, lookups } from '../world'
export function terrain(scene, world, S = {}, M = MOOD.day) {
  // the ground: a window of the baked pictures as textures
  {
    const pad = Math.ceil(Math.max(world.w, world.h) / 2),
      n = pad * 2,
      x0 = world.x0,
      z0 = world.z0,
      rd = new Uint8Array(n * n),
      kd = new Uint8Array(n * n * 4),
      at = (a, i, j, d) => {
        const x = x0 + i - world.x0,
          z = z0 + j - world.z0
        return x < 0 || z < 0 || x >= world.w || z >= world.h ? d : a[z * world.w + x]
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        rd[j * n + i] = at(world.road, i, j, 0)
        const t = [0, 0, 0]
        for (let b = -1; b < 2; b++)
          for (let a = -1; a < 2; a++) {
            const v = at(world.kind, i + a, j + b, 0)
            if (v === KIND.park || v === KIND.grove) t[0]++
            else if (v === KIND.water) t[1]++
            else if (v === KIND.square || v === KIND.ghat || v === KIND.rail) t[2]++
          }
        for (let c = 0; c < 3; c++) kd[(j * n + i) * 4 + c] = t[c] * 28
      }
    const tex = (d, f) => {
      const t = new THREE.DataTexture(d, n, n, f, THREE.UnsignedByteType)
      t.minFilter = t.magFilter = THREE.LinearFilter
      t.needsUpdate = true
      return t
    }
    G.uRoad.value = tex(rd, THREE.RedFormat)
    G.uKinds.value = tex(kd, THREE.RGBAFormat)
    G.uBox.value.set(x0, z0, n, n)
    G.uWet.value = S.wet || 0
    G.uFlood.value = S.flood || 0
    const g = new THREE.Mesh(new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2), groundMaterial())
    g.position.set(x0 + n / 2, 0, z0 + n / 2)
    g.receiveShadow = true
    scene.add(g)
    let wet = false
    for (let i = 0; i < n * n && !wet; i++) wet = kd[i * 4 + 1] > 200
    if (wet) {
      const sd = new Float32Array(n * n)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          if (kd[(j * n + i) * 4 + 1] <= 100) {
            sd[j * n + i] = -1
            continue
          }
          let d = 40
          for (let a = 0; a < 8; a++)
            for (let m = 1; m < d; m += 2)
              if (
                at(
                  world.kind,
                  Math.round(i + Math.cos(a * 0.785) * m),
                  Math.round(j + Math.sin(a * 0.785) * m),
                  3,
                ) !== 3
              ) {
                d = m
                break
              }
          sd[j * n + i] = kd[(j * n + i) * 4 + 1] > 100 ? d : -1
        }
      const T = new THREE.DataTexture(sd, n, n, THREE.RedFormat, THREE.FloatType)
      T.minFilter = T.magFilter = THREE.LinearFilter
      T.needsUpdate = true
      const wc = C(S.water || '#62786c'),
        tintT = new THREE.DataTexture(
          Float32Array.from({ length: 16 }, (_, i) => [wc.r, wc.g, wc.b, 1][i % 4]),
          2,
          2,
          THREE.RGBAFormat,
          THREE.FloatType,
        )
      tintT.needsUpdate = true
      const wm = new THREE.Mesh(
        new THREE.PlaneGeometry(n, n, 60, 60).rotateX(-Math.PI / 2),
        waterMaterial({
          sdf: T,
          tint: tintT,
          origin: new THREE.Vector2(x0, z0),
          size: n,
          amp: 0.04,
          sun: new THREE.Vector3(...M.dir).normalize(),
          sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
          hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
        }),
      )
      wm.position.set(x0 + n / 2, -0.9, z0 + n / 2)
      scene.add(wm)
    }
  }
}
export function outskirts(kind) {
  const w = 240,
    h = 240,
    x0 = -120,
    z0 = -120,
    road = new Uint8Array(w * h),
    knd = new Uint8Array(w * h),
    half = kind === 'highway' ? 8 : kind === 'village' ? 3 : 5
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i + x0 + 0.5,
        z = j + z0 + 0.5,
        bend = kind === 'village' ? 6 * Math.sin(z / 40) : 0,
        s = half - Math.abs(x - bend)
      road[j * w + i] = Math.max(0, Math.min(255, Math.round(s * 8 + 128)))
      let k = s > -6 ? KIND.shoulder : KIND.grove
      if (kind === 'mela' && Math.hypot(x + 30, z + 6) < 34 && s < -2) k = KIND.park
      if (kind === 'village' && x > 6 && x < 34 && z > -20 && z < 14) k = KIND.shoulder
      if (kind === 'highway' && x > 8 && x < 28 && z > -26 && z < 26) k = KIND.square
      knd[j * w + i] = k
    }
  return lookups({ road, kind: knd, w, h, x0, z0 })
}
