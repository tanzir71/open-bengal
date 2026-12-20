import type { State } from '../sim/voyage'
import { C } from './pixel.js'
export function saveCard(r: State) {
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')!
  c.width = 896
  c.height = 630
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = C.ink
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = C.paper
  ctx.fillRect(16, 16, 864, 598)
  const line = (text: string, x: number, y: number, size = 37.333, ink = C.ink) => {
    ctx.fillStyle = ink
    ctx.font = size + 'px "Jersey 10"'
    ctx.fillText(text, x, y)
  }
  line('Kuakata', 48, 84, 56)
  line(r.seed, 580, 80)
  line('Tk ' + r.earned.toLocaleString('en'), 48, 162, 74.667)
  ctx.drawImage(document.getElementById('route') as HTMLCanvasElement, 48, 182, 800, 304)
  line(
    r.stats.days +
      ' days   ' +
      Math.round(r.stats.kg) +
      ' kg   ' +
      r.stats.storms +
      ' storms   ' +
      Math.round(r.stats.km) +
      ' km',
    48,
    533,
  )
  line('Bay of Bengal · ' + r.season + (r.gentle ? ' · gentle' : ''), 48, 588, 27)
  ctx.textAlign = 'right'
  line('tanziro.com', 848, 588, 27)
  const link = document.createElement('a')
  link.download = 'Kuakata-' + r.seed + '.png'
  link.href = c.toDataURL()
  link.click()
}
