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
const phone = process.env.VIEW === 'phone'
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
try {
  for (const who of ['m', 'f']) {
    const p = await b.newPage({
      viewport: phone ? { width: 844, height: 390 } : { width: 1024, height: 650 },
      hasTouch: phone,
      isMobile: phone,
      deviceScaleFactor: phone ? 2 : 1,
      serviceWorkers: 'block',
    })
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
      // Time selection through the first visible frame in the browser. Keep the
      // automation process and its polling interval out of the timing sample.
      const { ms, gap } = await p.evaluate(async (i) => {
        const start = performance.now()
        let last = start,
          gap = 0
        document.querySelector('[data-act="pick:' + i + '"]').click()
        document.querySelector('[data-act=go]').click()
        for (;;) {
          await new Promise(requestAnimationFrame)
          const t = performance.now()
          gap = Math.max(gap, t - last)
          last = t
          if (t - start > 90000 || document.querySelector('#bar').dataset.screen === 'failed')
            throw Error('Could not open ' + i)
          const frame = document.querySelector('iframe')
          if (
            life.role === i &&
            frame?.style.visibility === 'visible' &&
            !document.querySelector('#bar').dataset.screen
          ) {
            return { ms: Math.round(t - start), gap: Math.round(gap) }
          }
        }
      }, id)
      times.push(ms)
      if (ms >= 2000) console.log(who, route[index - 1] || 'road', 'to', id, ms, 'ms. Longest frame in ms', gap)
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
    assert.ok(times.at(-1) < (phone ? 6000 : 3000), 'Switch time exceeded the target')
  }
} finally {
  await b.close()
  await server.close()
}
