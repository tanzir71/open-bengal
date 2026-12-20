// From places/rangamati/src/ui/photo.ts and places/sylhet/src/ui/album.ts, using the road's settings shelf.
import { panel, title, btn, body, wrap, escape } from './parts'
import type { makeSaves } from '../life/save'
type Photo = { name: string; image: string }
type Store = ReturnType<typeof makeSaves>
const photos = (s: Store): Photo[] => s.settings().album ?? []
export function capture(s: Store, scene: HTMLCanvasElement, name: string) {
  const c = document.createElement('canvas')
  c.width = 116
  c.height = 76
  const ctx = c.getContext('2d')!,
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

  const photo = { name, image: c.toDataURL() }
  return s.saveSettings({ ...s.settings(), album: [photo, ...photos(s)].slice(0, 24) })
}
export function album(s: Store) {
  const list = photos(s)
  return panel(
    'ink',
    wrap(title('From the window · ' + list.length + ' / 24', 'must') + btn('back', 'Back')) +
      body('The last 24 views you photographed. Choose one to save a copy.') +
      wrap(
        list
          .map(
            (p, i) =>
              `<a class="p-paper col g6 card" href="${p.image}" download="open-bengal-${i + 1}.png"><img class="px" src="${p.image}" alt="">${body(escape(p.name), 'inkc')}</a>`,
          )
          .join(''),
      ),
    'col g16 book',
  )
}
