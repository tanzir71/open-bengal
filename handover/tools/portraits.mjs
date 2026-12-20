// Draws you in every trade's clothes as pixel sprites for the trades screen. Run after dress.mjs, when a game is added:
//   node handover/tools/portraits.mjs [id ...]
// Writes reference/ui/img/person_<id>_m.png and _f.png, and the same files into public/ui/img once that folder exists.
// 57 sprite pixels to a metre, one sprite pixel is 2 px, 22 colours, one pixel of ink round it. Needs Chrome, like stitch-check.mjs.
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
const only = process.argv.slice(2), ids = Object.keys(JSON.parse(readFileSync('public/person/index.json', 'utf8'))).filter((k) => !only.length || only.includes(k))
const server = createServer((q, r) => { const f = join('.', decodeURIComponent(q.url.split('?')[0])); existsSync(f) && statSync(f).isFile() ? r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)) : r.writeHead(404).end() }).listen(0)
const args = process.env.SOFT ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args } : { channel: 'chrome', args }), p = await b.newPage()
p.on('pageerror', (e) => console.log('page error', e.message))
await p.goto(`http://localhost:${server.address().port}/reference/lookdev/index.html?w=64&h=64`); await p.waitForFunction('window.READY', null, { timeout: 60000 })
const made = await p.evaluate(async (ids) => {
  const T = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), size = 1000, perM = 400, want = 57
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new T.Scene(), sun = new T.DirectionalLight('#fff8ec', 2.2), cloth = new T.MeshLambertMaterial({ vertexColors: true, side: 2 }), cam = new T.OrthographicCamera(-1.25, 1.25, 1.35, -1.15, 0.1, 50), out = {}
  R.setSize(size, size); R.setClearColor(0, 0); sun.position.set(-0.55, 1, 1.2); scene.add(sun, new T.HemisphereLight('#e9efec', '#b4b9aa', 2.3)); cam.position.set(0, 1.1, 10); cam.lookAt(0, 1.1, 0)
  const flat = document.createElement('canvas'); flat.width = flat.height = size; const fx = flat.getContext('2d', { willReadFrequently: true })
  for (const id of ids) for (const who of ['m', 'f']) {
    const o = (await new GLTFLoader().loadAsync(`../../public/person/${id}_${who}.glb`)).scene
    // the face stays in sight: hats off, but for the boatman's gamcha
    o.traverse((q) => { if (q.isMesh) q.material = cloth; if (['lower_sit', 'hat_mathal', 'flight_helmet', 'head_cloth'].includes(q.name)) q.visible = false; if (q.name === 'hat_gamcha') q.visible = id === 'rivers' })
    o.rotation.y = 0.42; scene.add(o); R.render(scene, cam); scene.remove(o)
    fx.clearRect(0, 0, size, size); fx.drawImage(R.domElement, 0, 0); const px = fx.getImageData(0, 0, size, size).data
    let x0 = size, x1 = 0, y0 = size, y1 = 0
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (px[(y * size + x) * 4 + 3] > 200) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x + 1)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y + 1))
    const k = want / perM, w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), col = [], on = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // the mean of the pixels under each sprite pixel
      let r = 0, g = 0, bl = 0, a = 0, n = 0
      for (let v = y0 + Math.floor(y / k); v < y0 + (y + 1) / k; v++) for (let u = x0 + Math.floor(x / k); u < x0 + (x + 1) / k; u++) { const i = (v * size + u) * 4, q = px[i + 3] / 255; r += px[i] * q; g += px[i + 1] * q; bl += px[i + 2] * q; a += q; n++ }
      on[y * w + x] = a / n > 0.62 ? 1 : 0; col.push([r / a, g / a, bl / a])
    }
    // 22 colours by k-means, started from colours spread evenly by brightness, so every run gives the same picture
    const pts = col.filter((_, i) => on[i]), s = [...pts].sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); let cen = Array.from({ length: 22 }, (_, i) => [...s[Math.floor(((i + 0.5) / 22) * s.length)]])
    const near = (c) => { let b = 0, d = 1e9; cen.forEach((q, i) => { const e = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (e < d) (d = e), (b = i) }); return b }
    for (let t = 0; t < 24; t++) { const sum = cen.map(() => [0, 0, 0, 0]); for (const c of pts) { const q = sum[near(c)]; q[0] += c[0]; q[1] += c[1]; q[2] += c[2]; q[3]++ } cen = cen.map((c, i) => (sum[i][3] ? sum[i].slice(0, 3).map((v) => v / sum[i][3]) : c)) }
    const pop = cen.map((c) => { const g = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.max(0, Math.min(255, ((v - g) * 1.18 + g - 128) * 1.1 + 134))) })
    const W = w + 2, H = h + 2, im = new ImageData(W * 2, H * 2), is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x], set = (x, y, c) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) im.data.set([...c, 255], ((y * 2 + b) * W * 2 + x * 2 + a) * 4) }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x - 1, v = y - 1; if (is(u, v)) set(x, y, pop[near(col[v * w + u])]); else if (is(u + 1, v) || is(u - 1, v) || is(u, v + 1) || is(u, v - 1)) set(x, y, [14, 42, 46]) }
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.getContext('2d').putImageData(im, 0, 0); out[`${id}_${who}`] = c.toDataURL()
  }
  return out
}, ids)
for (const [k, u] of Object.entries(made)) for (const d of ['reference/ui/img', 'public/ui/img']) if (existsSync(d)) writeFileSync(`${d}/person_${k}.png`, Buffer.from(u.split(',')[1], 'base64'))
await b.close(); server.close(); console.log(Object.keys(made).length, 'portraits')
