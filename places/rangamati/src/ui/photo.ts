import { moon } from '../jobs/calendar'
import { cardFor } from '../jobs/cards'
import { act } from '../jobs/run'
import type { Game } from '../game'
import { el } from './hud'
export type Photo = { name: string; image: string }
export function album(g: Game): Record<string, Photo> {
  return g.saves.settings().album ?? {}
}
export function capture(g: Game) {
  const r = g.run,
    p = g.at
  if (!p) return
  const card = cardFor(g.atlas.site(p.id), r.day, { hour: r.hour % 24, sky: g.sky, moon: moon(r.day) })
  const c = document.createElement('canvas')
  c.width = 116
  c.height = 76
  const ctx = c.getContext('2d')!,
    scene = el('world') as HTMLCanvasElement,
    w = scene.width,
    h = scene.height
  const scale = Math.min(w / c.width, h / c.height),
    sw = c.width * scale,
    sh = c.height * scale
  ctx.drawImage(scene, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height)
  const frame = ctx.getImageData(0, 0, 116, 76),
    d = frame.data
  // Pick a 26-colour palette from the frame using farthest point sampling.
  const palette: number[] = [0],
    nearest = new Float32Array(d.length / 4).fill(Infinity)
  for (let i = 0; i < 26; i++) {
    const a = palette[i]
    let far = 0
    for (let j = 0; j < d.length; j += 4) {
      const dist = (d[a] - d[j]) ** 2 + (d[a + 1] - d[j + 1]) ** 2 + (d[a + 2] - d[j + 2]) ** 2
      nearest[j / 4] = Math.min(nearest[j / 4], dist)
      if (nearest[j / 4] > nearest[far / 4]) far = j
    }
    if (i < 25) palette.push(far)
  }
  for (let j = 0; j < d.length; j += 4)
    for (const a of palette) {
      if ((d[a] - d[j]) ** 2 + (d[a + 1] - d[j + 1]) ** 2 + (d[a + 2] - d[j + 2]) ** 2 === nearest[j / 4]) {
        d[j] = d[a]
        d[j + 1] = d[a + 1]
        d[j + 2] = d[a + 2]
        break
      }
    }
  ctx.putImageData(frame, 0, 0)
  const image = c.toDataURL(),
    cards = album(g),
    key = p.id + '|' + (card?.when ?? 'visit')
  g.photo = { name: card?.name ?? p.en, image }
  if (card && !cards[key]) act.card(r, p.id, card.when)
  cards[key] = g.photo
  if (!g.saves.saveSettings({ ...g.saves.settings(), album: cards })) g.error = 'Album full. Export your run.'
  if (g.inRing && g.stage?.kind === 'view') g.advance()
  g.save()
  g.show('photo')
}
