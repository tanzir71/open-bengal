// From places/dhaka/src/ui/share.ts and handover/credits.md. Load each trade's own credit block.
import { ROLES } from '../life/roles'
import { C } from './pixel'
import { title, btn, body, panel, escape } from './parts'
import type { Journey } from '../road/journey'
import host from '../../handover/credits.md?raw'
const blocks = import.meta.glob<string>('../../places/*/handover/credits.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const credit = (s: string) =>
  `<p class="t-body copy">${escape(s).replace(/https?:\/\/[^\s)]+/g, (url) => `<a class="must" target="_blank" rel="noopener" href="${url}">${url}</a>`)}</p>`
export const credits = () =>
  panel(
    'ink',
    btn('back', 'Back') +
      title('Credits and licences', 'must') +
      credit(
        host
          .slice(host.indexOf('- Roads'), host.indexOf('## Sound'))
          .replace('**Say this too:** ', '')
          .replaceAll('`', '') +
          '\n' +
          host.slice(host.indexOf('## Sound')),
      ) +
      ROLES.map(
        (c) =>
          `<details><summary class="t-title must">${c.place} · ${c.job}</summary>${credit(blocks['../../places/' + c.id + '/handover/credits.md'] || c.source.repo)}</details>`,
      ).join('') +
      body('The game map simplifies real roads and borders. Do not use it for travel planning.') +
      btn('back', 'Back'),
    'col g16 credits',
  )
export async function share(j: Journey) {
  await document.fonts.ready
  const image = document.createElement('canvas'),
    map = new Image()
  map.src = './img/region_2x.png'
  await map.decode()
  image.width = 960
  image.height = 540
  const g = image.getContext('2d')!
  g.fillStyle = C.ink
  g.fillRect(0, 0, 960, 540)
  g.imageSmoothingEnabled = false
  g.drawImage(map, 524, 0, 412, 540)
  const line = (s: string, y: number, size = 37.333, col: string = C.paper) => {
    g.fillStyle = col
    g.font = size + 'px "Jersey 10"'
    g.fillText(s, 36, y, 450)
  }
  line('Open Bengal', 96, 74.667, C.mustard)
  line(j.where, 180, 56)
  line(Math.round(j.s.km) + ' km · ' + j.s.seen.length + ' stops', 262)
  line(j.s.done + ' deliveries', 310)
  line('tanzir71.github.io/open-bengal/', 426, 27, C.mint)
  line('Map © OpenStreetMap contributors', 494, 18.667)
  const a = document.createElement('a')
  a.download = 'open-bengal.png'
  a.href = image.toDataURL()
  a.click()
}
