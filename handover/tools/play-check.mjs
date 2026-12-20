// From handover/tools/stitch-check.mjs. Play the public controls on desktop and a touch viewport.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium, firefox, webkit } from 'playwright-core'
import { cousins } from './cousins.mjs'
import { mkdirSync } from 'node:fs'
const engine = process.env.BROWSER || 'chrome'
const list = cousins()
const server = await preview({ preview: { port: 4195, strictPort: false } })
const browser = await (engine === 'webkit' ? webkit : engine === 'firefox' ? firefox : chromium).launch(
  engine === 'firefox' || engine === 'webkit'
    ? {}
    : { channel: engine, args: ['--mute-audio', '--enable-unsafe-swiftshader'] },
)
const seconds = Number(process.env.RIDE_SECONDS ?? 60)
const save = process.env.FRAMES
if (save) mkdirSync(save, { recursive: true })
async function play(phone) {
  const width = phone ? 844 : 1366,
    height = phone ? 390 : 768
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: phone, serviceWorkers: 'block' })
  const errors = []
  p.setDefaultTimeout(45000)
  p.on('pageerror', (e) => {
    console.log('page error', e.message)
    errors.push(e.message)
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const shot = async (name) => {
    if (save) await p.waitForTimeout(350)
    if (save) await p.screenshot({ path: save + '/' + width + '-' + name + '.png' })
  }
  const click = async (a) => {
    const b = p.locator('[data-act="' + a + '"]').first()
    await (phone ? b.tap() : b.click())
  }
  try {
    await p.goto(server.resolvedUrls.local[0])
    await p.locator('[data-screen=title]').waitFor()
    await p.evaluate(() => document.fonts.ready)
    await shot('home')
    await click('new')
    if (phone) await click('who:f')
    await shot('setup')
    await click('start')
    await p.waitForTimeout(1800)
    await shot('stop')
    const work = async () => {
      await (phone ? click('work') : p.keyboard.press('j'))
      await p.locator('[data-screen=work]').waitFor()
      assert.equal(await p.locator('[data-act^="trade:"]').count(), list.length)
      const stop = await p.evaluate(() => life.road.stop)
      const local = list.find((c) => c.stops.includes(stop))
      const first = p.locator('#bar button').first()
      assert.equal(await first.getAttribute('data-act'), 'trade:' + local.id)
      assert.ok(
        await first.evaluate(
          (b) => b.classList.contains('p-mustard') && b.getBoundingClientRect().bottom < innerHeight,
        ),
      )
      assert.ok((await first.innerText()).includes(local.job))
      assert.ok(await p.locator('[data-act^="job:"]').count())
    }
    await work()
    await shot('work')
    await (phone ? click('back') : p.keyboard.press('j'))
    await click('board')
    await shot('board')
    await p.locator('#destination').selectOption('kuakata')
    await click('buy:0')
    await p.waitForTimeout(2300)
    await shot('ride')
    const read = () =>
      p.evaluate(() => ({
        time: life.road.t,
        purse: life.purse,
        who: life.who,
        stop: life.road.stop,
        draw: scene.renderer.info.render.calls,
        tris: scene.renderer.info.render.triangles,
        marks: document.querySelectorAll('.mark').length,
      }))
    const start = await read()
    console.log(engine, width, 'on bus', start)
    await p.waitForTimeout(seconds * 1000)
    const riding = await read()
    assert.ok(riding.time > start.time)
    assert.equal(riding.marks, 1)
    await click('pause')
    await shot('pause')
    await click('back')
    await (phone ? p.locator('#switch').tap() : p.keyboard.press('k'))
    await p.locator('[data-screen=map]').waitFor()
    assert.equal(await p.locator('.pin').count(), list.length)
    await shot('map')
    await click('trades')
    await shot('trades')
    assert.equal(await p.locator('.portrait').count(), list.length + 1)
    for (const c of [list[0], list[2]]) {
      await click('pick:' + c.id)
      const before = Date.now()
      await click('go')
      await p.waitForFunction((i) => window.log.at(-1) === 'ready ' + i, c.id, { timeout: 90000 })
      console.log(width, c.id, Date.now() - before, 'ms')
      await shot(c.id)
      await (phone ? p.locator('#switch').tap() : p.keyboard.press('k'))
      await p.locator('[data-screen=map]').waitFor()
      assert.deepEqual((await read()).purse, start.purse)
    }
    await click('road')
    await p.reload()
    await click('resume')
    await p.locator('#hud .actions').waitFor()
    const end = await read()
    assert.equal(end.who, phone ? 'f' : 'm')
    assert.deepEqual(end.purse, start.purse)
    assert.ok(end.time >= riding.time)
    // Use the real arrival, job board and stage with a fresh stop fixture.
    const city = 'kolkata'
    const local = list.find((c) => c.stops.includes(city))
    await p.evaluate(async (stop) => {
      life.road = { stop }
      journey.reset()
      await world.prepare(journey.point.x, journey.point.z)
      journey.onChange()
    }, city)
    await shot('arrival')
    await work()
    await shot('local')
    await click('trade:' + local.id)
    await p.waitForFunction((i) => life.role === i && window.log.at(-1) === 'ready ' + i, local.id)
    await shot('vendor')
    await (phone ? p.locator('#switch').tap() : p.keyboard.press('k'))
    await click('road')
    assert.equal((await read()).stop, city)
    assert.deepEqual((await read()).purse, end.purse)
    assert.deepEqual(errors, [])
    console.log(width, 'passed', end)
  } catch (e) {
    await shot('failure')
    console.error(
      errors,
      await p
        .locator('body')
        .innerText({ timeout: 2000 })
        .catch(() => ''),
    )
    throw e
  } finally {
    await p.close()
  }
}
try {
  for (const phone of [false, true])
    if (!process.env.VIEW || process.env.VIEW === (phone ? 'phone' : 'desktop')) await play(phone)
} finally {
  await browser.close()
  await server.close()
}
