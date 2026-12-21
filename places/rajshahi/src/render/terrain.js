// From reference/lookdev/scene.js, adapted for streaming.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BIOME, FLOOR, WATER, MOOD, U, C, propMat, cutMat, grade, waterMaterial } from './look.js'
import { openWorld, hash, noise, step, ROAD, baganTrees, baganSpots } from '../world/world.js'
import { detail } from './lod'
const MODELS = './models/'
const kit = await (await fetch(MODELS + 'manifest.json')).json(),
  files = Object.fromEntries(kit.map((m) => [m.name, m.file])),
  group = Object.fromEntries(kit.map((m) => [m.name, m.group])),
  loader = new GLTFLoader(),
  cache = {}
export async function load(name) {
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
const rad = Math.PI / 180
const OVER = {
  old: { bloom: '_bloom', fruit: '_fruit', ripe: '_ripe', bags: '_bags' },
  young: { fruit: '_fruit', ripe: '_fruit', bags: '_bags' },
}
const ALT = ['lower_sit', 'hat_mathal', 'hat_gamcha'] // parts that are off unless asked for
const pose = (o, p = {}) => {
  for (const [k, r] of Object.entries(p)) {
    const e = o.getObjectByName(k)
    if (e) e.rotation.set(...r.map((v) => v * rad))
  }
}
export async function person(c) {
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
  pose(o, c.pose)
  o.scale.setScalar(c.s || 1.2)
  if (c.hold) {
    const it = (await load(c.hold[0])).clone(true),
      hand = o.getObjectByName(c.hold[1] || 'hand_r')
    it.rotation.set(...(c.hold[2] || [0, 0, 0]).map((v) => v * rad))
    it.scale.setScalar((c.hold[3] || 1) / (c.s || 1.2))
    ;(hand || o).add(it)
  }
  return o
}

/** Things that belong to a place and are always there: the arot row, the platform, the courier counter, the tea stall and job board, the landmark, a machan on each old block. Port this as it is. */
export function furnish(p) {
  const F = [],
    lm = { puthia: 'temple_puthia', bagha: 'mosque_bagha', sona_masjid: 'mosque_sona' }
  for (const a of p.arots || []) {
    const f = a.face * rad
    F.push(
      ['arot', a.x, a.z, a.face, 1, 10],
      ['mango_heap', a.x + 4 * Math.sin(f), a.z + 4 * Math.cos(f), a.face, 1, 2],
      ['aratdar', a.x + 2, a.z + 3 * Math.cos(f), a.face, 1.2, 1],
    )
  }
  if (p.station) {
    const d = p.station.dir * rad
    F.push([
      'station_platform',
      p.station.x - Math.sin(d) * 4.6,
      p.station.z + Math.cos(d) * 4.6,
      90 - p.station.dir,
      1,
      26,
    ])
  }
  if (p.courier) F.push(['courier', p.courier[0], p.courier[1], 45, 1, 6])
  F.push(
    ['tea_stall', p.board[0] - 3, p.board[1] - 3, 45, 1.2, 5],
    ['job_board', p.board[0] + 2.5, p.board[1] - 4.5, 45, 1.2, 3],
  )
  if (p.sight && lm[p.key]) F.push([lm[p.key], p.sight.x, p.sight.z, 0, 1, 16])
  ;(p.baguns || []).forEach((b, i) => {
    if (!b.young) {
      const s = baganSpots(p, i)
      F.push(['machan', s.machan[0], s.machan[1], b.rot, 1, 4])
    }
  })
  return F
}

export async function terrain(world, S) {
  const M = MOOD[S.mood]
  const scene = new THREE.Group(),
    view = S.view,
    size = Math.ceil((view * 3.3) / 2) * 2 + 24,
    n = size / 2 + 1,
    ox = S.x - size / 2,
    oz = S.z - size / 2,
    t = S.t ?? 3.2,
    phase = S.phase || 'harvest'
  U.uTime.value = t
  const w = await world.region(
      S.x,
      S.z,
      480,
      phase,
      (S.pads || []).map(([a, b, r]) => [S.x + a, S.z + b, r]),
    ),
    biome = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [k, C(v)]))
  const inside = (x, z, m = 0) => Math.abs(x - S.x) < size / 2 - m && Math.abs(z - S.z) < size / 2 - m,
    places = world.places.filter((p) => Math.hypot(p.x - S.x, p.z - S.z) < p.r + size)
  // orchard blocks in view, with their rectangles, so the ground can be swept under them and nothing else grows there
  const blocks = []
  for (const p of places)
    (p.baguns || []).forEach((b, i) => {
      const tr = baganTrees(p, i)
      if (tr.some((t_) => inside(t_.x, t_.z, -12))) blocks.push({ p, i, b, trees: tr, r: b.young ? 26 : 44 })
    })
  const inBlock = (x, z, pad = 0) => blocks.some(({ b, r }) => Math.hypot(x - b.x, z - b.z) < r + pad)
  const bed = C('#9d8d70'),
    sand = C('#c9bb98'),
    wet = C('#7d7358'),
    floor = C(FLOOR[phase])
  {
    // ground: 2 m facets
    const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2).translate(S.x, 0, S.z),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (hash(i, 1) - 0.5) * 0.9,
        z = p.getZ(i) + (hash(i, 2) - 0.5) * 0.9,
        s = w.edge(x, z),
        b = w.ground(x, z)
      p.setXYZ(i, x, w.height(x, z), z)
      c.copy(s > 0 ? bed : inBlock(x, z, -4) || b === 4 ? floor : biome[b] || biome[1])
      if (s <= 0) c.lerp(sand, (1 - step(0, 7, -s)) * 0.9)
      if (s > -1.2 && s < 1) c.lerp(wet, 0.5)
      c.multiplyScalar(0.95 + 0.1 * hash(i, 3))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(
      g,
      grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    )
    m.receiveShadow = true
    m.castShadow = true
    scene.add(m)
  }
  {
    // water: the Padma carries silt, beels and ponds are clearer
    const sd = new Float32Array(n * n)
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) sd[r * n + c] = w.edge(ox + c * 2, oz + r * 2)
    const tex = (d, k, f) => {
      const x = new THREE.DataTexture(d, k, k, f, THREE.FloatType)
      x.minFilter = x.magFilter = THREE.LinearFilter
      x.needsUpdate = true
      return x
    }
    const [hex, clear] =
        WATER[
          S.water || (['rajshahi', 'godagari', 'charghat', 'bagha'].includes(w.near.key) ? 'padma' : 'river')
        ],
      k = C(hex),
      tint = new Float32Array(16).map((_, i) => [k.r, k.g, k.b, 1][i % 4]),
      g = new THREE.PlaneGeometry(size, size, 44, 44).rotateX(-Math.PI / 2)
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
    if (sd.some((v) => v > 0)) scene.add(m)
  }
  {
    // roads and rails: ribbons that follow the ground and become bridges over water
    const strip = (pts, width, col, lift, edgeCol) => {
      const P = [],
        K = [],
        c = C(col),
        L = []
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]),
          k = Math.max(1, Math.round(d / 2))
        for (let j = i === 1 ? 0 : 1; j <= k; j++)
          L.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k])
      }
      const cut = S.noRoad || []
      const ok = ([x, z]) =>
        cut.every(([a, b, r]) => Math.hypot(x - S.x - a, z - S.z - b) > r) && inside(x, z)
      let prev = null
      L.forEach((p, i) => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * width) / 2,
          nz = ((dx / l) * width) / 2
        if (!ok(p)) {
          prev = null
          return
        }
        const e = w.edge(...p),
          hy = Math.max(w.height(...p), w.height(p[0] + nx, p[1] + nz), w.height(p[0] - nx, p[1] - nz)),
          y = (e > -2 ? Math.max(1.5, hy) : hy) + lift,
          cur = [[p[0] - nx, y, p[1] - nz], [p[0] + nx, y, p[1] + nz], e > -1]
        if (prev) {
          for (const v of [prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]]) {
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
    const LOOK = { main: ['#75797a', '#a59c84'], road: ['#8a8a82', '#a59c84'], lane: ['#b39c78', '#a08a69'] }
    for (const r of w.lines) strip(r.p, ROAD[r.c], LOOK[r.c][0], r.c === 'lane' ? 0.16 : 0.3, LOOK[r.c][1])
    for (const p of w.rails) strip(p, 3.4, '#8f8577', 0.34, '#7d7468')
    const dash = (lines, gap, geo, col, lift) => {
      const D = []
      for (const pts of lines) {
        let k = 0
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1],
            b = pts[i],
            d = Math.hypot(b[0] - a[0], b[1] - a[1])
          for (let s = -k; s < d; s += gap)
            if (s >= 0) {
              const f = s / d,
                x = a[0] + (b[0] - a[0]) * f,
                z = a[1] + (b[1] - a[1]) * f
              if (inside(x, z)) D.push([x, z, Math.atan2(b[0] - a[0], b[1] - a[1])])
            }
          k = (k + d) % gap
        }
      }
      const m = new THREE.InstancedMesh(geo, grade(new THREE.MeshLambertMaterial({ color: col })), D.length),
        o = new THREE.Object3D()
      D.forEach(([x, z, ry], i) => {
        const e = w.edge(x, z),
          hy = w.height(x, z)
        o.position.set(x, (e > -2 ? Math.max(1.5, hy) : hy) + lift, z)
        o.rotation.y = ry
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      })
      m.frustumCulled = false
      if (D.length) scene.add(m)
    }
    dash(
      w.lines.filter((r) => r.c === 'main').map((r) => r.p),
      7,
      new THREE.BoxGeometry(0.22, 0.04, 2.4),
      '#e8e4d6',
      0.36,
    )
    dash(w.rails, 0.9, new THREE.BoxGeometry(2.4, 0.1, 0.26), '#5e4a37', 0.38)
    for (const s of [-0.72, 0.72])
      dash(
        w.rails.map((p) =>
          p.map(([x, z], i) => {
            const a = p[Math.max(0, i - 1)],
              b = p[Math.min(p.length - 1, i + 1)],
              dx = b[0] - a[0],
              dz = b[1] - a[1],
              l = Math.hypot(dx, dz) || 1
            return [x - (dz / l) * s, z + (dx / l) * s]
          }),
        ),
        0.5,
        new THREE.BoxGeometry(0.1, 0.12, 0.6),
        '#6e6a64',
        0.46,
      )
  }
  // ---------- what grows and stands on each kind of ground, from a hash of the cell. Nothing here is stored.
  const inst = {},
    put = (k, x, z, ry = 0, s = 1, y = null, cut = false) =>
      (inst[k + (cut ? '|cut' : '')] ||= []).push([x, y ?? w.height(x, z), z, ry, s])
  const focus = [...(S.people || []), ...(S.cars || [])].map((o) => [
      S.x + (o.x || 0),
      S.z + (o.z || 0),
      o.keep || 5,
    ]),
    clear = (S.clear || []).map(([a, b, r]) => [S.x + a, S.z + b, r])
  // The camera looks toward -x, -z. A tall thing on its side of a person or a road hides it, so it is not placed there. Orchard trees are the exception: they are the playground, so their canopy is cut instead.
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
      if (w.road(a, b)[0] < -0.4 || w.edge(a, b) > 1.5) return true
    }
    return false
  }
  const occludes = (x, z, h, r) =>
    focus.some(([a, b]) => {
      const d = (x - a + (z - b)) * 0.7071,
        side = Math.abs(x - a - (z - b)) * 0.7071
      return d > -r && d < h * 1.4 + 3 && side < r + 1.5
    })
  const furniture = places.flatMap((p) => furnish(p)).filter(([, x, z]) => inside(x, z, -10)),
    busy = furniture.map(([, x, z, , , r]) => [x, z, r])
  for (const [k, x, z, ry, s] of furniture) put(k, x, z, ry * rad, s)
  const DR = S.dense ?? 1,
    stage = S.fallback || 'fruit'
  for (const { trees } of blocks)
    for (const tr of trees) {
      if (
        !inside(tr.x, tr.z, 2) ||
        w.edge(tr.x, tr.z) > -2 ||
        clear.some(([a, b, R]) => Math.hypot(tr.x - a, tr.z - b) < R)
      )
        continue
      const st = S.stages[tr.id] || stage,
        base = tr.young ? 'mango_young' : tr.look ? 'mango_old_b' : 'mango_old',
        cut = occludes(tr.x, tr.z, tr.young ? 3 : 7.5, tr.young ? 1.6 : 4.4)
      put(base, tr.x, tr.z, tr.ry, tr.young ? 1 : 1.05, null, cut)
      const o = OVER[tr.young ? 'young' : 'old'][st]
      if (o) put(base + o, tr.x, tr.z, tr.ry, tr.young ? 1 : 1.05)
    }
  for (let z = Math.ceil((oz + 4) / 7) * 7; z < oz + size - 4; z += 7)
    for (let x = Math.ceil((ox + 4) / 7) * 7; x < ox + size - 4; x += 7) {
      const a = Math.floor(x / 7),
        b = Math.floor(z / 7),
        r = hash(a, b, 9),
        r2 = hash(a, b, 10),
        X = x + (hash(a, b, 11) - 0.5) * 4,
        Z = z + (hash(a, b, 12) - 0.5) * 4,
        s = w.edge(X, Z),
        B = w.ground(X, Z),
        ry = r2 * 6.283,
        sc = 0.85 + 0.35 * hash(a, b, 13),
        [rd] = w.road(X, Z)
      if (
        clear.some(([p, o, R]) => Math.hypot(X - p, Z - o) < R) ||
        busy.some(([p, o, R]) => Math.hypot(X - p, Z - o) < R) ||
        inBlock(X, Z, 6)
      )
        continue
      if (s > 0) {
        if (s < 4 && r < 0.1) put('kash_reeds', X, Z, ry, 0.8, 0)
        continue
      }
      if (rd < 2.2) continue
      if (s > -2.4) {
        if (r < 0.22) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (B === 4) {
        if ((a + b) % 2 === 0 && r < 0.82 * DR) {
          const cut = occludes(X, Z, 7.5, 4.4)
          put(r2 < 0.5 ? 'mango_old' : 'mango_old_b', X, Z, ry, sc * 0.95, null, cut)
          if (stage !== 'bare' && stage !== 'bags' && r2 > 0.35)
            put(
              (r2 < 0.5 ? 'mango_old' : 'mango_old_b') + (stage === 'bloom' ? '_bloom' : '_fruit'),
              X,
              Z,
              ry,
              sc * 0.95,
            )
        } else if (r > 0.97) put(r2 < 0.5 ? 'cow' : 'goat', X, Z, ry, 1.1)
        continue
      }
      if (B === 9) {
        const g = 4,
          gx = Math.round(X / g) * g,
          gz = Math.round(Z / g) * g
        for (const [u, v] of [
          [0, 0],
          [g, 0],
          [0, g],
          [g, g],
        ])
          if (
            hash(gx + u, gz + v, 5) < 0.8 * DR &&
            w.ground(gx + u, gz + v) === 9 &&
            !inBlock(gx + u, gz + v, 6) &&
            w.road(gx + u, gz + v)[0] > 2
          ) {
            put(
              'mango_young',
              gx + u,
              gz + v,
              hash(gx, gz, 6) * 6,
              0.95,
              null,
              occludes(gx + u, gz + v, 3, 1.6),
            )
            if (stage === 'bags' || stage === 'fruit' || stage === 'ripe')
              put(
                'mango_young' + (stage === 'bags' ? '_bags' : '_fruit'),
                gx + u,
                gz + v,
                hash(gx, gz, 6) * 6,
                0.95,
              )
          }
        continue
      }
      if (B === 3) {
        if (r < 0.5 && rd > 5 && s < -7) put('barind_plot', x, z, 0, 0.78, w.height(x, z) + 0.02)
        else if (r < 0.56 && !hides(X, Z, 11)) put('tal_palm', X, Z, ry, sc)
        else if (r < 0.6 && !hides(X, Z, 7)) put('date_palm', X, Z, ry, sc)
        else if (r > 0.985) put('goat', X, Z, ry, 1.1)
        continue
      }
      if (B === 1 || B === 8) {
        if (r < 0.8 && rd > 5 && s < -7) put('paddy_plot', x, z, 0, 0.86, w.height(x, z) + 0.02)
        else if (r < 0.84 && !hides(X, Z, 7)) put('date_palm', X, Z, ry, sc)
        else if (r < 0.88 && B === 8) put('egret', X, Z, ry, 1.4)
        continue
      }
      if (B === 2) {
        if (hides(X, Z, 6)) {
          if (r < 0.45) put('banana_clump', X, Z, ry, sc * 0.9)
          continue
        }
        if (r < 0.16 && rd > 4)
          put(r2 < 0.6 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4)
        else if (r < 0.46) put('mango_tree', X, Z, ry, sc)
        else if (r < 0.56) put('rain_tree', X, Z, ry, sc * 1.1)
        else if (r < 0.64) put('date_palm', X, Z, ry, sc)
        else if (r < 0.76) put('bamboo_clump', X, Z, ry, sc * 0.9)
        else if (r < 0.86) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === 7) {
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
      if (r < 0.3) put('kash_reeds', X, Z, ry, sc)
      else if (r > 0.97) put('cow', X, Z, ry, 1.15)
    }
  for (const [k, x, z, ry = 0, s = 1, y = null] of S.props || [])
    put(
      k,
      S.x + x,
      S.z + z,
      ry * rad,
      s,
      y === null ? Math.max(w.height(S.x + x, S.z + z), w.edge(S.x + x, S.z + z) > 0 ? 0 : -9) : y,
    )
  // Keep matrices in world space and reassign near, far and screen-door instances as the camera moves.
  const rows = [],
    d = new THREE.Object3D()
  await Promise.all([...new Set(Object.keys(inst).map((k) => k.split('|')[0]))].map(load))
  const sources = {}
  for (const [key, list] of Object.entries(inst)) {
    const k = key.split('|')[0]
    ;(sources[k] ||= []).push(...list)
  }
  for (const [k, list] of Object.entries(sources)) {
    const tree = /^mango_(old(_b)?|young)$/.test(k)
    cache[k].traverseVisible((o) => {
      if (!o.isMesh || ALT.includes(o.name)) return
      const canopy = tree && o.name.includes('canopy')
      const meshes = [0, 1, 2, ...(canopy ? [3] : [])].map((level) => {
        const im = new THREE.InstancedMesh(
          detail(o.geometry, level % 3),
          level === 3 ? cutMat : propMat,
          list.length,
        )
        im.castShadow = level < 2
        im.receiveShadow = true
        im.frustumCulled = false
        im.userData.keep = true
        scene.add(im)
        return im
      })
      rows.push({
        meshes,
        canopy,
        list: list.map(([x, y, z, ry, s]) => {
          d.position.set(x, y, z)
          d.rotation.set(0, ry, 0)
          d.scale.setScalar(s)
          d.updateMatrix()
          return { x, z, m: d.matrix.clone().multiply(o.matrixWorld) }
        }),
      })
    })
  }
  function update(x, z, view, aspect, low) {
    const wide = (view * aspect) / Math.SQRT2 + 14,
      deep = view * 1.225 + 22
    for (const { meshes, canopy, list } of rows) {
      for (const im of meshes) im.count = 0
      for (const item of list) {
        const dx = item.x - x,
          dz = item.z - z,
          f = dx + dz,
          b = dx - dz
        if (Math.abs(b) > wide || Math.abs(f) > deep * Math.SQRT2) continue
        const range = (dx * dx + dz * dz) * (low ? 2 : 1)
        const level =
          canopy && f > -6 && f < 23 && Math.abs(b) < 9 ? 3 : range < 324 ? 0 : range < 1225 ? 1 : 2
        const im = meshes[level]
        im.setMatrixAt(im.count++, item.m)
      }
      for (const im of meshes) {
        im.visible = im.count > 0
        im.instanceMatrix.needsUpdate = true
      }
    }
  }
  function dispose() {
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
      if (!o.isMesh || o.userData.keep) return
      o.geometry.dispose()
      if (o.material !== propMat) {
        if (o.material.isShaderMaterial) {
          o.material.uniforms.uS.value.dispose()
          o.material.uniforms.uT.value.dispose()
        }
        o.material.dispose()
      }
    })
  }
  return { w, scene, update, dispose }
}
