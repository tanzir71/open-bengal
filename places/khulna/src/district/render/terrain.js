import { batch } from './detail'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BIOME, WATER, MOOD, FIREFLY, U, C, propMat, grade, waterMaterial, heightAt } from './look.js'
import { openWorld, hash, noise, step, ROAD } from '../world/world'
import { cropState } from '../farm/farm'
export async function models(url) {
  const MODELS = url('khulna/models/')
  const kit = await (await fetch(MODELS + 'manifest.json')).json(),
    files = Object.fromEntries(kit.map((m) => [m.name, m.file])),
    group = Object.fromEntries(kit.map((m) => [m.name, m.group])),
    loader = new GLTFLoader(),
    cache = {}
  const pending = new Map()
  function load(name) {
    if (!pending.has(name))
      pending.set(
        name,
        read(name).catch((e) => {
          pending.delete(name)
          throw e
        }),
      )
    return pending.get(name)
  }
  async function read(name) {
    if (cache[name]) return cache[name]
    if (!files[name]) throw new Error('no model ' + name)
    const o = (await loader.loadAsync(MODELS + files[name])).scene
    o.traverse((m) => {
      if (m.isMesh) {
        m.material = propMat
        m.castShadow = m.receiveShadow = true
      }
    })
    o.updateMatrixWorld(true)
    return (cache[name] = o)
  }
  return load
}
const rad = Math.PI / 180
export const CROP = {
  seedling: ['seedling', 0.9],
  growing: [null, 0.7],
  ready: [null, 1],
  overgrown: [null, 1.15],
  dead: ['dead_plant', 1],
  empty: [null, 0],
  done: [null, 0],
}
const ALT = ['lower_sit', 'hat_mathal', 'hat_gamcha', 'jar'] // parts that are off unless asked for
const pose = (o, p = {}) => {
  for (const [k, r] of Object.entries(p)) {
    const e = o.getObjectByName(k)
    if (e) e.rotation.set(...r.map((v) => v * rad))
  }
}
export async function person(load, c) {
  const o = (await load(c.who)).clone(true)
  o.traverse((m) => {
    if (ALT.includes(m.name)) m.visible = false
  })
  for (const n of [c.hat, ...(c.show || [])])
    if (n) {
      const e = o.getObjectByName(n)
      if (e) e.visible = true
    }
  if (c.sit) {
    o.traverse((m) => {
      if (m.name === 'lower_sit') m.visible = true
      if (['lower_stand', 'leg_l', 'leg_r'].includes(m.name)) m.visible = false
    })
  }
  for (const n of c.hide || []) {
    const e = o.getObjectByName(n)
    if (e) e.visible = false
  }
  pose(o, c.pose)
  o.scale.setScalar(c.s || 1.2)
  return o
}

export async function terrain(world, load, S) {
  const M = MOOD[S.mood],
    scene = new THREE.Group(),
    size = S.width,
    n = size / 2 + 1,
    ox = S.x - size / 2,
    oz = S.z - size / 2
  const w = await world.region(
      S.x,
      S.z,
      size / 2 + 8,
      S.season || 'monsoon',
      (S.pads || []).map(([a, b, r]) => [S.x + a, S.z + b, r]),
    ),
    stone = false,
    fine = [],
    home = world.place('sahas').home
  const yardC = C('#b8a683'),
    bed = C('#8a7a5e'),
    sand = C('#a99a78'),
    soil = C('#8f8a68'),
    wet = C('#776b52'),
    biome = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [k, C(v)]))
  {
    // ground: 2 m facets
    const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2).translate(S.x, 0, S.z),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (hash(p.getX(i), p.getZ(i), 1) - 0.5) * 0.9,
        z = p.getZ(i) + (hash(p.getX(i), p.getZ(i), 2) - 0.5) * 0.9,
        s = w.edge(x, z),
        b = w.ground(x, z)
      p.setXYZ(i, x, w.height(x, z), z)
      c.copy(s > 0 ? bed : biome[b] || biome[1])
      if (s <= 0) c.lerp(sand, (1 - step(0, 3, -s)) * 0.55)
      if (s > -0.8 && s < 1) c.lerp(wet, 0.5)
      if (Math.abs(x - home.yard.at[0]) < home.yard.w / 2 && Math.abs(z - home.yard.at[1]) < home.yard.d / 2)
        c.copy(yardC)
      c.multiplyScalar(0.95 + 0.1 * hash(x, z, 3))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(
      g,
      grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    )
    m.receiveShadow = true
    m.castShadow = false
    scene.add(m)
  }
  {
    // water, coloured by place
    const sd = new Float32Array(n * n)
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) sd[r * n + c] = w.edge(ox + c * 2, oz + r * 2)
    const tex = (d, k, f) => {
      const x = new THREE.DataTexture(d, k, k, f, THREE.FloatType)
      x.minFilter = x.magFilter = S.floatLinear ? THREE.LinearFilter : THREE.NearestFilter
      x.needsUpdate = true
      return x
    }
    const [hex, clear] =
        WATER[
          S.water ||
            { home: 'pond', polder: 'river', beel: 'beel', city: 'city', forest: 'creek' }[w.near.kind] ||
            'gher'
        ],
      k = C(hex),
      tint = new Float32Array(16).map((_, i) => [k.r, k.g, k.b, 1][i % 4]),
      g = new THREE.PlaneGeometry(size, size, Math.round(size / 3), Math.round(size / 3)).rotateX(
        -Math.PI / 2,
      )
    const m = new THREE.Mesh(
      g,
      waterMaterial({
        sdf: tex(sd, n, THREE.RedFormat),
        tint: tex(tint, 2, THREE.RGBAFormat),
        origin: new THREE.Vector2(ox, oz),
        size,
        amp: S.waves ?? 0.06,
        sun: new THREE.Vector3(...M.dir).normalize(),
        sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
        hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
        clear,
      }),
    )
    m.position.set(S.x, 0, S.z)
    scene.add(m)
    scene.userData.water = m.material
  }
  {
    // roads and the trail: ribbons that follow the ground and become bridges over water
    const strip = (pts, width, col, lift, edgeCol) => {
      const P = [],
        K = [],
        c = C(col),
        L = []
      let acc = 0
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]),
          k = Math.max(1, Math.round(d / 2))
        for (let j = i === 1 ? 0 : 1; j <= k; j++)
          L.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k])
        acc += d
      }
      const cut = S.noRoad || []
      const inside = ([x, z]) =>
        cut.every(([a, b, r]) => Math.hypot(x - S.x - a, z - S.z - b) > r) &&
        Math.abs(x - S.x) < size / 2 &&
        Math.abs(z - S.z) < size / 2
      let prev = null
      L.forEach((p, i) => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * width) / 2,
          nz = ((dx / l) * width) / 2
        if (!inside(p)) {
          prev = null
          return
        }
        const e = w.edge(...p)
        if ((width < 2 && e > -0.5) || (width === ROAD.lane && w.inPond(...p))) {
          prev = null
          return
        }
        const hy = Math.max(w.height(...p), w.height(p[0] + nx, p[1] + nz), w.height(p[0] - nx, p[1] - nz)),
          y = (e > -2 ? Math.max(1.5, hy) : hy) + lift,
          cur = [[p[0] - nx, y, p[1] - nz], [p[0] + nx, y, p[1] + nz], e > -1]
        if (prev) {
          const q_ = [prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]]
          for (const v of q_) {
            P.push(...v)
            const s = 0.97 + 0.06 * hash(i, 4)
            K.push(c.r * s, c.g * s, c.b * s)
          }
          for (const [a0, b0] of [
            [prev[0], cur[0]],
            [cur[1], prev[1]],
          ]) {
            const dn = cur[2] ? 1.1 : 0.9,
              ec = C(cur[2] ? '#b9b7ac' : edgeCol)
            for (const v of [
              a0,
              [a0[0], a0[1] - dn, a0[2]],
              b0,
              b0,
              [a0[0], a0[1] - dn, a0[2]],
              [b0[0], b0[1] - dn, b0[2]],
            ]) {
              P.push(...v)
              K.push(ec.r, ec.g, ec.b)
            }
            if (cur[2])
              for (const v of [
                a0,
                b0,
                [a0[0], a0[1] + 0.7, a0[2]],
                [a0[0], a0[1] + 0.7, a0[2]],
                b0,
                [b0[0], b0[1] + 0.7, b0[2]],
              ]) {
                P.push(...v)
                K.push(ec.r, ec.g, ec.b)
              }
          }
        }
        prev = cur
      })
      if (!P.length) return
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3))
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, propMat)
      m.receiveShadow = true
      scene.add(m)
    }
    const LOOK = { main: ['#75797a', '#a59c84'], road: ['#8a8a82', '#a59c84'], lane: ['#ad9a78', '#998466'] }
    for (const r of w.lines) strip(r.p, ROAD[r.c], LOOK[r.c][0], r.c === 'lane' ? 0.12 : 0.3, LOOK[r.c][1])
    if (w.trail && S.trail) strip(w.trail.p, 1.6, '#a2906c', 0.1, '#8d7858')
    for (const r of w.lines)
      if (r.c === 'main') {
        let k = 0
        const D = []
        for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1],
            b = r.p[i],
            d = Math.hypot(b[0] - a[0], b[1] - a[1])
          for (let s = -k; s < d; s += 7)
            if (s >= 0) {
              const f = s / d,
                x = a[0] + (b[0] - a[0]) * f,
                z = a[1] + (b[1] - a[1]) * f
              if (Math.abs(x - S.x) < size / 2 && Math.abs(z - S.z) < size / 2)
                D.push([x, z, Math.atan2(b[0] - a[0], b[1] - a[1])])
            }
          k = (k + d) % 7
        }
        const m = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.22, 0.04, 2.4),
            grade(new THREE.MeshLambertMaterial({ color: '#e8e4d6' })),
            D.length,
          ),
          o = new THREE.Object3D()
        D.forEach(([x, z, ry], i) => {
          const e = w.edge(x, z),
            hy = w.height(x, z)
          o.position.set(x, (e > -2 ? Math.max(1.5, hy) : hy) + 0.36, z)
          o.rotation.y = ry
          o.updateMatrix()
          m.setMatrixAt(i, o.matrix)
        })
        m.frustumCulled = false
        scene.add(m)
      }
  }
  // ---------- what grows and stands on each kind of ground, from a hash of the cell. Nothing here is stored.
  const inst = {},
    put = (k, x, z, ry = 0, s = 1, y = null, tint = null) =>
      (inst[k] ||= []).push([x, y ?? w.height(x, z), z, ry, s, tint]) // a 7th entry [x, y, z] scales a model unevenly: beds
  const focus = [],
    clear = []
  // Keep the entrances and work areas visible from the isometric camera.
  for (const p of world.places) {
    for (const q of [
      p.board,
      p.haat,
      p.pond?.ghat,
      p.ghat?.at,
      p.jonaki.at,
      p.bandh?.pit,
      p.bandh?.high,
      p.bandh?.breach,
      p.bandh?.gher,
      ...(p.grove?.palms || []),
      ...(p.field?.beds.map((b) => b.at) || []),
    ]) {
      if (!q || Math.abs(q[0] - S.x) > size || Math.abs(q[1] - S.z) > size) continue
      focus.push(q)
      clear.push([q[0], q[1], p.bandh && q === p.bandh.breach ? 14 : 6])
    }
  }
  // The camera looks toward -x, -z. A tall thing on its side of a person, a road, a trail or open water hides it, so it is not placed there.
  const hides = (x, z, h, r = 2.5) => {
    for (const [a, b] of focus) {
      const d = (x - a + (z - b)) * 0.7071,
        side = Math.abs(x - a - (z - b)) * 0.7071
      if (d > -r && d < h * 1.5 + 2 && side < r + 2) return true
    }
    if (clear.some(([a, b, R]) => Math.hypot(x - a, z - b) < R)) return true
    for (let d = 2; d < h * 1.3; d += 3) {
      const a = x - d * 0.707,
        b = z - d * 0.707
      if (w.road(a, b)[0] < -0.4 || (w.ground(x, z) !== 9 && w.edge(a, b) > 1.5)) return true
    }
    return false
  }
  const DR = S.dense ?? 1,
    inFrame = (x, z, m = 0) => Math.abs(x - S.x) < size / 2 - m && Math.abs(z - S.z) < size / 2 - m,
    nearHome = (x, z) => Math.abs(x - home.origin[0] - 10) < 70 && Math.abs(z - home.origin[1] - 16) < 64,
    season = S.season || 'monsoon'
  for (let z = Math.ceil((oz + 4) / 6) * 6; z < oz + size - 4; z += 6)
    for (let x = Math.ceil((ox + 4) / 6) * 6; x < ox + size - 4; x += 6) {
      const a = Math.floor(x / 6),
        b = Math.floor(z / 6),
        r = hash(a, b, 9),
        r2 = hash(a, b, 10),
        X = x + (hash(a, b, 11) - 0.5) * 3.5,
        Z = z + (hash(a, b, 12) - 0.5) * 3.5,
        s = w.edge(X, Z),
        B = w.ground(X, Z),
        ry = r2 * 6.283,
        sc = 0.85 + 0.35 * hash(a, b, 13),
        [rd] = w.road(X, Z)
      if (clear.some(([p, o, R]) => Math.hypot(X - p, Z - o) < R) || nearHome(X, Z)) continue
      if (s > 0) {
        if (s < 4 && r < 0.08 * DR) put('hyacinth_mat', X, Z, ry, 0.7, 0)
        else if (B === 10 && r > 0.985) put('gher_fence', X, Z, (Math.round(r2 * 2) * Math.PI) / 2, 1, 0)
        continue
      }
      if (rd < 1.8) continue
      if (s > -1.4) {
        if (r < 0.2 && B !== 7) put('kash_reeds', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 3) {
        if (r < 0.55 * DR && !hides(X, Z, 9, 3))
          put(r2 < 0.5 ? 'sundari_mangrove' : 'keora_mangrove', X, Z, ry, sc)
        else if (r < 0.85) put('golpata_nypa', X, Z, ry, sc)
        continue
      }
      if (B === 9) {
        if (r < 0.6) put('golpata_nypa', X, Z, ry, sc)
        continue
      }
      if (B === 7) {
        if (r < 0.05 && !hides(X, Z, 6)) put('house_thatch', X, Z, (Math.floor(r2 * 4) * Math.PI) / 2, 0.9)
        else if (r < 0.14 && !hides(X, Z, 9)) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.3) put('kash_reeds', X, Z, ry, sc * 0.7)
        else if (r > 0.985) put('goat', X, Z, ry, 1.1)
        continue
      }
      if (B === 10) {
        if (r < 0.18 && !hides(X, Z, 9)) put(r2 < 0.7 ? 'coconut_palm' : 'banana_clump', X, Z, ry, sc)
        else if (r < 0.26) put(r2 < 0.5 ? 'dherosh' : 'kumra', X, Z, ry, 1.4)
        else if (r > 0.985 && !hides(X, Z, 3)) put('hijal_bush', X, Z, ry, sc)
        continue
      }
      if (B === 8) {
        if (season === 'monsoon' || season === 'autumn') {
          if (r < 0.6 && s < -3) put('paddy_flooded', x, z, 0, 0.7, w.height(x, z) + 0.02)
        } else if (r < 0.25) put('kash_reeds', X, Z, ry, sc * 0.7)
        continue
      }
      if (B === 1) {
        if (r < 0.78 && rd > 4 && s < -5) put('paddy_plot', x, z, 0, 0.72, w.height(x, z) + 0.02)
        else if (r < 0.84 && !hides(X, Z, 9)) put(r2 < 0.7 ? 'coconut_palm' : 'date_palm', X, Z, ry, sc)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === 2) {
        if (hides(X, Z, 6)) {
          if (r < 0.45) put('banana_clump', X, Z, ry, sc * 0.9)
          continue
        }
        if (r < 0.12 && rd > 4)
          put(
            r2 < 0.45 ? 'mud_house' : r2 < 0.75 ? 'mud_house_golpata' : 'house_tin',
            X,
            Z,
            (Math.floor(r2 * 8) * Math.PI) / 4,
            0.9,
          )
        else if (r < 0.3 && !hides(X, Z, 11)) put(r2 < 0.5 ? 'coconut_palm' : 'supari_palm', X, Z, ry, sc)
        else if (r < 0.46) put('mango_tree', X, Z, ry, sc)
        else if (r < 0.56) put('jackfruit_tree', X, Z, ry, sc)
        else if (r < 0.66) put('bamboo_clump', X, Z, ry, sc * 0.9)
        else if (r < 0.78) put('banana_clump', X, Z, ry, sc)
        else if (r < 0.8) put('haystack', X, Z, ry, 0.9)
        continue
      }
      if (B === 4) {
        if ((a + b) % 2 && rd > 4.5) {
          let k =
            r2 < 0.4 ? 'town_block_a' : r2 < 0.58 ? 'town_block_b' : r2 < 0.84 ? 'town_block_c' : 'house_tin'
          if (k === 'town_block_b' && hides(X, Z, 14, 4)) k = 'town_block_a'
          if (k === 'town_block_a' && hides(X, Z, 9, 4)) k = 'town_block_c'
          if (k === 'town_block_c' && hides(X, Z, 6, 4)) k = hides(X, Z, 3.5, 4) ? null : 'house_tin'
          if (k) put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2, 0.95)
        } else if (r < 0.3 && !hides(X, Z, 5)) put('mango_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 6) {
        if (r < 0.2) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (r < 0.3) put('kash_reeds', X, Z, ry, sc)
      else if (r < 0.33 && !hides(X, Z, 5)) put('rain_tree', X, Z, ry, sc)
      else if (r > 0.975) put('goat', X, Z, ry, 1.15)
    }
  // ---------- the homestead at Sahas, drawn at true size from places.json, and the beds as the farm has them
  const foreign = (id, i) => ({
    k: {
      winter: ['tomato', 'mula', 'lal_shak'],
      spring: ['dherosh', 'kumra', 'lal_shak'],
      monsoon: ['puishak', 'dherosh', 'shosha'],
      autumn: ['begun', 'mula', 'lal_shak'],
    }[season][i % 3],
    state: i % 5 === 3 ? 'growing' : 'ready',
  })
  const bedAt = (bd, i, macha) => {
    const [x, z] = bd.at,
      b = S.farm.beds.find((row) => row.id === bd.id),
      c = b ? { k: b.crop?.k, state: cropState(b) } : foreign(bd.id, i, macha)
    if (!inFrame(x, z, 2)) return
    if (macha) {
      put('macha', x, z, 0, 1)
      if (!['empty', 'dead', 'done'].includes(c.state))
        put(
          b
            ? c.state === 'seedling'
              ? 'vine_young'
              : c.k + '_on_macha'
            : {
                winter: 'shim_on_macha',
                spring: 'lau_on_macha',
                monsoon: 'lau_on_macha',
                autumn: 'korola_on_macha',
              }[season],
          x,
          z,
          0,
          1,
        )
      return
    }
    const along = bd.w >= bd.d,
      L = along ? bd.w : bd.d,
      D = along ? bd.d : bd.w,
      rot = along ? 0 : Math.PI / 2
    ;(inst.bed_soil ||= []).push([x, w.height(x, z), z, rot, 1, null, [L, 1, D]])
    const [model, sz] = CROP[c.state || 'ready']
    const k = model || c.k
    if (!k || !sz) return
    for (let u = -L / 2 + 0.6; u < L / 2 - 0.3; u += 0.9)
      for (let v = -D / 2 + 0.55; v < D / 2 - 0.3; v += 0.8) {
        const px = x + (along ? u : v),
          pz = z + (along ? v : u)
        put(
          k,
          px,
          pz,
          hash(px * 9, pz * 7) * 6.28,
          sz * 1.5 * (0.85 + 0.3 * hash(px, pz, 3)),
          w.height(px, pz) + 0.2,
        )
      }
  }
  if (inFrame(home.origin[0], home.origin[1], -80)) {
    const H = home,
      P_ = (k, at, ry = 0, s = 1) => inFrame(at[0], at[1], 1) && put(k, at[0], at[1], ry * rad, s)
    P_(S.night ? 'mud_house' : 'mud_house', H.house.at, 0, 1)
    P_('kitchen_hut', H.kitchen.at, 0)
    P_('hen_coop', H.coop.at, 0)
    P_('duck_house', H.duckhouse.at, 180)
    P_('haystack', H.haystack)
    P_('pond_ghat', H.pond.ghat, 180, 1)
    P_('tube_well', [H.house.at[0] + 6, H.house.at[1] + 4])
    if (S.van !== false) P_('van', H.van, 90)
    if (S.tank) P_('rain_tank', H.tank)
    H.palms.forEach((p, i) => P_('coconut_palm', p, i * 47, 0.95 + 0.1 * hash(i, 1)))
    H.dates.forEach((p, i) => P_(season === 'winter' ? 'date_palm_tapped' : 'date_palm', p, i * 70))
    P_('bamboo_clump', H.bamboo, 0, 1.1)
    H.beds.forEach((bd, i) => bedAt(bd, i, false))
    H.macha.forEach((bd, i) => bedAt(bd, i, true))
    const F = H.field
    for (let u = -F.w / 2 + 3; u < F.w / 2; u += 6)
      for (let v = -F.d / 2 + 3; v < F.d / 2; v += 6) {
        const x = F.at[0] + u,
          z = F.at[1] + v
        if (inFrame(x, z, 2) && w.edge(x, z) < -1)
          put(season === 'monsoon' ? 'paddy_flooded' : 'paddy_plot', x, z, 0, 0.72, w.height(x, z) + 0.02)
      }
  }
  if (inFrame(home.origin[0], home.origin[1], -70)) {
    const F = S.farm
    for (let i = 0; i < F.hens.n; i++)
      put(
        i === 0 ? 'rooster' : 'hen',
        home.coop.at[0] + (hash(i, 27) - 0.5) * 6,
        home.coop.at[1] + 2 + hash(i, 19) * 3,
        i * 2,
        1.5,
      )
    for (let i = 0; i < F.ducks.n && !S.follow; i++) {
      const p = F.ducks.out ? home.pond.at : home.duckhouse.at
      put(
        'duck',
        p[0] + (hash(i, 73) - 0.5) * (F.ducks.out ? 18 : 4),
        p[1] + (hash(i, 82) - 0.5) * (F.ducks.out ? 12 : 2),
        i * 1.8,
        1.6,
        F.ducks.out ? 0 : null,
      )
    }
    if (S.night)
      for (const b of F.beds)
        if (b.crop && !b.sprayed) put('apple_snail', b.at[0], b.at[1] + 1, 0, 1.7, w.height(...b.at) + 0.22)
  }
  // ---------- the working parts of the places in view
  for (const p of world.places) {
    const vis = (q, m = 0) => q && inFrame(q[0], q[1], m)
    if (vis(p.board)) {
      put('job_board', p.board[0] - 1.5, p.board[1] - 1.5, 225 * rad, 1.2)
      put('tea_stall', p.board[0] - 5, p.board[1] - 4, 0, 1.2)
    }
    if (vis(p.haat) && !S.noHaat) {
      put('market_stalls', p.haat[0] - 6, p.haat[1] - 2, 0, 1)
      put('haat_ground', p.haat[0] + 6, p.haat[1] + 8, 0, 1)
      if (p.kind === 'haat' || p.kind === 'city') put('haat_shed', p.haat[0] - 10, p.haat[1] - 8, 0, 1)
    }
    if (!p.home && p.pond && vis(p.pond.ghat))
      put('pond_ghat', p.pond.ghat[0], p.pond.ghat[1], (180 + p.pond.rot) * rad, 1)
    for (const [i, q] of (p.grove?.palms || []).entries())
      if (vis(q)) put('coconut_palm', q[0], q[1], i * 57, 1 + 0.12 * hash(i, 2))
    if (p.field) {
      p.field.beds.forEach((bd, i) => bedAt({ ...bd, id: p.key + i }, i, false))
      for (const [i, q] of p.field.dates.entries())
        if (vis(q)) put(season === 'winter' ? 'date_palm_tapped' : 'date_palm', q[0], q[1], i * 80, 1)
    }
    if (vis(p.jonaki.at) && p.jonaki.pattern === 'tree')
      put('hijal_bush', p.jonaki.at[0] + 2, p.jonaki.at[1] - 2, 0, 1.5)
    if (p.ghat && vis(p.ghat.at)) put('ghat_steps', p.ghat.at[0], p.ghat.at[1], 0, 1, 0)
  }
  for (const [k, x, z, ry = 0, s = 1, y = null] of S.props || [])
    put(
      k,
      S.x + x,
      S.z + z,
      ry * rad,
      s,
      y === null ? Math.max(w.height(S.x + x, S.z + z), w.edge(S.x + x, S.z + z) > 0 && !stone ? 0 : -9) : y,
    )
  await Promise.all(Object.keys(inst).map(load))
  for (const [k, list] of Object.entries(inst)) {
    const model = await load(k)
    model.traverse((o) => {
      if (o.isMesh) batch(scene, o, list, S.x, S.z, S.view)
    })
  }
  return { scene, w }
}
export function release(group) {
  group.traverse((o) => {
    if (!o.isMesh) return
    if (o.isInstancedMesh) o.dispose()
    if (o.isInstancedMesh && o.material === propMat) return
    o.geometry.dispose()
    if (o.material === propMat) return
    const u = o.material.uniforms
    if (u?.uS) {
      u.uS.value.dispose()
      u.uT.value.dispose()
    }
    o.material.dispose()
  })
}
