import * as T from 'three'
import { propMat } from './look.js'
type Entry = [number, number, number, number, number, unknown, number[]?]
const cache = new WeakMap<T.BufferGeometry, T.BufferGeometry[]>()
// Reuse one mesh for each level. Collapse nearby vertices, keeping original face colours.
function simplify(g: T.BufferGeometry, bins: number) {
  const p = g.getAttribute('position'),
    grid = new Map<number, number>(),
    points = new Uint32Array(p.count)
  g.computeBoundingBox()
  const box = g.boundingBox!,
    size = box.getSize(new T.Vector3())
  for (let i = 0; i < p.count; i++) {
    const a = Math.round(((p.getX(i) - box.min.x) * bins) / (size.x || 1)),
      b = Math.round(((p.getY(i) - box.min.y) * bins) / (size.y || 1)),
      c = Math.round(((p.getZ(i) - box.min.z) * bins) / (size.z || 1))
    const id = (a * 64 + b) * 64 + c
    if (!grid.has(id)) grid.set(id, i)
    points[i] = grid.get(id)!
  }
  const index: number[] = [],
    at = (i: number) => (g.index ? g.index.getX(i) : i)
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const a = points[at(i)],
      b = points[at(i + 1)],
      c = points[at(i + 2)]
    if (a !== b && a !== c && b !== c) index.push(a, b, c)
  }
  if (index.length < 12) return g
  const out = new T.BufferGeometry()
  for (const [key, a] of Object.entries(g.attributes)) out.setAttribute(key, a)
  out.setIndex(index)
  return out
}
export function batch(scene: T.Group, obj: T.Mesh, list: Entry[], x: number, z: number, view: number) {
  const g = obj.geometry
  if (!cache.has(g)) cache.set(g, [g, simplify(g, 16), simplify(g, 7)])
  const levels = cache.get(g)!,
    mobile = innerWidth <= 900,
    dummy = new T.Object3D(),
    buckets: Entry[][] = [[], [], []]
  for (const row of list) {
    const dx = row[0] - x,
      dz = row[2] - z,
      r = Math.hypot(dx, dz)
    if (
      Math.abs(dx - dz) * 0.707 > view * 0.5 * (innerWidth / innerHeight) + 33 ||
      Math.abs(dx + dz) * 0.408 > view * 0.5 + 24
    )
      continue
    buckets[r < (mobile ? 18 : 28) ? 0 : r < (mobile ? 32 : 48) ? 1 : 2].push(row)
  }
  buckets.forEach((rows, level) => {
    if (!rows.length) return
    const im = new T.InstancedMesh(levels[level], propMat, rows.length)
    im.castShadow = level === 0 || (!mobile && level === 1)
    im.receiveShadow = true
    rows.forEach(([a, y, b, ry, s, , xyz], i) => {
      dummy.position.set(a, y, b)
      dummy.rotation.y = ry
      if (xyz) dummy.scale.fromArray(xyz)
      else dummy.scale.setScalar(s)
      dummy.updateMatrix()
      im.setMatrixAt(i, dummy.matrix.multiply(obj.matrixWorld))
    })
    scene.add(im)
  })
}
