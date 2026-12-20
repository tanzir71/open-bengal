// Geometry builders adapted from the supplied look development scenes.
import * as THREE from 'three'
import * as W from '../world'
import { paths, nearestRoad, project } from '../world/roads'
import { VIEW } from '../tuning'
import { GROUND, MOOD, C, grade, propMat, waterMaterial } from './look'
const dirt = grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
const lane = nearestRoad(),
  rad = Math.PI / 180
export function makeTile(ox: number, oz: number, LV: number, tall: Record<string, number>) {
  const size = VIEW.tileM,
    cx = ox + size / 2,
    cz = oz + size / 2,
    n = size / VIEW.facetM + 1,
    scene = new THREE.Group(),
    amp = 0.06,
    M = MOOD.day
  const shore = (x: number, z: number) => W.shore(x, z, LV),
    up = (x: number, z: number) => W.land(x, z, LV),
    rough = (x: number, z: number) => (W.noise(x * 0.09, z * 0.09) - 0.5) * 0.9,
    isWater = (x: number, z: number) => shore(x, z) > 0
  const ground = (x: number, z: number) => {
    const y = up(x, z)
    if (y < 0) return y
    const r = W.road(x, z)
    return y + rough(x, z) * W.step(7, 14, r) * W.step(2, 12, -shore(x, z))
  }
  // ---------- land: 2 m facets. Red earth shows on the dry shore ring, on steep cuts and beside roads
  {
    const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2).translate(cx, 0, cz),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color(),
      G = Object.fromEntries(Object.entries(GROUND).map(([k, v]) => [k, C(v)]))
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (W.hash(p.getX(i), p.getZ(i), 1) - 0.5) * 0.9,
        z = p.getZ(i) + (W.hash(p.getX(i), p.getZ(i), 2) - 0.5) * 0.9,
        s = shore(x, z),
        r = W.road(x, z)
      let y = ground(x, z)
      if (r < 10 && s < 0) {
        project(x, z, lane)
        if (lane.d < 9) y = THREE.MathUtils.lerp(Math.min(y, lane.y - 0.55), y, W.step(5, 9, lane.d))
      }
      p.setXYZ(i, x, y, z)
      if (s > 0) c.copy(G.bed)
      else {
        const e = W.noise(x * 0.05 + 9, z * 0.05),
          steep = Math.hypot(up(x + 3, z) - up(x - 3, z), up(x, z + 3) - up(x, z - 3)) / 6
        c.copy(G[W.type(x, z)] || G[1])
        c.lerp(G[2], e * 0.35)
        c.lerp(G.red, Math.min(0.85, W.step(0.42, 0.85, steep) * 0.8))
        const full = -W.shore(x, z, 1)
        c.lerp(G.red, (1 - W.step(0, 5, full)) * 0.82)
        if (full < 0) c.lerp(G.redPale, 0.55 * W.step(0, 14, -s))
        c.lerp(G.red, (1 - W.step(5.2, 8.5 + e * 3, r)) * 0.75)
      }
      c.multiplyScalar(0.95 + 0.1 * W.hash(x, z, 3))
      c.toArray(col, i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, dirt)
    m.receiveShadow = true
    scene.add(m)
  }
  // ---------- water
  {
    const sd = new Uint16Array(n * n)
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        sd[r * n + c] = THREE.DataUtils.toHalfFloat(Math.max(-100, shore(ox + c * 2, oz + r * 2)))
    const tex = (d: Uint16Array, w: number, f: THREE.PixelFormat) => {
      const x = new THREE.DataTexture(d, w, w, f, THREE.HalfFloatType)
      x.minFilter = x.magFilter = THREE.LinearFilter
      x.needsUpdate = true
      return x
    }
    const k = C('#5b8f94'),
      tint = new Uint16Array(16).map((_, i) => THREE.DataUtils.toHalfFloat([k.r, k.g, k.b, 1][i % 4])),
      seg = 48
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2),
      waterMaterial({
        sdf: tex(sd, n, THREE.RedFormat),
        tint: tex(tint, 2, THREE.RGBAFormat),
        origin: new THREE.Vector2(ox, oz),
        size,
        amp,
        sun: new THREE.Vector3(...M.dir).normalize(),
        sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
        hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
      }),
    )
    m.position.set(cx, 0, cz)
    scene.add(m)
  }
  // ---------- plants and houses from a hash of the cell, so nothing on land is stored
  // The camera looks toward -x, -z. Anything tall on its side of the lake or a road would hide it, so it is not placed there.
  const clear = W.places.filter(
      (p) => p.land && Math.abs(p.land[0] - cx) < size && Math.abs(p.land[1] - cz) < size,
    ),
    free = (x: number, z: number) => !clear.some((p) => Math.hypot(x - p.land![0], z - p.land![1]) < 9),
    hides = (x: number, z: number, h: number) => {
      const y = up(x, z) + h
      for (let d = 3; d < 46; d += 3) {
        const a = x - d * 0.707,
          b = z - d * 0.707,
          g = Math.max(0, up(a, b))
        if (y - g < d / 1.414) {
          if (y < d / 1.414) return false
          continue
        }
        if (shore(a, b) > 1 || W.road(a, b) < 4.5) return true
      }
      return false
    },
    spots: Record<string, number[][]> = {}
  for (let z = oz + 3; z < oz + size; z += 5)
    for (let x = ox + 3; x < ox + size; x += 5) {
      const a = Math.floor(x / 5),
        b = Math.floor(z / 5),
        r = W.hash(a, b, 9),
        r2 = W.hash(a, b, 10),
        X = x + (W.hash(a, b, 11) - 0.5) * 3.6,
        Z = z + (W.hash(a, b, 12) - 0.5) * 3.6,
        s = shore(X, Z),
        rd = W.road(X, Z),
        full = W.shore(X, Z, 1)
      if (s > -1 || rd < 5.6 || !free(X, Z)) continue
      const T = W.type(X, Z),
        big = T === 1 ? 0.86 : T === 2 ? 0.5 : T === 3 ? 0.12 : T === 4 ? 0.06 : 0.1
      let k = null
      if (full > -3) k = r < 0.07 ? 'shore_rocks' : r < 0.17 && full > -4 && s > -7 ? 'kash_reeds' : null
      else if (T === 5) {
        if (a % 3 === 0 && b % 3 === 0 && rd > 9.5)
          k =
            r < 0.34
              ? 'house_tin'
              : r < 0.5
                ? 'lake_cottage'
                : r < 0.62
                  ? 'mango_tree'
                  : r < 0.8
                    ? 'house_thatch'
                    : 'banana_clump'
      } else if (T === 4)
        k =
          a % 2 === 0 && b % 2 === 0 && r < 0.5 && rd > 10
            ? r2 < 0.5
              ? 'paddy_plot'
              : 'pineapple_rows'
            : r < 0.08
              ? 'banana_clump'
              : null
      else if (T === 3 && a % 2 === 0 && b % 2 === 0 && r < 0.22 && rd > 10) k = 'pineapple_rows'
      else if (r < big)
        k =
          r2 < 0.3
            ? 'garjan_tree'
            : r2 < 0.5
              ? 'garjan_young'
              : r2 < 0.68
                ? 'bamboo_clump'
                : r2 < 0.8
                  ? 'mango_tree'
                  : 'hill_scrub'
      else if (r < big + 0.16) k = 'hill_scrub'
      if (
        /rows|plot/.test(k || '') &&
        [
          [3, 3],
          [-3, 3],
          [3, -3],
          [-3, -3],
        ].some(([p, q]) => Math.abs(up(X + p, Z + q) - up(X, Z)) > 0.45)
      )
        k = 'hill_scrub'
      if (!k) continue
      const sc = 0.82 + 0.34 * W.hash(a, b, 13)
      if (tall[k] > 1.2 && hides(X, Z, tall[k] * sc)) k = hides(X, Z, 1.6) ? null : 'hill_scrub'
      if (k)
        (spots[k] ||= []).push([
          X,
          ground(X, Z) - 0.1,
          Z,
          /rows|plot/.test(k) ? 0 : /house|cottage/.test(k) ? [0, 90][r2 > 0.5 ? 1 : 0] * rad : r * 60,
          k === 'hill_scrub' ? sc * 0.8 : /rows|plot/.test(k) ? 1 : sc,
        ])
    }

  return {
    scene,
    spots,
    water: (scene.children[1] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>).material,
  }
}
export function asphalt() {
  const v: number[] = [],
    cs: number[] = []
  const ribbon = (pts: number[][], half: number, dy: number, col: string, off = 0) => {
    const c = C(col)
    for (let i = 1; i < pts.length; i++) {
      const [ax, az, ay] = pts[i - 1],
        [bx, bz, by] = pts[i]
      const N = (k: number) => {
          const a = pts[Math.max(0, k - 1)],
            b = pts[Math.min(pts.length - 1, k + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
          return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
        },
        n0 = N(i - 1),
        n1 = N(i),
        P = (x: number, z: number, y: number, nn: number[], s: number) => [
          x + nn[0] * (off + s * half),
          y + dy,
          z + nn[1] * (off + s * half),
        ]
      const a = P(ax, az, ay, n0, -1),
        b = P(ax, az, ay, n0, 1),
        d = P(bx, bz, by, n1, -1),
        e = P(bx, bz, by, n1, 1)
      v.push(...a, ...b, ...d, ...b, ...e, ...d)
      for (let k = 0; k < 6; k++) cs.push(c.r, c.g, c.b)
    }
  }

  const group = new THREE.Group()
  for (const path of paths) {
    for (let i = 0; i < path.length - 1; i += 80) {
      const P = path.slice(i, i + 81)
      v.length = cs.length = 0
      // Cover the angular gap where the two ribbons at a bend have different normals.
      for (const p of [P[0], P[P.length - 1]]) {
        const c = C('#5d605f')
        for (let j = 0; j < 16; j++) {
          const a = (j * Math.PI) / 8,
            b = ((j + 1) * Math.PI) / 8,
            y = p[2] + 0.3
          v.push(
            p[0],
            y,
            p[1],
            p[0] + 4 * Math.cos(a),
            y,
            p[1] + 4 * Math.sin(a),
            p[0] + 4 * Math.cos(b),
            y,
            p[1] + 4 * Math.sin(b),
          )
          for (let k = 0; k < 3; k++) cs.push(c.r, c.g, c.b)
        }
      }
      ribbon(P, 4, 0.32, '#5d605f')
      ribbon(P, 0.12, 0.37, '#c9cbbf', 3.6)
      ribbon(P, 0.12, 0.37, '#c9cbbf', -3.6)
      for (let j = 0; j < P.length - 2; j += 5) ribbon(P.slice(j, j + 3), 0.1, 0.37, '#d9d6c4')
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3))
      g.computeVertexNormals()
      const mesh = new THREE.Mesh(g, propMat)
      mesh.receiveShadow = true
      group.add(mesh)
    }
  }
  return group
}
const foam = (L: number, o: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { L: { value: L }, o: { value: o } },
    vertexShader:
      'varying float d;void main(){d=position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float L,o;varying float d;void main(){float t=clamp(d/L,0.,1.);gl_FragColor=vec4(.95,.97,.95,o*(1.-t)*(1.-t*.4));}',
  })
export function wake(x: number, z: number, ry: number, [w, L, v]: number[]) {
  const g = new THREE.Group(),
    a = Math.min(0.62, v * 0.075)
  for (const s of [1, -1]) {
    const p = new THREE.Shape()
    p.moveTo(s * 0.5, 0)
    p.quadraticCurveTo(s * w * 0.3, L * 0.4, (s * w) / 2, L)
    p.lineTo(s * (w / 2 - 1.5), L)
    p.quadraticCurveTo(s * w * 0.14, L * 0.42, s * 0.05, 1.2)
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(p, 10).rotateX(Math.PI / 2), foam(L, a)))
  }
  const c = new THREE.Shape()
  c.moveTo(-0.6, 0)
  c.lineTo(0.6, 0)
  c.lineTo(1.5, L * 0.7)
  c.lineTo(-1.5, L * 0.7)
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(c).rotateX(Math.PI / 2), foam(L * 0.7, a * 0.7)))
  g.position.set(x, 0.22, z)
  g.rotation.y = ry + Math.PI
  g.children.forEach((m) => {
    m.renderOrder = 4
  })
  return g
}
