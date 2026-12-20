import * as T from 'three'
// Collapse vertices into cells while retaining the source vertex colours.
export function simplify(input: T.BufferGeometry, divisions: number) {
  input.computeBoundingBox()
  const box = input.boundingBox!,
    size = box.getSize(new T.Vector3()),
    p = input.getAttribute('position'),
    c = input.getAttribute('color')
  const cells = new Map<number, number>(),
    verts: number[] = [],
    colors: number[] = [],
    counts: number[] = [],
    remap: number[] = [],
    indices: number[] = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const id =
      Math.round(((x - box.min.x) * divisions) / (size.x || 1)) * 10000 +
      Math.round(((y - box.min.y) * divisions) / (size.y || 1)) * 100 +
      Math.round(((z - box.min.z) * divisions) / (size.z || 1))
    let j = cells.get(id)
    if (j === undefined) {
      j = counts.length
      cells.set(id, j)
      counts.push(0)
      verts.push(0, 0, 0)
      colors.push(0, 0, 0)
    }
    remap.push(j)
    counts[j]++
    verts[j * 3] += x
    verts[j * 3 + 1] += y
    verts[j * 3 + 2] += z
    colors[j * 3] += c.getX(i)
    colors[j * 3 + 1] += c.getY(i)
    colors[j * 3 + 2] += c.getZ(i)
  }
  const src = input.getIndex(),
    faces = new Set<number>()
  for (let i = 0; i < (src?.count ?? p.count); i += 3) {
    const a = remap[src ? src.getX(i) : i],
      b = remap[src ? src.getX(i + 1) : i + 1],
      d = remap[src ? src.getX(i + 2) : i + 2]
    if (a === b || b === d || a === d) continue
    const face = a * 1e8 + b * 1e4 + d
    if (faces.has(face)) continue
    faces.add(face)
    indices.push(a, b, d)
  }
  for (let i = 0; i < verts.length; i++) {
    verts[i] /= counts[Math.floor(i / 3)]
    colors[i] /= counts[Math.floor(i / 3)]
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
