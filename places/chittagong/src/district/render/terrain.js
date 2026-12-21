// Port of the reference terrain, road ribbons and deterministic prop placement.
// A patch contains no lights, characters or clock. The view owns their lifetime.
import * as THREE from 'three'
import { BIOME, WATER, C, propMat, grade, waterMaterial, PAVE, BOX } from './look.js'
import { hash, noise, step, ROAD, QUAY_Y, G } from '../world/world.js'
const face = (dx, dz) => Math.atan2(dx, dz),
  sideways = (dx, dz) => Math.atan2(-dz, dx)
export function buildPatch(world, w, S, scene, M, queue, seaY) {
  const { size, x, z } = S,
    n = size / 4 + 1,
    ox = x - size / 2,
    oz = z - size / 2,
    P = world.port,
    inView = (a, b, pad = 0) => Math.abs(a - x) < size / 2 + pad && Math.abs(b - z) < size / 2 + pad
  const biome = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [k, C(v)])),
    bed = C('#8e8670'),
    mud = C('#9c9078'),
    wet = C('#7f7764'),
    deck = C(PAVE.deck)
  const inBlock = (x, z) =>
    P.blocks.find((b) => {
      const dx = x - b.a[0],
        dz = z - b.a[1],
        u = dx * b.dir[0] + dz * b.dir[1],
        v = dx * b.across[0] + dz * b.across[1]
      return u > -1 && u < b.bays * 6.45 + 1 && v > -1 && v < b.rows * 2.74 + 1
    })
  {
    // ground: 2 m facets. The port is one flat deck, the yard blocks a shade darker
    const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2).translate(S.x, 0, S.z),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const port = w.isPort(p.getX(i), p.getZ(i)),
        j = port ? 0 : 0.9,
        x = p.getX(i) + (hash(i, 1) - 0.5) * j,
        z = p.getZ(i) + (hash(i, 2) - 0.5) * j,
        s = w.edge(x, z),
        b = w.ground(x, z)
      p.setXYZ(i, x, w.height(x, z) + (s > 0 ? seaY : !port ? seaY * (1 - step(0, 16, -s)) : 0), z)
      if (port && s <= 0) {
        c.copy(deck)
        if (inBlock(x, z)) c.set(PAVE.yard)
        c.multiplyScalar(0.97 + 0.05 * noise(x * 0.08, z * 0.08))
      } else {
        c.copy(s > 0 ? bed : biome[b] || biome[1])
        if (s <= 0) c.lerp(mud, (1 - step(0, 6, -s)) * 0.9)
        if (s > -1.2 && s < 1.5) c.lerp(wet, 0.55)
        c.multiplyScalar(0.95 + 0.1 * hash(i, 3))
      }
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(
      g,
      grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    )
    m.receiveShadow = true
    scene.add(m)
  }
  {
    // water
    const sd = new Float32Array(n * n)
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) sd[r * n + c] = w.edge(ox + (c * size) / (n - 1), oz + (r * size) / (n - 1))
    const tex = (d, k, f) => {
      const x = new THREE.DataTexture(d, k, k, f, THREE.FloatType)
      x.minFilter = x.magFilter = THREE.LinearFilter
      x.needsUpdate = true
      return x
    }
    const [hex, clear] =
        WATER[S.water || (w.near.kind === 'anchorage' || w.near.key === 'mouth' ? 'sea' : 'river')],
      k = C(hex),
      tint = new Float32Array(16).map((_, i) => [k.r, k.g, k.b, 1][i % 4]),
      g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(
      g,
      waterMaterial({
        sdf: tex(sd, n, THREE.RedFormat),
        tint: tex(tint, 2, THREE.RGBAFormat),
        origin: new THREE.Vector2(ox, oz),
        size,
        amp: S.waves ?? 0.08,
        sun: new THREE.Vector3(...M.dir).normalize(),
        sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
        hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
        clear,
      }),
    )
    m.position.set(S.x, seaY, S.z)
    m.name = 'water'
    scene.add(m)
  }
  const box = (x, y, z, sx, sy, sz, color, ry = 0) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, sz),
      grade(new THREE.MeshLambertMaterial({ color })),
    )
    m.position.set(x, y, z)
    m.rotation.y = ry
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return m
  }
  {
    // the quay wall, its cap and a yellow edge, on every terminal
    for (const tm of P.terminals) {
      const [a, b] = tm.quay,
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        L = Math.hypot(dx, dz),
        cx = (a[0] + b[0]) / 2 - tm.inland[0] * 0.8,
        cz = (a[1] + b[1]) / 2 - tm.inland[1] * 0.8
      if (!inView(cx, cz, L / 2 + 40)) continue
      const ry = sideways(dx / L, dz / L)
      box(cx, QUAY_Y / 2 - 3, cz, L + 28, QUAY_Y + 6, 1.8, PAVE.wall, ry)
      box(cx + tm.inland[0] * 1.0, QUAY_Y + 0.05, cz + tm.inland[1] * 1.0, L + 28, 0.12, 0.5, PAVE.yellow, ry)
    }
  }
  {
    // roads and port lanes: ribbons on the ground, bridges over water
    const strip = (pts, width, col, lift, edgeCol, dash, cls) => {
      const Pz = [],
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
      let prev = null
      L.forEach((p, i) => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * width) / 2,
          nz = ((dx / l) * width) / 2
        if (!inView(p[0], p[1], -2) || ((cls === 'lane' || cls === 'road') && w.inDepot(...p))) {
          prev = null
          return
        }
        const e = w.edge(...p),
          hy = Math.max(w.height(...p), w.height(p[0] + nx, p[1] + nz), w.height(p[0] - nx, p[1] - nz)),
          y = (e > -2 ? Math.max(2.2, hy) : hy) + lift,
          cur = [[p[0] - nx, y, p[1] - nz], [p[0] + nx, y, p[1] + nz], e > -1]
        if (prev) {
          for (const v of [prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]]) {
            Pz.push(...v)
            const s = 0.97 + 0.06 * hash(i, 4)
            K.push(c.r * s, c.g * s, c.b * s)
          }
          if (edgeCol)
            for (const [a0, b0] of [
              [prev[0], cur[0]],
              [cur[1], prev[1]],
            ]) {
              const dn = cur[2] ? 1.2 : 0.6,
                ec = C(cur[2] ? '#b9b7ac' : edgeCol)
              for (const v of [
                a0,
                [a0[0], a0[1] - dn, a0[2]],
                b0,
                b0,
                [a0[0], a0[1] - dn, a0[2]],
                [b0[0], b0[1] - dn, b0[2]],
              ]) {
                Pz.push(...v)
                K.push(ec.r, ec.g, ec.b)
              }
            }
        }
        prev = cur
      })
      if (!Pz.length) return
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(Pz, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3))
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, propMat)
      m.receiveShadow = true
      scene.add(m)
      if (dash) {
        const D = []
        let k = 0
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1],
            b = pts[i],
            d = Math.hypot(b[0] - a[0], b[1] - a[1])
          for (let s = -k; s < d; s += dash)
            if (s >= 0) {
              const f = s / d,
                x = a[0] + (b[0] - a[0]) * f,
                z = a[1] + (b[1] - a[1]) * f
              if (inView(x, z, -4)) D.push([x, z, face(b[0] - a[0], b[1] - a[1])])
            }
          k = (k + d) % dash
        }
        const im = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.2, 0.04, 2.6),
            grade(new THREE.MeshLambertMaterial({ color: PAVE.line })),
            Math.max(1, D.length),
          ),
          o = new THREE.Object3D()
        D.forEach(([x, z, ry], i) => {
          o.position.set(x, Math.max(2.2, w.height(x, z)) + lift + 0.05, z)
          o.rotation.y = ry
          o.updateMatrix()
          im.setMatrixAt(i, o.matrix)
        })
        im.count = D.length
        im.frustumCulled = false
        scene.add(im)
      }
    }
    const LOOK = {
      main: ['#74787a', '#a59c84', 8],
      road: ['#87877f', '#a59c84', 0],
      lane: ['#aa977a', '#9c8a6c', 0],
      yard: [PAVE.lane, null, 9],
      quay: [PAVE.lane, null, 0],
      gate: ['#7c7f80', null, 6],
    }
    for (const r of w.lines)
      strip(
        r.p,
        ROAD[r.c],
        LOOK[r.c][0],
        ['yard', 'quay', 'gate'].includes(r.c) ? 0.03 : r.c === 'lane' ? 0.14 : 0.28,
        LOOK[r.c][1],
        LOOK[r.c][2],
        r.c,
      )
  }
  // ---------- what stands on each kind of ground, from a hash of the cell. Nothing here is stored.
  const put = (k, x, z, ry = 0, s = 1, y = null, tint = null) => {
    if (inView(x, z, 10)) queue(k, x, y ?? w.height(x, z), z, ry, s, tint)
  }
  const focus = [...(S.people || []), ...(S.cars || []), ...(S.boats || [])].map((o) => [
      S.x + (o.x || 0),
      S.z + (o.z || 0),
      o.keep || 5,
    ]),
    clear = (S.clear || []).map(([a, b, r]) => [S.x + a, S.z + b, r])
  // The camera looks toward -x, -z. A tall thing on its side of a person, a road or open water hides it, so it is not placed there.
  const hides = (x, z, h, r = 3) => {
    for (const [a, b] of focus) {
      const d = (x - a + (z - b)) * 0.7071,
        side = Math.abs(x - a - (z - b)) * 0.7071
      if (d > -r && d < h * 1.5 + 2 && side < r + 2) return true
    }
    if (clear.some(([a, b, R]) => Math.hypot(x - a, z - b) < R)) return true
    for (let d = 2; d < h * 1.3; d += 3) {
      const a = x - d * 0.707,
        b = z - d * 0.707
      if (w.road(a, b)[0] < -0.4 || w.edge(a, b) > 1.5 || w.isPort(a, b)) return true
    }
    return false
  }
  const DR = S.dense ?? 1
  for (let z = oz + 4; z < oz + size - 4; z += 8)
    for (let x = ox + 4; x < ox + size - 4; x += 8) {
      const a = Math.floor(x / 8),
        b = Math.floor(z / 8),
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
        Math.hypot(X - 5036, Z - 2233) < 31 ||
        w.isPort(X, Z) ||
        clear.some(([p, o, R]) => Math.hypot(X - p, Z - o) < R)
      )
        continue
      if (s > 0) continue
      if (rd < 2.2) continue
      if (s > -2.5) {
        if (r < 0.2) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (B === G.town) {
        if ((a + b) % 2 && rd > 5) {
          let k =
            r2 < 0.22
              ? 'office_a'
              : r2 < 0.34
                ? 'office_b'
                : r2 < 0.5
                  ? 'flats_a'
                  : r2 < 0.62
                    ? 'flats_b'
                    : r2 < 0.78
                      ? 'town_block_a'
                      : r2 < 0.9
                        ? 'town_block_c'
                        : 'market_row'
          const hgt = {
            office_a: 21,
            office_b: 31,
            flats_a: 18,
            flats_b: 25,
            town_block_a: 11,
            town_block_c: 8,
            market_row: 5,
          }[k]
          if (hides(X, Z, hgt, 6))
            k = hides(X, Z, 8, 5) ? (hides(X, Z, 4, 4) ? null : 'house_tin') : 'town_block_c'
          if (k)
            put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2 + (noise(X * 0.002, Z * 0.002) - 0.5) * 0.6, 0.95)
        } else if (r < 0.3 && !hides(X, Z, 7)) put('rain_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === G.trees || B === G.mangrove) {
        if (hides(X, Z, 7)) {
          if (r < 0.4) put('banana_clump', X, Z, ry, sc * 0.9)
          continue
        }
        if (r < 0.12 && rd > 4)
          put(r2 < 0.6 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4)
        else if (r < 0.46) put(B === G.mangrove ? 'keora_mangrove' : 'mango_tree', X, Z, ry, sc)
        else if (r < 0.6) put('rain_tree', X, Z, ry, sc * 1.1)
        else if (r < 0.74) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.82) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === G.hill) {
        if (!hides(X, Z, 9) && r < 0.7 * DR) put(r2 < 0.5 ? 'mango_tree' : 'rain_tree', X, Z, ry, sc * 1.1)
        continue
      }
      if (B === G.field) {
        if (r < 0.7 && rd > 5 && s < -7) put('paddy_plot', x, z, 0, 0.9, w.height(x, z) + 0.02)
        else if (r < 0.8 && !hides(X, Z, 7)) put('coconut_palm', X, Z, ry, sc)
        continue
      }
      if (B === G.mud) {
        if (r < 0.25) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (B === G.grass && r < 0.05 && !hides(X, Z, 7)) put('rain_tree', X, Z, ry, sc)
    }
  // ---------- the port: blocks of boxes and their cranes, sheds, lights, berths with cranes and ships
  const st = S.port || {},
    boxTint = (i, j, k) => BOX[Math.floor(hash(i, j, k) * BOX.length)]
  for (const b of P.blocks) {
    const mid = [
      b.a[0] + b.dir[0] * b.bays * 3.2 + b.across[0] * 8,
      b.a[1] + b.dir[1] * b.bays * 3.2 + b.across[1] * 8,
    ]
    if (!inView(...mid, b.bays * 3.4)) continue
    const fill = (st.fill ?? 0.62) * (b.id === st.block ? (st.blockFill ?? 1) : 1),
      ryB = face(...b.dir)
    const pairs = Math.floor(b.bays / 2)
    for (let i = 0; i < pairs; i++)
      for (let r = 0; r < b.rows; r++) {
        const hh = Math.max(
            0,
            Math.min(
              b.tiers,
              Math.round(
                fill * b.tiers +
                  (hash(i, r, b.bays * 7 + b.rows) - 0.5) * 3 -
                  (st.low && st.low.includes(b.id) ? 2 : 0),
              ),
            ),
          ),
          cx = b.a[0] + b.dir[0] * (i * 12.9 + 6.45) + b.across[0] * (r * 2.74 + 1.37),
          cz = b.a[1] + b.dir[1] * (i * 12.9 + 6.45) + b.across[1] * (r * 2.74 + 1.37)
        if (!inView(cx, cz, 10)) continue
        for (let k = 0; k < hh; k++)
          put('container_40', cx, cz, ryB, 1, QUAY_Y + k * 2.62, boxTint(i * 13 + Math.floor(cx), r, k))
      }
    const lineM = []
    for (let i = 0; i <= pairs; i++)
      lineM.push([
        b.a[0] + b.dir[0] * i * 12.9 + b.across[0] * b.rows * 1.37,
        b.a[1] + b.dir[1] * i * 12.9 + b.across[1] * b.rows * 1.37,
      ])
    for (const [x, z] of lineM) put('lane_line', x, z, face(...b.across), 1, QUAY_Y + 0.04)
    if (b.kind === 'rtg') {
      const bay =
          st.rtgAt && st.rtgAt[b.id] !== undefined
            ? st.rtgAt[b.id]
            : Math.floor(hash(b.bays, b.rows, 3) * pairs) * 12.9 + 6.45,
        x = b.a[0] + b.dir[0] * bay + b.across[0] * 10.2,
        z = b.a[1] + b.dir[1] * bay + b.across[1] * 10.2
      put('yard_crane', x, z, sideways(...b.across), 1, QUAY_Y)
      if (b.reefer)
        for (let i = 0; i < pairs; i += 2)
          put(
            'reefer_rack',
            b.a[0] + b.dir[0] * (i * 12.9 + 6) - b.across[0] * 1.2,
            b.a[1] + b.dir[1] * (i * 12.9 + 6) - b.across[1] * 1.2,
            face(...b.dir),
            1,
            QUAY_Y,
          )
    } else if (hash(b.bays, 4, 5) < 0.6)
      put(
        'reach_stacker',
        b.a[0] + b.dir[0] * 30 - b.across[0] * 7,
        b.a[1] + b.dir[1] * 30 - b.across[1] * 7,
        face(...b.across),
        1,
        QUAY_Y,
      )
  }
  for (const s of P.sheds) {
    const [a, b, , d] = s.p,
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = Math.hypot(dx, dz),
      ux = dx / L,
      uz = dz / L,
      mx = (a[0] + d[0]) / 2,
      mz = (a[1] + d[1]) / 2
    for (let u = 10; u < L - 8; u += 20) {
      const x = mx + ux * u,
        z = mz + uz * u
      if (inView(x, z, 20)) put('shed_bay', x, z, face(ux, uz), 1, QUAY_Y)
    }
  }
  for (const [x, z] of P.lights) if (inView(x, z, 10)) put('light_tower', x, z, 0, 1, QUAY_Y)
  for (const l of world.rails)
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        L = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (let s = 10; s < L; s += 20) {
        const x = a[0] + ((b[0] - a[0]) * s) / L,
          z = a[1] + ((b[1] - a[1]) * s) / L
        if (inView(x, z, 10) && w.edge(x, z) < 0)
          put('rail_track', x, z, face(b[0] - a[0], b[1] - a[1]), 1, w.height(x, z) + 0.02)
      }
    }
  // off-dock depots: a paved pad that follows the ground, the boxes in their blocks, a gate house
  for (const p of world.places)
    if (p.yard && inView(...p.yard.a, 220)) {
      const y = p.yard,
        at = (u, v) => [y.a[0] + y.dir[0] * u + y.across[0] * v, y.a[1] + y.dir[1] * u + y.across[1] * v]
      const pad = []
      for (let u = 4; u < y.len; u += 8)
        for (let v = 0; v < y.depth; v += 8) {
          const [x, z] = at(u, v)
          if (inView(x, z, 10)) pad.push([x, w.height(x, z) + 0.06, z])
        }
      if (pad.length) {
        const im = new THREE.InstancedMesh(
            new THREE.BoxGeometry(8.1, 0.12, 8.1),
            grade(new THREE.MeshLambertMaterial({ color: PAVE.yard })),
            pad.length,
          ),
          o = new THREE.Object3D()
        pad.forEach(([x, h, z], i) => {
          o.position.set(x, h, z)
          o.rotation.set(0, face(...y.dir), 0)
          o.updateMatrix()
          im.setMatrixAt(i, o.matrix)
        })
        im.receiveShadow = true
        scene.add(im)
      }
      y.stacks.forEach((s, k) => {
        for (let i = 0; i < Math.floor(s.bays / 2); i++)
          for (let r = 0; r < s.rows; r++) {
            const x = s.a[0] + y.dir[0] * (7 + i * 13) + y.across[0] * r * 2.74,
              z = s.a[1] + y.dir[1] * (7 + i * 13) + y.across[1] * r * 2.74,
              hh = Math.floor(hash(i, r, k + 50) * (s.tiers + 1))
            for (let t_ = 0; t_ < hh; t_++)
              put(
                'container_40',
                x,
                z,
                face(...y.dir),
                1,
                w.height(x, z) + 0.12 + t_ * 2.62,
                boxTint(i + 90, r + k * 3, t_),
              )
          }
      })
      put('gate_house', ...y.gate, sideways(...y.across), 0.6, w.height(...y.gate))
    }
  for (const g of P.gates) if (inView(...g.p, 30)) put('gate_house', ...g.p, sideways(...g.dir), 1, QUAY_Y)
  const ships = []
  for (const b of P.berths) {
    const mid = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2]
    if (!inView(...mid, 160)) continue
    for (const p of b.bollards) put('bollard', ...p, 0, 1, QUAY_Y)
    const there = b.kind === 'gantry' ? 'feeder' : 'geared_ship'
    if (there) ships.push({ b, k: there, mid })
    if (b.kind === 'gantry')
      for (const f of st.cranes?.[b.id] ?? [0.28, 0.68]) {
        const x = b.a[0] + (b.b[0] - b.a[0]) * f + b.out[0] * -3.5,
          z = b.a[1] + (b.b[1] - b.a[1]) * f + b.out[1] * -3.5
        put('quay_crane', x, z, face(...b.out), 1, QUAY_Y)
      }
  }
  {
    const gate = world.place('gate')
    if (inView(...gate.board, 30)) {
      put('job_board', ...gate.board, Math.PI * 0.75, 1, w.height(...gate.board))
      put('tea_stall', ...gate.stall, Math.PI * 0.75, 1, w.height(...gate.stall))
    }
  }
  for (const p of world.places) {
    if (p.pontoons)
      p.pontoons.forEach(([x, z], i) => {
        if (inView(x, z, 30)) put('pontoon_ghat', x, z, face(-p.ghat.out[0], -p.ghat.out[1]), 1, -0.4)
      })
    if (p.key === 'mouth' && inView(p.x, p.z, 40)) put('lighthouse', p.x, p.z, 0, 1.4)
    if (p.key === 'gate' && inView(p.x + 30, p.z - 40, 30))
      put('signal_mast', p.x + 30, p.z - 40, 0, 1, QUAY_Y)
  }

  return ships
}
