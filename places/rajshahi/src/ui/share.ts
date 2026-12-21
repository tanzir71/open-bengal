// From ../ambulance/src/ui/share.ts
import { count, homeName } from './text.en'
import { C } from './pixel.js'
import type { Row } from '../jobs/run'
export async function share(r: Row) {
  await document.fonts.ready
  const image = document.createElement('canvas')
  image.width = 960
  image.height = 540
  const g = image.getContext('2d')!
  g.fillStyle = C.ink
  g.fillRect(0, 0, 960, 540)
  const photo = new Image()
  photo.src = './orchard.jpg'
  await photo.decode()
  g.drawImage(photo, 480, 0, 600, 540)
  const line = (s: string, x: number, y: number, sz = 37.333, col = C.paper) => {
    g.fillStyle = col
    g.font = sz + 'px "Jersey 10"'
    g.fillText(s, x, y, 450)
  }
  line('Madhumas', 36, 78, 56)
  line(count(r.score, 'point'), 36, 168, 74.667, C.mustard)
  line(homeName(r.home) + ' · Season ' + r.seasons, 36, 240)
  line(Math.round(r.kgSold) + ' kg of mangoes sold', 36, 292)
  line(count(r.jobs, 'job') + ' · ' + r.dhaltaKg + ' kg dhalta', 36, 356)
  line(r.seed, 36, 420, 37.333, C.mint)
  line('© OpenStreetMap', 518, 489, 18.667)
  line('tanziro.com', 846, 524, 18.667)
  const a = document.createElement('a')
  a.download = 'madhumas.png'
  a.href = image.toDataURL()
  a.click()
}
