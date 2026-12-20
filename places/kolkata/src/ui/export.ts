import type { Game } from '../sim/game'
function download(data: string, name: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = data
  a.click()
}
export function backup(g: Game) {
  download('data:text/plain;charset=utf-8,' + encodeURIComponent(g.saves.exportAll()), 'garam-tawa.txt')
}
export function restore(g: Game, update: () => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.txt'
  input.onchange = async () => {
    try {
      const file = input.files?.[0]
      if (!file || file.size > 2000000) throw Error()
      const result = g.saves.importAll(await file.text())
      if (!result.ok) throw Error()
      g.importReport = result.added + ' runs added'
    } catch {
      g.importReport = 'Could not read this backup.'
    }
    g.revision++
    update()
  }
  input.click()
}
export async function share(g: Game) {
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')!,
    r = g.run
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
  print('Garam Tawa', 70, 134, 74.667, '#F0B32E')
  print('Kolkata street food cart', 70, 181, 37.333)
  print('Rs ' + r.earned.toLocaleString('en-IN'), 70, 290, 74.667, '#8CC6A0')
  print(r.stats.months + ' months paid', 70, 355, 37.333)
  print(r.stats.plates + ' plates · ' + r.stats.perfect + ' perfect', 70, 406, 37.333)
  print('Best streak ×' + r.stats.bestStreak.toFixed(2), 70, 464, 37.333)
  print('Seed ' + r.seed, 70, 548, 37.333)
  ctx.textAlign = 'right'
  ctx.strokeStyle = '#1B2226'
  ctx.lineWidth = 5
  ctx.strokeText('tanziro.com', 1176, 608)
  print('tanziro.com', 1176, 608, 37.333)
  download(c.toDataURL('image/png'), 'garam-tawa.png')
}
