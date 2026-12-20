import { init } from './render/scene'
import { loadWorld } from './world'
import { el, mount } from './ui/hud'
import { play } from './loop'
import './ui/style.css'
async function boot() {
  await Promise.all([loadWorld('./world/'), document.fonts.load('700 18px "Anek Bangla"')])
  await init(0.9)
  mount()
  play()
}
boot().catch((e) => {
  el('ui').textContent = 'Could not load Rangamati. Check WebGL and refresh the page.'
  console.error(e)
})
