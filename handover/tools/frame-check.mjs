// From play-check.mjs, reference/lookdev/shots.js and Sylhet's framing.ts. Measure the rendered view, including occlusion.
import { preview } from 'vite'
import { chromium, webkit } from 'playwright-core'
import assert from 'node:assert/strict'
const desktop = process.env.VIEW === 'desktop'
const width = Number(process.env.WIDTH) || (desktop ? 1366 : 844),
  height = Number(process.env.HEIGHT) || (desktop ? 768 : 390)
const server = await preview({ preview: { port: 4199 } })
const wk = process.env.BROWSER === 'webkit'
const browser = wk ? await webkit.launch() : await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const page = await browser.newPage({
  viewport: { width, height },
  isMobile: !desktop,
  hasTouch: !desktop,
  deviceScaleFactor: desktop ? 1 : 2,
  serviceWorkers: 'block',
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240))
})
try {
  await page.addInitScript(() => performance.setResourceTimingBufferSize(2000))
  await page.goto(process.env.OB_SITE || server.resolvedUrls.local[0])
  await page.waitForFunction(() => !!window.scene)
  console.log(
    width,
    height,
    await page.evaluate(() => {
      const gl = scene.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return [gl.drawingBufferWidth, gl.drawingBufferHeight, ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)]
    }),
  )
  const rate = Number(process.env.CPU) || 1
  if (!wk && rate > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate })
  const seconds = Number(process.env.SECONDS ?? (process.argv[2] === 'ride' ? 60 : 0))
  if (seconds) {
    await page.click('[data-act=new]')
    await page.click('[data-act=start]')
    await page.waitForTimeout(1500)
    const bytes = await page.evaluate(() =>
      performance
        .getEntries()
        .filter((e) => ['resource', 'navigation'].includes(e.entryType))
        .reduce((sum, e) => sum + e.transferSize, 0),
    )
    console.log('First stop, cold transfer bytes', bytes)
    assert.ok(bytes > 0 && bytes <= 5000000)
    await page.click('[data-act=board]')
    await page.locator('#destination').selectOption('cumilla')
    await page.click('[data-act="buy:0"]')
    await page.waitForTimeout(2000)
    const stats = await page.evaluate(
      (duration) =>
        new Promise((resolve) => {
          const times = []
          let calls = 0,
            tris = 0,
            started = 0,
            last = 0,
            stalls = 0
          function sample(t) {
            if (!started) started = t
            else {
              times.push(t - last)
              if (t - last > 25) stalls++
            }
            last = t
            const r = scene.renderer.info.render
            calls = Math.max(calls, r.calls)
            tris = Math.max(tris, r.triangles)
            if (t - started < duration) return requestAnimationFrame(sample)
            times.sort((a, b) => a - b)
            const pct = (p) => Math.round(times[Math.floor(p * times.length)] * 10) / 10
            resolve({
              fps: +((times.length * 1000) / (t - started)).toFixed(2),
              p50ms: pct(0.5),
              p95ms: pct(0.95),
              stalls,
              calls,
              tris,
            })
          }
          requestAnimationFrame(sample)
        }),
      seconds * 1000,
    )
    console.log('Ride', seconds, 'seconds, CPU slowdown', rate, stats)
    assert.ok(stats.calls <= 120 && stats.tris <= 200000)
  }
  if (!seconds) {
    await page.evaluate(() => {
      const gl = scene.renderer.getContext()
      const colors = new Map(),
        buffer = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      // One offscreen diagnostic pass. Use the game's real geometry, depth and camera; no HUD.
      const mask = (mat, kind) => {
        const key = mat.uuid + kind
        if (colors.has(key)) return colors.get(key)
        const m = mat.clone()
        if (mat.isShaderMaterial) m.uniforms = mat.uniforms
        m.onBeforeCompile = (s) => {
          s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor=vec4(' + kind + ',1.); }')
        }
        m.customProgramCacheKey = () => key
        colors.set(key, m)
        return m
      }
      window.countPixels = () => {
        const originals = [],
          s = scene.scene,
          r = scene.renderer
        const ground = new Set([...scene.tiles.values()].map((t) => t.terr))
        for (const { mesh } of scene.roads.spans.values()) ground.add(mesh)
        for (const [name, mesh] of scene.batches.groups) if (name.startsWith('field_')) ground.add(mesh)
        for (const m of s.children)
          if (m.isMesh && m.visible) {
            originals.push([m, m.material])
            const kind = ground.has(m) ? '1.,0.,0.' : m === scene.water.mesh ? '0.,1.,0.' : '0.,0.,1.'
            m.material = mask(m.material, kind)
          }
        const bg = s.background
        s.background = bg.clone().set(0)
        const shadows = r.shadowMap.enabled
        r.shadowMap.enabled = false
        try {
          r.render(s, scene.camera)
          gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
        } finally {
          s.background = bg
          r.shadowMap.enabled = shadows
          for (const [m, mat] of originals) m.material = mat
        }
        let land = 0,
          water = 0,
          props = 0
        for (let i = 0; i < buffer.length; i += 4) {
          if (buffer[i] >= 128) land++
          else if (buffer[i + 1] >= 128) water++
          else if (buffer[i + 2] >= 128) props++
        }
        const pct = (n) => Math.round((40000 * n) / buffer.length) / 100
        return {
          ground: pct(land),
          water: pct(water),
          open: pct(land + water),
          empty: pct(buffer.length / 4 - land - water - props),
        }
      }
      window.freshRoad = structuredClone(life.road)
      life.seed = 12345
    })
    const sites = await page.evaluate(() =>
      world.roads.stops.filter((s) => ['terminal', 'ghat'].includes(s.kind)).map((s) => [s.kind, s.id]),
    )
    for (const [from, to, dist] of [
      ['cumilla', 'daudkandi', 1400],
      ['ghagra', 'rangamati', 420],
      ['mawa', 'bhanga', 330],
      ['shaistaganj', 'ashuganj', 1500],
      ['mohakhali', 'abdullahpur', 600],
    ])
      sites.push(['road', from, to, dist])
    if (!process.env.QUICK)
      sites.push(
        ...(await page.evaluate(() =>
          world.roads.stops.flatMap((s) => {
            const [to, d] = s.links.find(([, d]) => d > 200)
            return [...(['terminal', 'ghat'].includes(s.kind) ? [] : [['stop', s.id]]), ['road', s.id, to, d / 2]]
          }),
        )),
      )
    if (process.env.ALL)
      sites.push(
        ...(await page.evaluate(() =>
          world.roads.stops.flatMap((s) =>
            s.links
              .filter(([to, d]) => to > s.id && d > 200)
              .map(([to, d]) => ['road', s.id, to, Math.round(d * 0.35)]),
          ),
        )),
      )
    const rows = []
    for (const site of sites) {
      const row = await page.evaluate(async ([kind, from, to, d]) => {
        const j = journey
        life.road = structuredClone(freshRoad)
        life.road.stop = from
        life.purse.Tk = 30000
        j.reset()
        if (to) {
          j.buy(j.quote(j.direct(to)))
          j.ride.d = Math.min(j.ride.km * 100 - 15, d)
          j.snapshot()
          j.reset()
        }
        const p = j.point
        await world.prepare(p.x, p.z)
        draw(performance.now())
        scene.stream(scene.focus, true)
        draw(performance.now())
        const b = scene.batches
        for (let i = 0; i < 100 && b.groups.size < b.loading.size; i++) await new Promise((r) => setTimeout(r, 15))
        draw(performance.now())
        const { calls, triangles } = scene.renderer.info.render
        const dry = !!to || j.canWalk(p.x, p.z)
        return { kind, from, to, ...countPixels(), calls, triangles, dry }
      }, site)
      rows.push(row)
    }
    const failed = rows.filter(
      (r) =>
        r.open < 70 ||
        (r.kind !== 'road' && r.ground < 70) ||
        r.calls > 120 ||
        r.triangles > 200000 ||
        r.empty >= 1 ||
        !r.dry,
    )
    if (process.env.VERBOSE || failed.length) console.table(process.env.VERBOSE ? rows : failed.slice(0, 10))
    for (const group of new Set(rows.map((r) => r.kind))) {
      const set = rows.filter((r) => r.kind === group)
      console.log(
        group,
        set.length,
        'min ground %',
        Math.min(...set.map((r) => r.ground)),
        'min open %',
        Math.min(...set.map((r) => r.open)),
        'peak draws',
        Math.max(...set.map((r) => r.calls)),
        'peak tris',
        Math.max(...set.map((r) => r.triangles)),
      )
    }
    if (errors.length) console.log(errors.slice(0, 2))
    assert.equal(failed.length, 0)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
