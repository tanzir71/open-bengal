// From stitch-check.mjs. Verify real cache completion, saved life, interrupted lifts and a blocked storage origin.
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { cousins } from './cousins.mjs'
import assert from 'node:assert/strict'
const server = await preview({ preview: { port: 4281 } }),
  url = server.resolvedUrls.local[0]
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const role = cousins()[0]
try {
  const denied = await b.newPage({ serviceWorkers: 'block' })
  await denied.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    }),
  )
  await denied.goto(url)
  await denied.waitForSelector('[data-screen=title]')
  assert.match(await denied.locator('#bar').innerText(), /cannot save/)
  await denied.click('[data-act=new]')
  await denied.click('[data-act=start]')
  await denied.waitForSelector('#hud .sign')
  console.log('Blocked storage playable')
  await denied.close()
  const p = await b.newPage()
  const errors = []
  await p.addInitScript(() => {
    window.done = []
    navigator.serviceWorker.addEventListener('message', (e) => window.done.push(e.data))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => {
    if (!r.failure()?.errorText.includes('ABORTED')) errors.push(r.url())
  })
  let bytes = 0
  p.on('requestfinished', async (r) => {
    if (!r.serviceWorker()) bytes += (await r.sizes().catch(() => ({ responseBodySize: 0 }))).responseBodySize
  })
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click()
  await p.goto(url)
  await click('new')
  await click('start')
  await p.waitForTimeout(1200)
  console.log('Opening KB', Math.round(bytes / 1024))
  await p.keyboard.press('k')
  await click('pick:' + role.id)
  await click('go')
  await p.waitForFunction(() => window.log.length > 0, null, { timeout: 90000 })
  await p.waitForFunction(
    (id) => (done.some((a) => a.saved === id) && done.some((a) => a.saved === 'road')) || done.some((a) => a.missed),
    role.id,
    { timeout: 180000 },
  )
  const copies = await p.evaluate(() => done)
  console.log(copies)
  assert.ok(!copies.some((a) => a.missed))
  await p.context().setOffline(true)
  await p.reload()
  await click('resume')
  await p.waitForFunction(() => window.log.length > 0, null, { timeout: 60000 })
  assert.equal(await p.evaluate(() => life.role), role.id)
  await p.keyboard.press('k')
  await click('road')
  assert.deepEqual(await p.evaluate(() => life.purse), { Tk: 1500, '₹': 0 })
  console.log('Offline reload and return passed')
  await p.keyboard.press('k')
  await click('pick:' + role.id)
  await click('go')
  await p.reload()
  await click('resume')
  await p.waitForFunction(() => !window.stage.open || window.log.length > 0)
  if (await p.evaluate(() => stage.open)) {
    await p.keyboard.press('k')
    await click('road')
  }
  assert.deepEqual(await p.evaluate(() => life.purse), { Tk: 1500, '₹': 0 })
  console.log('Lift reload passed')
  await click('pause')
  const saved = await p.evaluate(() => life.seed)
  const download = p.waitForEvent('download')
  await click('backup')
  const file = await download
  await click('title')
  await click('new')
  await click('who:f')
  await click('start')
  await click('pause')
  await click('title')
  await click('bring')
  await p.locator('#tradeFile').setInputFiles(await file.path())
  await p.locator('[data-act=restore]').waitFor()
  assert.equal(await p.evaluate(() => life.who), 'f')
  await click('restore')
  await p.reload()
  await click('resume')
  assert.equal(await p.evaluate(() => life.who), 'm')
  assert.equal(await p.evaluate(() => life.seed), saved)
  assert.deepEqual(await p.evaluate(() => life.purse), { Tk: 1500, '₹': 0 })
  console.log('Backup and explicit restore passed')
  assert.deepEqual([...new Set(errors)], [])
} finally {
  await b.close()
  await server.close()
}
