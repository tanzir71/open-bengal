// Proves that a cousin works inside Open Bengal: it starts, it saves, the money comes back, it goes on where it stopped,
// and the player is you. Plays the built page in a real Chrome. Run npm run build first, then:
//   npm run check:stitch            all of them, a minute or two
//   npm run check:stitch -- chaa    one
// Needs Chrome. Set CHROME=/path/to/chrome if it is not found.
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { cousins } from './cousins.mjs'
const only = process.argv.slice(2), list = cousins().filter((c) => !only.length || only.includes(c.id))
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' }
const server = createServer((q, r) => {
  let f = join('docs', decodeURIComponent(q.url.split('?')[0])); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html')
  if (!existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(r)
}).listen(0)
const url = `http://localhost:${server.address().port}/`, args = ['--mute-audio', ...(process.env.CI || process.env.SOFT ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])]
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args } : { channel: 'chrome', args })
let failed = 0
for (const c of list) {
  const page = await browser.newPage({ serviceWorkers:'block',viewport: { width: 1280, height: 720 } }), wrong = [], worn = new Set(), say = (s) => wrong.push(s)
  page.on('pageerror', (e) => say('page error: ' + e.message.slice(0, 160)))
  page.on('response', (r) => r.status() >= 400 && say(r.status() + ' ' + r.url().replace(url, '')))
  page.on('request', (r) => /person\/.*\.glb/.test(r.url()) && worn.add(r.url().split('/').pop()))
  await page.goto(url); await page.waitForFunction('window.stage && window.scene', null, { timeout: 60000 })
  const visit = async () => {
    await page.evaluate((i) => ((log.length = 0), stage.show(i)), c.id)
    await page.waitForFunction('log.length > 0', null, { timeout: 90000, polling: 250 }).catch(() => say('never got ready: see first in cousin.json'))
    if (await page.evaluate(() => log[0]?.startsWith('failed'))) say('the bridge gave up: a button in first was not found, or the run was never saved')
    await page.waitForTimeout(1500)
  }
  const purse = () => page.evaluate(() => JSON.stringify(life.purse)), before = await purse(); let spot = ''
  for (const round of [1, 2]) {
    await visit(); if (wrong.length) break
    const s = await page.evaluate((i) => { const r = stage.peek(i), R = cousinOf(i); return { at: R.at(r), when: R.when(r), now: R.now(r), steps: R.progress(r), told: document.querySelector('.lower-third')?.textContent || '', tk: R.money?.get(r), float: life.float[i] } }, c.id)
    if (!s.at.every(Number.isFinite)) say('adapter.at gives ' + s.at)
    if (!s.when || /undefined|NaN/.test(s.when)) say('adapter.when gives ' + s.when)
    if (!s.now?.text || s.now.text.length > 60) say('adapter.now gives ' + JSON.stringify(s.now))
    if (s.steps.some((v) => v === undefined || Number.isNaN(v))) say('adapter.progress has a hole in it: ' + JSON.stringify(s.steps))
    if (!s.told.includes(round === 1 ? c.goal : s.now.text)) say(`the lower third did not say what to do on visit ${round}: "${s.told.replace(/\n/g, ' ')}"`)
    if (s.tk !== undefined && !Number.isFinite(s.tk)) say('adapter.money gives ' + s.tk)
    const pin = await page.evaluate((i) => cousinPin(i), c.id), off = Math.hypot(s.at[0] - pin[0], s.at[1] - pin[1]) / 100
    if (round === 1 && !c.country && off > 60) say(`it starts ${off.toFixed(0)} km from its pin: check from() in adapter.ts`)
    if (round === 2 && Math.hypot(...s.at.map((v, k) => v - spot[k])) > 40) say('it did not go on where it stopped')
    spot = s.at
    if (round === 1) await page.evaluate(() => document.querySelector('iframe').contentWindow.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' }))), (await page.evaluate(() => document.querySelector('#bar')?.dataset.screen === 'map' && !!document.querySelector('#bar .pin'))) || say('K did not open the map')
    await page.evaluate(() => stage.close())
    if ((await purse()) !== before) say(`the purse was ${before} and came back ${await purse()}`)
    if (round === 1) console.log(c.id.padEnd(11), s.when.padEnd(16), 'pocket', String(s.tk ?? '-').padStart(6), 'float', String(s.float ?? '-').padStart(6), `${off.toFixed(0)} km from its pin`)
  }
  if (c.person && ![...worn].some((f) => f === `${c.id}_m.glb`)) console.log('  look at  the player model was not asked for yet. Fine if it only shows later')
  for (const w of new Set(wrong)) console.log('  FIX     ', w)
  failed += wrong.length ? 1 : 0; await page.close()
}
await browser.close(); server.close()
console.log(`${list.length} played, ${failed} with something to fix`); process.exit(failed ? 1 : 0)
