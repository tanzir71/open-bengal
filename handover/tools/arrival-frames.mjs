// Arrives in trades the way a player does, and keeps a picture of each arrival. Run npm run build first, then:
//   node handover/tools/arrival-frames.mjs <out folder> [id ...]           1440 x 810 and 844 x 390, with the goal on screen
//   CLEAN=1 node handover/tools/arrival-frames.mjs reference/ui/img [id ...] the game alone: engine frames for reference/ui, as bg_in_<id>.jpg
// A new life at Mohakhali, K, the trade's pin, Be the ..., wait for the game, picture, then K from inside the game.
// Needs Chrome, like stitch-check.mjs. SOFT=1 renders in software where there is no GPU.
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { cousins } from './cousins.mjs'
const [out = 'arrivals', ...only] = process.argv.slice(2), clean = !!process.env.CLEAN
const ids = only.length ? only : cousins().map((c) => c.id)
mkdirSync(out, { recursive: true })
const server = await preview({ preview: { port: 4211, strictPort: false } })
const soft = process.env.SOFT ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--mute-audio', ...soft] } : { channel: 'chrome', args: ['--mute-audio', ...soft] })
let failed = 0
for (const [w, h, phone] of [[1440, 810, false], [844, 390, true]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: phone, serviceWorkers: 'block' })
  p.setDefaultTimeout(120000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const click = (a) => p.locator(`[data-act="${a}"]`).first().click()
  const onMap = () => p.evaluate(() => document.querySelector('#bar')?.dataset.screen === 'map')
  await p.goto(server.resolvedUrls.local[0])
  await p.locator('[data-screen=title]').waitFor()
  await click('new')
  await click('start')
  await p.waitForTimeout(3000)
  for (const id of ids) {
    if (!(await onMap())) await p.keyboard.press('k')
    await p.locator('#bar[data-screen=map]').waitFor()
    await click('pick:' + id)
    await p.evaluate(() => (log.length = 0))
    const t0 = Date.now()
    await click('go')
    await p.waitForFunction('log.length > 0', null, { polling: 250 })
    const said = await p.evaluate(() => log[0])
    await p.waitForTimeout(3000)
    if (clean) await p.addStyleTag({ content: '.lower-third,#switch,.mark{visibility:hidden!important}' })
    await p.mouse.move(1, 1)
    await p.waitForTimeout(400)
    const file = clean ? `${out}/bg_in_${id}${phone ? '_phone' : ''}.jpg` : `${out}/${w}-in-${id}.png`
    await p.screenshot(clean ? { path: file, type: 'jpeg', quality: 86 } : { path: file })
    if (!said.startsWith('ready')) failed++
    console.log(String(w).padEnd(5), id.padEnd(11), said.padEnd(18), ((Date.now() - t0) / 1000).toFixed(1) + ' s', errors.splice(0).join(' / '))
    if (clean) await p.evaluate(() => document.querySelectorAll('style').forEach((s) => s.textContent.includes('lower-third,#switch') && s.remove()))
    await p.evaluate(() => document.querySelector('iframe')?.contentWindow?.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' })))
    await p.locator('#bar[data-screen=map]').waitFor()
    await p.waitForTimeout(400)
  }
  await p.close()
}
await browser.close()
server.httpServer.close()
process.exit(failed ? 1 : 0)
