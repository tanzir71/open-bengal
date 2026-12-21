// Adapted from Garam Tawa. Only completed scores can be merged.
import { makeSaves } from '../jobs/save'
type Saves = ReturnType<typeof makeSaves>
export function download(data: string, name: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = data
  a.click()
}
export function backup(s: Saves) {
  download('data:text/plain;charset=utf-8,' + encodeURIComponent(s.exportAll()), 'doi-pata.txt')
}
export function restore(s: Saves, show: (s: string) => void) {
  const file = document.createElement('input')
  file.type = 'file'
  file.accept = '.txt'
  file.onchange = async () => {
    try {
      const f = file.files?.[0]
      if (!f || f.size > 2000000) throw Error()
      const result = s.importAll(await f.text())
      if (!result.ok) throw Error()
      show(result.added + ' runs added')
    } catch {
      show('Could not read this backup')
    }
  }
  file.click()
}
export async function share(r: import('../jobs/types').Run) {
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')!
  c.width = 1200
  c.height = 630
  const img = new Image()
  img.src = './img/bg_title.jpg'
  await img.decode()
  ctx.drawImage(img, 0, 0, 1200, 675)
  ctx.fillStyle = '#1B2226'
  ctx.fillRect(40, 40, 551, 550)
  ctx.fillRect(34, 46, 563, 538)
  function print(t: string, x: number, y: number, size: number, color = '#F3EEDF') {
    ctx.font = size + 'px "Jersey 10"'
    ctx.fillStyle = color
    ctx.fillText(t, x, y)
  }
  print('Doi Pata', 70, 134, 74.667, '#F0B32E')
  print('Sweet yogurt in Bogura', 70, 181, 37.333)
  print('Tk ' + r.earned.toLocaleString('en-IN'), 70, 290, 74.667, '#8CC6A0')
  print(r.stats.months + (r.stats.months === 1 ? ' month paid' : ' months paid'), 70, 355, 37.333)
  print(
    r.stats.pots + (r.stats.pots === 1 ? ' pot sold · ' : ' pots sold · ') + r.stats.firm + ' firm',
    70,
    406,
    37.333,
  )
  print('Best streak ×' + r.stats.bestStreak.toFixed(2), 70, 464, 37.333)
  print('Seed ' + r.seed, 70, 548, 37.333)
  ctx.textAlign = 'right'
  ctx.strokeStyle = '#1B2226'
  ctx.lineWidth = 5
  ctx.strokeText('tanziro.com', 1176, 608)
  print('tanziro.com', 1176, 608, 37.333)
  download(c.toDataURL('image/png'), 'doi-pata.png')
}
