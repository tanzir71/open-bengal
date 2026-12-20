// Copied from places/sky/src/ui/chart.ts. Not changed.
import type { World } from '../world/world'
// The 8-bit chart, drawn in the browser from chunk data. The board, the chart window and the share card all use this. Port to src/ui/chart.ts.
const hex = (h: string) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
]
const [PAPER, SHADE, MINT, MINT2, SAND, ROSE, TEAL, TEAL2, INK, RED, FAR, FARW] = [
  '#EFE8D0',
  '#DDD5B6',
  '#A9CFB6',
  '#8FC3AB',
  '#E3CE98',
  '#E0896B',
  '#1E7A78',
  '#2B8F8A',
  '#0E2A2E',
  '#C2472B',
  '#CFC7A6',
  '#8FA7A0',
].map(hex)
/** world: from lookdev/world.js. x0, z0: top left in game metres. mpp: game metres per chart pixel. Returns a canvas of w x h chart pixels: show it at twice the size, image-rendering pixelated. */
export function chart(world: World, x0: number, z0: number, mpp: number, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!,
    im = g.createImageData(w, h),
    wat = new Uint8Array(w * h),
    own = new Uint8Array(w * h),
    col = new Array(w * h)
  const n = Math.max(1, Math.round(mpp / 8))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        X = x0 + x * mpp,
        Z = z0 + y * mpp
      let s = 0
      const k: Record<number, number> = {}
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          const u = X + b * 8,
            v = Z + a * 8,
            bio = world.cell(u, v, 2)
          if (world.cell(u, v, 0) > 128) s++
          else k[bio] = (k[bio] || 0) + 1
        }
      wat[i] = s / (n * n) > 0.4 ? 1 : 0
      own[i] = world.reg('country', X, Z) === 1 ? 1 : 0
      const b = +(Object.entries(k).sort((p, q) => q[1] - p[1])[0]?.[0] || 1)
      let o = (x * 7 + y * 13) % 61 === 0 ? SHADE : PAPER
      if (b === 2 && (x * 5 + y * 3) % 11 < 2) o = MINT
      if (b === 3 || b === 4) o = (x + y * 2) % 4 ? MINT : MINT2
      if (b === 6 || b === 9) o = SAND
      if (b === 8) o = ROSE
      col[i] = o
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let o = col[i]
      if (wat[i]) o = y && !wat[i - w] ? INK : y % 6 === 0 && (x + (y / 6) * 5) % 14 < 4 ? TEAL2 : TEAL
      if (!own[i]) o = wat[i] ? FARW : (x + y) % 4 ? FAR : SHADE
      if (
        (x && own[i] !== own[i - 1]) ||
        (y && own[i] !== own[i - w]) ||
        (x > 1 && own[i - 1] !== own[i - 2]) ||
        (y > 1 && own[i - w] !== own[i - 2 * w])
      )
        if ((x + y) % 8 < 5) o = RED
      im.data.set([...o, 255], i * 4)
    }
  g.putImageData(im, 0, 0)
  return c
}
