// From arrival-frames.mjs and play-check.mjs. Check the shared mobile UI while a trade is running.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { cousins } from './cousins.mjs'

const out = process.env.FRAMES
if (out) mkdirSync(out, { recursive: true })
const sizes = [
  [844, 390],
  [932, 430],
  [667, 375],
  [568, 320],
  [320, 568],
  [360, 740],
  [390, 844],
]
const server = await preview({ preview: { port: 4211 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const tap = (a) => p.locator(`[data-act="${a}"]`).first().tap()
  const check = async (where) => {
    const problems = await p.evaluate(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const issues = []
      const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
      const boxes = []
      for (const selector of ['iframe', '#switch', '.lower-third.in', '.mark']) {
        const el = document.querySelector(selector)
        const r = el?.getBoundingClientRect()
        if (!r?.width || !r.height || getComputedStyle(el).visibility !== 'visible') {
          issues.push('missing ' + selector)
          continue
        }
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
          issues.push(selector + ' outside viewport')
        if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) issues.push(selector + ' overflow')
        for (const [name, b] of boxes) {
          if (overlap(r, b)) issues.push(name + ' overlaps ' + selector)
        }
        boxes.push([selector, r])
      }
      // A game can overlap its own controls when rotated. Check the shared HUD
      // components, excluding full-screen landscape prompts and modal menus.
      const game = document.querySelector('iframe').contentDocument
      const controls = []
      for (const el of game.querySelectorAll(
        '.guide, #stick, .stick, #port .actions, #port .pause, #district nav, #district ~ #rotate, ' +
          '[data-hold="act"], [data-hold="second"], [data-name="State"], [data-name="Helm"], ' +
          '[data-name="Place sign"], [data-name="Score"], [data-name="Purse"], #controls .buttons button, ' +
          '#game #hud .tip, #hud #map[data-act], #port ~ #rotate, #hud [data-name="Chart window"]',
      )) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || getComputedStyle(el).visibility !== 'visible') continue
        const name = el.dataset.name || el.id || el.className
        for (const [other, b] of controls) {
          if (!other.contains(el) && overlap(r, b))
            issues.push(name + ' overlaps ' + (other.dataset.name || other.id || other.className))
        }
        controls.push([el, r])
      }
      return issues
    })
    errors.push(...problems.map((issue) => where + ' ' + issue))
  }
  await p.goto(process.env.OB_SITE || server.resolvedUrls.local[0])
  await tap('new')
  await tap('start')
  const roles = cousins()
  for (const role of roles) {
    await p.locator('#switch').tap()
    await tap('pick:' + role.id)
    await tap('go')
    await p.waitForFunction((id) => life.role === id && log.at(-1) === 'ready ' + id, role.id, { timeout: 90000 })
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await check(role.id + ' ' + width)
      if (out) {
        await p.waitForTimeout(240)
        await p.screenshot({ path: `${out}/${width}-${role.id}.png` })
      }
    }
    await p.evaluate(() => document.body.classList.add('clear'))
    await check(role.id + ' clear portrait')
    await p.setViewportSize({ width: 568, height: 320 })
    await check(role.id + ' clear landscape')
    await p.evaluate(() => document.body.classList.remove('clear'))
    await p.setViewportSize({ width: 390, height: 844 })
    const game = p.frameLocator('iframe')
    const board = game.locator('#port [data-key="board"]')
    if (await board.isVisible()) {
      await board.tap()
      await game.locator('.board.offers').waitFor()
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height })
        await game.locator('#rotate').waitFor({ state: 'hidden' })
        assert.equal(await game.locator('.stick').isVisible(), false)
      }
      await game.locator('.offers [data-key="close"]').tap()
      await board.waitFor()
    }
    await p.setViewportSize({ width: 844, height: 390 })
    // Exercise the same notes the bridge requests on pause and the second reminder.
    await p.evaluate((id) => OB.paused(id, true), role.id)
    await check(role.id + ' pause')
    await p.evaluate((goal) => note.show({ kind: 'remind', goal, keys: [['E', 'Use']], stayS: 6 }), role.goal)
    await check(role.id + ' reminder')
    const height = await p.locator('iframe').evaluate((frame) => frame.getBoundingClientRect().height)
    await p.evaluate(() => note.hide())
    assert.equal(await p.locator('iframe').evaluate((frame) => frame.getBoundingClientRect().height), height)
    await p.locator('#switch').tap()
    await tap('road')
    assert.equal(await p.locator('iframe').count(), 0)
    console.log(role.id, errors.length, 'issues so far')
  }
  assert.deepEqual(errors, [])
  console.log(roles.length, 'trades,', sizes.length, 'sizes, pause, reminder and return passed')
} finally {
  await browser.close()
  await server.close()
}
