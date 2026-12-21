import './district/ui/pixel.css'
import './style.css'
import { panelCss } from './district/ui/pixel.js'
import { Port } from './district/index'
import { standalone } from './host/standalone'
const style = document.createElement('style')
style.textContent = panelCss()
document.head.append(style)
try {
  await standalone(new Port())()
} catch (e) {
  document.querySelector('#menu')!.textContent =
    'The port could not open. Check your connection and WebGL, then refresh.'
  console.error(e)
}
