const BORDER = { mine: '#D8AE5A', disputed: '#E2502F', sale: '#F1EDDD' }
export function stitch(data, ox, oz, S, st) {
  const px = 5,
    n = 128 * px,
    c = document.createElement('canvas')
  c.width = c.height = n
  const x2 = c.getContext('2d')
  x2.putImageData(new ImageData(data, n, n), 0, 0)
  for (const t of st.things)
    if (t.plot) {
      const kind =
        t.plot.state === 'mine'
          ? 'mine'
          : t.plot.state === 'disputed'
            ? 'disputed'
            : S.sale?.includes(t.plot.id)
              ? 'sale'
              : null
      if (!kind) continue
      x2.save()
      x2.translate((t.x - ox) * px, (t.z - oz) * px)
      x2.rotate(-t.ry)
      x2.fillStyle = BORDER[kind]
      const hw = 9.2 * px,
        u = kind === 'mine' ? 1.5 : 2 // a tersa border: stepped diamonds
      for (let a = -hw; a <= hw; a += u * 6)
        for (const [X, Z] of [
          [a, -hw],
          [a, hw],
          [-hw, a],
          [hw, a],
        ])
          for (const [dx, dz, w, h] of [
            [-u * 0.5, -u * 1.5, u, u * 3],
            [-u * 1.5, -u * 0.5, u * 3, u],
          ])
            x2.fillRect(X + dx, Z + dz, w, h)
      x2.restore()
    }

  return c
}
