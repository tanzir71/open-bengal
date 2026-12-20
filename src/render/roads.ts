// The tar, its paint, the rails and the piers, one mesh for every 96 m of road. Port of the parts marked ROAD in reference/lookdev/main.js.
import * as THREE from 'three'
import { C, grade } from './look'
import { hash } from '../world/world'
import { ROAD, type Road, type Roads } from '../world/roads'
import type { Batches } from './models'

const SPAN = 96,
  mat = grade(
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  ),
  TAR = C('#767a78'),
  WHITE = C('#d9d8cc'),
  YELLOW = C('#dcc27a'),
  KERB = C('#a9a68f'),
  RAIL = C('#c9c8bd'),
  GIRDER = C('#a5a69d')

function span(roads: Roads, r: Road, a: number, b: number) {
  const V: number[] = [],
    Q: number[] = [],
    tri = (p: number[][], c: THREE.Color, g = 1) => {
      for (const [x, y, z] of p) (V.push(x, y, z), Q.push(c.r * g, c.g * g, c.b * g))
    },
    quad = (A: number[], B: number[], D: number[], E: number[], c: THREE.Color, g = 1) => tri([A, B, D, B, E, D], c, g),
    at = (s: number, off: number, lift: number) => {
      const p = roads.point(r, s, off)
      return [p.x, ROAD.topM + roads.deck(r, s) + lift, p.z]
    }
  const ribbon = (u0: number, u1: number, c: THREE.Color, lift = 0, dash = 0) => {
    // dashes count from the start of the road, so they meet across two spans
    for (let s = dash ? Math.ceil(a / (dash * 2)) * dash * 2 : a; s < b; s += dash ? dash * 2 : 6) {
      const e = Math.min(r.len, dash ? s + dash : Math.min(b, s + 6))
      quad(
        at(s, u0, lift),
        at(s, u1, lift),
        at(e, u0, lift),
        at(e, u1, lift),
        c,
        dash ? 1 : 0.97 + 0.06 * hash(s | 0, r.i, 5),
      )
    }
  }
  const h = r.half
  // A round of tar at each end, so roads that meet at an angle leave no gap between them
  for (const s of [a === 0 ? 0 : -1, b >= r.len ? r.len : -1]) {
    if (s < 0) continue
    const [x, y, z] = at(s, 0, -0.03)
    for (let i = 0; i < 16; i++) {
      const u = (i * Math.PI) / 8,
        v = ((i + 1) * Math.PI) / 8
      tri(
        [
          [x, y, z],
          [x + h * Math.cos(v), y, z + h * Math.sin(v)],
          [x + h * Math.cos(u), y, z + h * Math.sin(u)],
        ],
        TAR,
      )
    }
  }
  ribbon(-h, h, TAR)
  for (const g of [-1, 1]) {
    const edge = g * (h - ROAD.shoulderM)
    ribbon(edge - 0.08, edge + 0.08, WHITE, 0.03)
    for (let l = 1; l < r.lanes; l++) {
      const x = g * (ROAD.medianM / 2 + l * ROAD.laneM)
      ribbon(x - 0.08, x + 0.08, WHITE, 0.03, 3)
    }
  }
  if (r.lanes === 1) ribbon(-0.09, 0.09, YELLOW, 0.03, 3)
  else ribbon(-ROAD.medianM / 2, ROAD.medianM / 2, KERB, 0.05)
  for (const [w0, w1] of r.bridges) {
    for (let s = Math.max(a, w0 - 14); s < Math.min(b, w1 + 14); s += 6) {
      const e = Math.min(b, w1 + 14, s + 6)
      for (const g of [-1, 1]) {
        const o = g * (h + 0.1)
        quad(at(s, o, 0), at(s, o, 0.85), at(e, o, 0), at(e, o, 0.85), RAIL)
        quad(at(s, o, 0.85), at(s, o + g * 0.3, 0.85), at(e, o, 0.85), at(e, o + g * 0.3, 0.85), RAIL)
        quad(
          at(s, o + g * 0.3, 0.85),
          at(s, o + g * 0.3, -1.4),
          at(e, o + g * 0.3, 0.85),
          at(e, o + g * 0.3, -1.4),
          GIRDER,
        )
      }
    }
    for (let s = w0 + 8; s < w1; s += 26) {
      if (s < a || s >= b) continue
      const y = ROAD.topM + roads.deck(r, s)
      for (const g of r.lanes > 1 ? [-0.55, 0.55] : [0]) {
        const p = roads.point(r, s, g * h)
        for (let i = 0; i < 8; i++) {
          const u = (i * Math.PI) / 4,
            v = ((i + 1) * Math.PI) / 4,
            X = (t: number) => p.x + 1.2 * Math.cos(t),
            Z = (t: number) => p.z + 1.2 * Math.sin(t)
          quad([X(u), y - 1, Z(u)], [X(v), y - 1, Z(v)], [X(u), -6, Z(u)], [X(v), -6, Z(v)], GIRDER)
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3))
  geo.computeVertexNormals()
  const n = geo.attributes.normal as THREE.BufferAttribute // quads are wound either way: light them all from above
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
  const mesh = new THREE.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

export class RoadMeshes {
  private spans = new Map<number, { mesh: THREE.Mesh; r: Road; a: number }>()
  private last = -1
  private readonly point = { x: 0, z: 0, yaw: 0 }
  constructor(
    readonly scene: THREE.Scene,
    readonly roads: Roads,
  ) {}
  /** Keep the road around a point built, and drop what is behind */
  stream(x: number, z: number, reachM: number) {
    const here = Math.round(x / 32) + 4096 * Math.round(z / 32)
    if (here === this.last) return
    this.last = here
    const want = new Set<number>()
    for (let u = -reachM; u <= reachM; u += 32)
      for (let v = -reachM; v <= reachM; v += 32) {
        const n = this.roads.near(x + u, z + v)
        if (n) want.add(n.r.i * 4096 + Math.floor(n.s / SPAN))
      }
    for (const [k, o] of this.spans)
      if (!want.has(k)) (this.scene.remove(o.mesh), o.mesh.geometry.dispose(), this.spans.delete(k))
    for (const k of want) {
      if (this.spans.has(k)) continue
      const r = this.roads.roads[Math.floor(k / 4096)],
        a = (k % 4096) * SPAN,
        mesh = span(this.roads, r, a, Math.min(r.len, a + SPAN))
      this.spans.set(k, { mesh, r, a })
      this.scene.add(mesh)
    }
  }
  /** Bushes down the middle of the dual roads */
  put(b: Batches, near: (x: number, z: number) => boolean) {
    for (const { r, a } of this.spans.values()) {
      if (r.lanes < 2) continue
      for (let s = a; s < Math.min(r.len, a + SPAN); s += 4) {
        if (hash(s, r.i, 2) > 0.8) continue
        const p = this.roads.point(r, s, 0, this.point)
        if (near(p.x, p.z))
          b.put('bush', p.x, 1.6 + this.roads.deck(r, s), p.z, hash(s, r.i, 3) * 6.28, 0.62 + 0.25 * hash(s, r.i, 4))
      }
    }
  }
}
