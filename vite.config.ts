import { defineConfig } from 'vite'
import { existsSync, readdirSync } from 'node:fs'

// One project, one page for the country and one for every cousin. Three.js is built once and shared by all of them.
const input: Record<string, string> = { main: 'index.html' }
for (const d of readdirSync('src/cousins', { withFileTypes: true }))
  if (d.isDirectory() && existsSync(`places/${d.name}/index.html`)) input[d.name] = `places/${d.name}/index.html`

export default defineConfig({
  base: './',
  build: { outDir: 'docs', target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input } },
  worker: { format: 'es' },
})
