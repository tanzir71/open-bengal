import './district/ui/pixel.css'
import './host/style.css'
import { standalone } from './host/standalone'
import { menu } from './host/menu'
import { Game } from './district/game'
import { setup } from './district/ui/kit'
async function start() {
  setup()
  await document.fonts.load('700 18px "Anek Bangla"')
  const s = standalone()
  menu(s, (opts) => {
    const g = new Game()
    g.seed = opts.seed
    g.who = opts.who
    g.evening.danger = opts.danger
    return g
  })
}
start().catch((e) => {
  console.error(e)
  document.querySelector('#loading')!.textContent = 'Enable WebGL 2 to open the farm, then reload.'
})
