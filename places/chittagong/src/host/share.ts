import type { Host } from '../district'
import { C } from '../district/ui/pixel.js'
import { LOGO } from '../district/ui/logo.js'
export async function share(h: Host, r: any) {
  const c = document.createElement('canvas')
  c.width = 1200
  c.height = 630
  const ctx = c.getContext('2d')!
  const art = new Image()
  art.src = h.assets.url('ctg-port/ui/bg_title.jpg')
  await Promise.all([art.decode(), document.fonts.ready])
  ctx.drawImage(art, 0, 0, 1200, 675)
  ctx.fillStyle = C.ink
  ctx.fillRect(0, 0, 488, 630)
  ctx.save()
  ctx.translate(48, 56)
  ctx.scale(8, 8)
  ctx.fillStyle = C.paper
  ctx.fill(new Path2D(LOGO.d))
  ctx.restore()
  ctx.font = "27px 'ctg-Jersey 15'"
  ctx.fillText('Chittagong Port · Bangladesh', 48, 295)
  ctx.font = "74.667px 'ctg-Jersey 10'"
  ctx.fillStyle = C.mustard
  ctx.fillText(Number(r.score).toLocaleString('en-US'), 48, 385)
  ctx.font = "37.333px 'ctg-Jersey 10'"
  ctx.fillStyle = C.paper
  ctx.fillText(`${r.jobs} shifts · ${r.ships} ships`, 48, 439)
  ctx.fillText(`${r.moves} moves · ${r.people} passengers`, 48, 480)
  ctx.font = "27px 'ctg-Jersey 15'"
  ctx.fillStyle = C.mint
  ctx.fillText(`Day ${r.days} · ${r.seed}`, 48, 561, 390)
  ctx.textAlign = 'right'
  ctx.font = "18.667px 'ctg-Jersey 10'"
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 3
  ctx.strokeText('tanziro.com', 1176, 614)
  ctx.fillStyle = C.paper
  ctx.fillText('tanziro.com', 1176, 614)
  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = 'high-water.png'
  a.click()
}
