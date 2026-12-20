import type { World } from '../rules/world'
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  INK = hex('#14223A')
export const LAND = Object.fromEntries(
  Object.entries({
    sand: '#E6DBB8',
    forest: '#7FA082',
    mangrove: '#5E8B73',
    grass: '#BCC596',
    town: '#BBA48F',
    village: '#A9B98A',
    field: '#C6CB9B',
  }).map(([k, v]) => [k, hex(v)]),
)
const WATER = [
  [1.6, '#B4DBD3'],
  [3.2, '#8CC4C6'],
  [6, '#62A5B5'],
  [10, '#448AA3'],
  [60, '#33728F'],
  [1e9, '#1C4A6A'],
].map(([d, c]) => [Number(d), hex(String(c))] as const)

/** One colour per pixel: six depths, the kind of land, an ink shoreline, and dots where a bar dries at low water. */
export function chart(world: World, x0: number, z0: number, w: number, h: number, m: number) {
  const px = new Uint8ClampedArray(w * h * 4),
    land = new Uint8Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      land[j * w + i] = world.edge(x0 + (i + 0.5) * m, z0 + (j + 0.5) * m) <= 0 ? 1 : 0
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i,
        x = x0 + (i + 0.5) * m,
        z = z0 + (j + 0.5) * m
      let c
      if (land[k])
        c =
          (i && !land[k - 1]) ||
          (i < w - 1 && !land[k + 1]) ||
          (j && !land[k - w]) ||
          (j < h - 1 && !land[k + w])
            ? INK
            : LAND[world.ground(x, z)] || LAND.sand
      else {
        const d = world.depth(x, z)
        c =
          world.edge(x, z, -1.2) < 0 && world.coast(x, z) > 60
            ? (i + j) % 2
              ? LAND.sand
              : WATER[0][1]
            : WATER.find((q) => d < q[0])![1]
      }
      px.set(c, k * 4)
      px[k * 4 + 3] = 255
    }
  return px
}

const cache = new Map<string, ImageData>()
export function drawMap(world: World, canvas: HTMLCanvasElement, x: number, z: number, m = 12) {
  const ctx = canvas.getContext('2d')!,
    l = Math.floor(x / m) - canvas.width / 2,
    t = Math.floor(z / m) - canvas.height / 2
  for (let i = Math.floor(l / 64) * 64; i < l + canvas.width; i += 64)
    for (let j = Math.floor(t / 64) * 64; j < t + canvas.height; j += 64) {
      const key = world.seed + ':' + m + ':' + i + ',' + j
      let block = cache.get(key)
      if (!block) {
        block = new ImageData(chart(world, i * m, j * m, 64, 64, m), 64)
        cache.set(key, block)
        if (cache.size > 120) cache.delete(cache.keys().next().value!)
      }
      ctx.putImageData(block, i - l, j - t)
    }
  ctx.fillStyle = '#14223a'
  for (const p of world.places(x, z, m * canvas.width))
    if (p.kind === 'port') {
      ctx.fillRect(p.x / m - l - 2, p.z / m - t - 2, 5, 5)
      ctx.fillStyle = '#F3C34F'
      ctx.fillRect(p.x / m - l - 1, p.z / m - t - 1, 3, 3)
      ctx.fillStyle = '#14223a'
    }
}
