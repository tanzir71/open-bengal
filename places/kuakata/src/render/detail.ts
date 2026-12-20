import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
// Weld a coarse grid, discarding collapsed triangles and retaining the original face colours.
function cluster(src: BufferGeometry, n: number) {
  src.computeBoundingBox()
  const size = src.boundingBox!.getSize(new Vector3()),
    pitch = Math.max(size.x, size.y, size.z) / n
  const p = src.attributes.position,
    c = src.attributes.color
  const points: number[] = [],
    colors: number[] = [],
    step = new Vector3(),
    coords: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      step
        .fromBufferAttribute(p, i + k)
        .divideScalar(pitch)
        .round()
        .multiplyScalar(pitch)
      step.toArray(coords, k * 3)
    }
    if (same(coords, 0, 3) || same(coords, 0, 6) || same(coords, 3, 6)) continue
    points.push(...coords)
    for (let j = i; j < i + 3; j++) colors.push(c.getX(j), c.getY(j), c.getZ(j))
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  g.computeVertexNormals()
  return g
}
function same(a: number[], i: number, j: number) {
  return a[i] === a[j] && a[i + 1] === a[j + 1] && a[i + 2] === a[j + 2]
}
export function detailLevels(g: BufferGeometry) {
  if (g.attributes.position.count < 120) return [g]
  return [g, cluster(g, 22), cluster(g, 10)]
}
