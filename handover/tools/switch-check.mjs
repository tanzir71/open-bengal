// From stitch-check.mjs. Traverse every directed pair with one character, then repeat as the other.
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { cousins } from './cousins.mjs'
import assert from 'node:assert/strict'
const ids = cousins().map((c) => c.id)
const edges = Object.fromEntries(ids.map((i) => [i, ids.filter((k) => k !== i)]))
const stack = [ids[0]],
  route = []
while (stack.length) {
  const next = edges[stack.at(-1)].pop()
  if (next) stack.push(next)
  else route.push(stack.pop())
}
const server = await preview({ build: { outDir: process.env.SWITCH_DIR || 'docs' }, preview: { port: 4189 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
try {
  for (const who of ['m', 'f']) {
    const p = await b.newPage({ viewport: { width: 1024, height: 650 }, serviceWorkers: 'block' })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(server.resolvedUrls.local[0])
    await p.click('[data-act=new]')
    await p.click('[data-act="who:' + who + '"]')
    await p.click('[data-act=start]')
    const cdp = await p.context().newCDPSession(p)
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576
    }
    const base = await heap()
    const times = []
    for (const [index, id] of route.entries()) {
      const purse = await p.evaluate(() => {
        document.querySelector('#switch').click()
        return life.purse
      })
      assert.deepEqual(purse, { Tk: 1500, '₹': 0 })
      const stamp = Date.now()
      await p.evaluate((i) => {
        document.querySelector('[data-act="pick:' + i + '"]').click()
        document.querySelector('[data-act=go]').click()
      }, id)
      await p.waitForFunction(
        (i) => life.role === i && document.querySelector('#bar').dataset.screen === '' && stage.open,
        id,
        { timeout: 90000, polling: 150 },
      )
      times.push(Date.now() - stamp)
      assert.equal(await p.evaluate(() => life.who), who)
      if (index === 20) {
        const change = (await heap()) - base
        console.log(who, 'heap change after 20 switches in MB', Math.round(change * 10) / 10)
        assert.ok(change <= 50)
      }
      if (index % 10 === 0) console.log(who, index, id, times.at(-1), errors.slice(-1))
    }
    await p.evaluate(() => {
      document.querySelector('#switch').click()
      document.querySelector('[data-act=road]').click()
    })
    console.log(
      who,
      route.length - 1,
      'pairs. Median and maximum ms',
      times.sort((a, b) => a - b)[times.length >> 1],
      times.at(-1),
    )
    assert.deepEqual(await p.evaluate(() => life.purse), { Tk: 1500, '₹': 0 })
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
  await server.close()
}
