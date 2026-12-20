import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
// Eliminate narrow trim before simplifying a distant silhouette into coloured tiers.
export function levels(g: THREE.BufferGeometry, people: boolean, building: boolean) {
  const p = g.getAttribute('position'),
    c = g.getAttribute('color'),
    indices = g.getIndex()
  const a = new THREE.Vector3(),
    b = a.clone(),
    d = a.clone(),
    small: number[] = []
  const sample = (i: number) => (indices ? indices.getX(i) : i)
  for (let i = 0; i < (indices?.count ?? p.count); i += 3) {
    const A = sample(i),
      B = sample(i + 1),
      D = sample(i + 2)
    a.fromBufferAttribute(p, A)
    b.fromBufferAttribute(p, B)
    d.fromBufferAttribute(p, D)
    if (b.sub(a).cross(d.sub(a)).lengthSq() > (people ? 0.000001 : building ? 0.003 : 0.00001))
      small.push(A, B, D)
  }
  const medium = g.clone()
  if (small.length) medium.setIndex(small)
  g.computeBoundingBox()
  const box = g.boundingBox!,
    height = box.max.y - box.min.y
  const pieces: THREE.BufferGeometry[] = [],
    slices = people ? 4 : building ? 3 : 4
  for (let j = 0; j < slices; j++) {
    const lo = box.min.y + (j * height) / slices,
      hi = lo + height / slices,
      extent = new THREE.Box3(),
      color = new THREE.Color(0)
    let count = 0
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) >= lo - 0.001 && p.getY(i) <= hi + 0.001) {
        extent.expandByPoint(a.fromBufferAttribute(p, i))
        color.r += c.getX(i)
        color.g += c.getY(i)
        color.b += c.getZ(i)
        count++
      }
    if (!count) continue
    color.multiplyScalar(1 / count)
    extent.getSize(b)
    extent.getCenter(a)
    const part = new THREE.BoxGeometry(Math.max(0.04, b.x), hi - lo, Math.max(0.04, b.z)).translate(
      a.x,
      (hi + lo) / 2,
      a.z,
    )
    const values = new Float32Array(72)
    for (let i = 0; i < 72; i += 3) color.toArray(values, i)
    part.setAttribute('color', new THREE.BufferAttribute(values, 3))
    pieces.push(part)
  }
  return [g, medium, pieces.length ? mergeGeometries(pieces) : medium]
}
