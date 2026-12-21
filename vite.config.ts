import { defineConfig, type Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { existsSync, readdirSync } from 'node:fs'

// One project, one page for the country and one for every cousin. Three.js is built once and shared by all of them.
const input: Record<string, string> = { main: 'index.html' }
for (const d of readdirSync('src/cousins', { withFileTypes: true }))
  if (d.isDirectory() && existsSync(`places/${d.name}/index.html`)) input[d.name] = `places/${d.name}/index.html`

// High Water (chittagong) fetches its map chunks as .gz and always unzips them itself, as GitHub Pages serves them: plain files.
// Vite's own servers add Content-Encoding: gzip, so the browser unzips first and the game's second unzip fails.
// Only npm run dev and npm run preview (and check:play) need this. The build is not changed.
const plainGz: Plugin = {
  name: 'plain-gz',
  configureServer: (s) => void s.middlewares.use(raw),
  configurePreviewServer: (s) => void s.middlewares.use(raw),
}
function raw(q: IncomingMessage, r: ServerResponse, next: () => void) {
  if (q.url?.split('?')[0].endsWith('.gz')) {
    const set = r.setHeader.bind(r)
    r.setHeader = (k, v) => (/^content-encoding$/i.test(k) ? r : set(k, /^content-type$/i.test(k) ? 'application/gzip' : v))
  }
  next()
}

export default defineConfig({
  plugins: [plainGz],
  base: './',
  build: { outDir: 'docs', target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input } },
  // High Water nests its whole interface under .ctg-port, with a @keyframes inside. Browsers drop that rule, and so does the minifier now, with a warning
  css: { lightningcss: { errorRecovery: true } },
  worker: { format: 'es' },
})
