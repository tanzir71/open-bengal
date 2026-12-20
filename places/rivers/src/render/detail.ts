import * as T from 'three'
// Cluster the vertices of distant props in local space, retaining flat face colours.
export function simplify(g: T.BufferGeometry, grid: number) {
  const { position: p, color: c } = g.attributes
  const points: number[] = [],
    colors: number[] = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    d = new T.Vector3()
  const snap = (v: T.Vector3, i: number) =>
    v.fromBufferAttribute(p, i).divideScalar(grid).round().multiplyScalar(grid)
  for (let i = 0; i < p.count; i += 3) {
    snap(a, i)
    snap(b, i + 1)
    snap(d, i + 2)
    if (a.equals(b) || b.equals(d) || d.equals(a)) continue
    points.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z)
    for (let j = i; j < i + 3; j++) colors.push(c.getX(j), c.getY(j), c.getZ(j))
  }
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  out.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  out.computeVertexNormals()
  return out
}
