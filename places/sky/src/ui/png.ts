import { summary } from '../dispatch/tour'
import { map } from './parts'
import type { Front } from '../world/world'
type Summary = ReturnType<typeof summary>
import { C } from './pixel'
const TITLE = 'Pokkhiraj'
// A standalone printable export. The in-game share panel stays in the DOM.
export async function savePNG(r: Summary, front: Front) {
  await document.fonts.ready
  const c = document.createElement('canvas')
  c.width = 960
  c.height = 640
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.imageSmoothingEnabled = false
  g.fillStyle = C.ink
  g.fillRect(0, 0, 480, 320)
  g.strokeStyle = C.paper
  g.lineWidth = 2
  g.strokeRect(6, 6, 468, 308)
  g.fillStyle = C.paper
  g.font = '37.333px "Jersey 10"'
  g.fillText(TITLE, 24, 46)
  g.fillStyle = C.mustard
  g.textAlign = 'right'
  g.font = '56px "Jersey 10"'
  g.fillText(String(r.score), 456, 52, 208)
  g.textAlign = 'left'
  const [ox, oz] = front.box
  const chart = map
  if (r.track.length) {
    const xx = r.track.map((p) => p[0]),
      zz = r.track.map((p) => p[1])
    const s = Math.max(
      24,
      (Math.max(...xx) - Math.min(...xx)) / 400,
      (Math.max(...zz) - Math.min(...zz)) / 140,
    )
    const x = (Math.max(...xx) + Math.min(...xx)) / 2 / s - 240,
      z = (Math.max(...zz) + Math.min(...zz)) / 2 / s - 149
    g.save()
    g.beginPath()
    g.rect(24, 68, 432, 162)
    g.clip()
    g.fillStyle = C.teal
    g.fillRect(24, 68, 432, 162)
    g.drawImage(chart, ox / s - x, oz / s - z, (chart.width * 16) / s, (chart.height * 16) / s)
    g.beginPath()
    for (const [X, Z] of r.track) g.lineTo(Math.round(X / s - x), Math.round(Z / s - z))
    g.strokeStyle = C.ink
    g.lineWidth = 6
    g.stroke()
    g.strokeStyle = C.mustard
    g.lineWidth = 3
    g.stroke()
    const p = r.track.at(-1)!
    g.fillStyle = C.mustard
    g.fillRect(p[0] / s - x - 4, p[1] / s - z - 4, 8, 8)
    g.restore()
  }
  g.fillStyle = C.paper
  g.font = '27px "Jersey 15"'
  g.fillText(r.km + ' km · ' + r.held + ' posts held · ' + r.home + ' home', 24, 262)
  g.font = '18.667px "Jersey 10"'
  g.fillStyle = C.muted
  g.fillText(r.seed + ' · ' + front.en, 24, 294, 300)
  g.textAlign = 'right'
  g.fillText('tanziro.com', 456, 294)
  const a = document.createElement('a')
  a.download = 'pokkhiraj.png'
  a.href = c.toDataURL('image/png')
  a.click()
}
