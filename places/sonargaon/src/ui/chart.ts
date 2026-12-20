import { road, wet } from '../world/world.js'
import { places } from '../world/map'
import type { XY } from '../jobs/types'
import type { Walker } from '../sim/walk'
export function chart(canvas: HTMLCanvasElement, p: Walker, target?: XY, full = false) {
  const c = canvas.getContext('2d')!,
    w = canvas.width,
    h = canvas.height
  const scale = full ? 4 : 2,
    ox = full ? -231 : Math.round(p.x / scale) - w / 2,
    oz = full ? -120 : Math.round(p.z / scale) - h / 2
  for (let i = 0; i < w; i++)
    for (let j = 0; j < h; j++) {
      const x = (ox + i) * scale,
        z = (oz + j) * scale
      c.fillStyle = road(x, z) > 0 ? '#eee5cc' : wet(x, z) > 0 ? '#5094ae' : '#758665'
      c.fillRect(i, j, 1, 1)
    }
  c.beginPath()
  for (const a of p.pins) c.lineTo(a.x / scale - ox, a.z / scale - oz)
  c.strokeStyle = '#f6c24a'
  c.lineWidth = 2
  c.stroke()
  for (const a of places()) {
    c.fillStyle = a.kind === 'loom' ? '#ffcc55' : '#1b2342'
    c.fillRect(a.x / scale - ox - 2, a.z / scale - oz - 2, 5, 5)
  }
  if (full) {
    c.font = '18.667px "Jersey 10"'
    c.fillStyle = '#1b2342'
    for (const a of places())
      if (['loom', 'mosque', 'ferry', 'haat', 'kachari', 'sardar'].includes(a.kind))
        c.fillText(a.name, a.x / scale - ox - 24, a.z / scale - oz - 6)
  }
  if (target) {
    c.strokeStyle = '#ffcf63'
    c.lineWidth = 3
    c.beginPath()
    c.arc(
      Math.max(6, Math.min(w - 6, target.x / scale - ox)),
      Math.max(6, Math.min(h - 6, target.z / scale - oz)),
      6,
      0,
      2 * Math.PI,
    )
    c.stroke()
  }
  c.fillStyle = 'white'
  c.fillRect(p.x / scale - ox - 3, p.z / scale - oz - 3, 7, 7)
}
