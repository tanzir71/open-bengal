import type { Game } from '../game'
import { C, weave } from './pixel'
import { download, count } from './screens'
export async function saveCard(g: Game) {
  const c = document.createElement('canvas'),
    r = g.run
  c.width = 720
  c.height = 420
  const ctx = c.getContext('2d')!
  ctx.fillStyle = C.ink
  ctx.fillRect(0, 0, 720, 420)
  const edge = new Image(),
    boat = new Image()
  edge.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(weave(720).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  boat.src = './img/big_engine_nouka.png'
  await Promise.all([edge.decode(), boat.decode(), document.fonts.ready])
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(edge, 0, 0)
  ctx.drawImage(boat, 700 - boat.width, 68)
  const write = (text: string, x: number, y: number, size: number, color = C.paper) => {
    ctx.font = size + 'px "Jersey 10"'
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  write('Rangamati', 36, 98, 56)
  write('Tk ' + r.earned, 36, 188, 74.667, C.lamp)
  write(
    count(g.day - 1, 'day') +
      '     ' +
      count(r.stats.jobs, 'job') +
      '     ' +
      count(r.stats.people, 'person', 'people'),
    36,
    255,
    37.333,
  )
  write(
    Math.round(r.stats.kg) + ' kg of fish     ' + Object.keys(r.cards).length + ' postcards',
    36,
    299,
    37.333,
  )
  write('Run seed  ' + r.seed, 36, 380, 18.667, C.muted)
  ctx.textAlign = 'right'
  ctx.globalAlpha = 0.8
  write('tanziro.com', 696, 404, 18.667)
  c.toBlob((file) => {
    if (file) download('rangamati-' + r.seed + '.png', file)
  })
}
