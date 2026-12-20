import { drawMap } from './chart'
import { C } from './pixel.js'
import type { Voyage } from '../sim/voyage'
import type { Point } from '../rules/world'
import { BOAT } from '../rules/tuning'
export function chartView(g: Voyage, c: HTMLCanvasElement, x: number, z: number, m: number, mark?: Point) {
  const ctx = c.getContext('2d')!,
    r = g.run,
    b = r.boat,
    W = c.width,
    H = c.height
  const X = (p: Point) => Math.round((p.x - x) / m + W / 2),
    Z = (p: Point) => Math.round((p.z - z) / m + H / 2)
  drawMap(g.world, c, x, z, m)
  const seen = r.track.filter((_, i) => i % 6 === 0).concat(b)
  ctx.fillStyle = C.ink
  for (let j = 0; j < H; j += 4)
    for (let i = 0; i < W; i += 4) {
      const a = x + (i - W / 2) * m,
        d = z + (j - H / 2) * m
      if (!g.world.real(a, d) && !seen.some((q) => (a - q.x) ** 2 + (d - q.z) ** 2 < 1500 ** 2))
        ctx.fillRect(i, j, 4, 4)
    }
  ctx.strokeStyle = C.paper
  ctx.beginPath()
  ctx.arc(X(b), Z(b), (((b.diesel + b.cans * 10) / BOAT.literPerKm) * 50) / m, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  for (const p of r.track) ctx.lineTo(X(p), Z(p))
  ctx.stroke()
  ctx.font = '18.667px "Jersey 10"'
  const dot = (p: Point, label: string, color: string) => {
    const i = X(p),
      j = Z(p)
    ctx.fillStyle = C.ink
    ctx.fillRect(i - 3, j - 3, 7, 7)
    ctx.fillStyle = color
    ctx.fillRect(i - 2, j - 2, 5, 5)
    if (!label) return
    const l = ctx.measureText(label).width
    ctx.fillStyle = C.ink
    ctx.fillRect(i + 4, j - 14, l + 4, 17)
    ctx.fillStyle = color
    ctx.fillText(label, i + 6, j)
  }
  const used: Point[] = []
  for (const p of g.world.places(x, z, m * 220)) {
    if (!g.world.real(p.x, p.z) && !seen.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1500)) continue
    const label =
      (p.kind === 'port' || p.id === 'kuakata' || p.id === 'bijoy' || m < 10) &&
      !used.some((q) => Math.abs(Z(p) - Z(q)) < 16 && Math.abs(X(p) - X(q)) < 95)
    if (label) used.push(p)
    dot(p, label ? p.en : '', p.kind === 'port' ? C.mustard : C.mint)
  }
  for (const s of r.rig.stakes) dot(s, 'Stake', C.mint)
  for (const p of r.notes) dot(p, p.text, C.sky)
  if (g.job) dot(g.job, g.job.at, C.mustard)
  if (r.rig.news > r.t && g.shoals[0]) dot(g.shoals[0], 'Shoal', C.mint)
  if (mark) dot(mark, 'Mark', C.paper)
  dot(b, '', C.paper)
}
