// Brings every cousin game into this project as a place. Run from the project root:
//   node handover/tools/import-places.mjs            every folder in src/cousins
//   node handover/tools/import-places.mjs dhaka      one
// Where each one lives is in its cousin.json. The folder on this computer comes first, then GitHub. It never writes into them.
// Code goes to places/<id>/, files served at run time to public/places/<id>/.
// The games' own logic is not touched: only file paths change, and index.html gets one script tag. See handover/04-stitching.md and ADDING_A_GAME.md.
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { cousins } from './cousins.mjs'

// Not needed at run time: share pictures, search pages, offline lists. The host has its own.
const SKIP = /(^|[\\/])(coast\.jpg|sitemap\.xml|robots\.txt|offline|region\.rvr)$/

const root = resolve('.')
// A game folder may be read only, and a copy keeps that. Make our copies ours, so they can be copied over again.
/** Copies a folder. A file that is already the same is left alone, and one that differs is written over, never deleted first:
 *  some folders allow writing but not deleting. Nothing is removed: a file the game no longer has stays until you remove it. */
const cpSync = (from, to, o = {}) => {
  if (statSync(from).isDirectory()) {
    mkdirSync(to, { recursive: true })
    for (const f of readdirSync(from)) if (!o.filter || o.filter(join(from, f))) cpSync(join(from, f), join(to, f), o)
    return
  }
  if (existsSync(to) && statSync(to).size === statSync(from).size && readFileSync(to).equals(readFileSync(from))) return
  copyFileSync(from, to)
}
const own = (p) => {
  if (!existsSync(p)) return
  const dir = statSync(p).isDirectory()
  chmodSync(p, dir ? 0o755 : 0o644)
  if (dir) for (const f of readdirSync(p)) own(join(p, f))
}
const only = process.argv.slice(2)
for (const c of cousins()) {
  const { id } = c
  if (only.length && !only.includes(id)) continue
  let src = [c.source.folder, '../' + basename(c.source.folder), c.source.onOwnersPc]
    .map((f) => resolve(root, f))
    .find((f) => existsSync(join(f, 'src/main.ts')))
  let temp = ''
  if (!src) {
    temp = join(root, '.import', id)
    if (!existsSync(join(temp, 'src/main.ts'))) {
      mkdirSync(join(root, '.import'), { recursive: true })
      execFileSync('git', ['clone', c.source.repo + '.git', temp], { stdio: 'inherit' })
      execFileSync('git', ['-C', temp, 'checkout', '--quiet', c.source.commit], { stdio: 'inherit' })
    }
    src = temp
  }
  const code = join(root, 'places', id),
    files = join(root, 'public/places', id)
  for (const p of [code, files, join(root, 'public/world')]) own(p)
  mkdirSync(code, { recursive: true })
  mkdirSync(files, { recursive: true })
  cpSync(join(src, 'src'), join(code, 'src'), { recursive: true })
  own(code)
  cpSync(join(src, 'public'), files, {
    recursive: true,
    filter: (f) => {
      const rel = f.slice(join(src, 'public').length + 1)
      // Games on the country map itself share one copy of it, in public/world.
      if (c.country && /^world[\\/]chunks/.test(rel)) return false
      return !SKIP.test(rel)
    },
  })
  own(files)
  // Cut from region.rvr by their own vite.config at build time, so a fresh clone has it only in docs.
  const coarse = join(src, 'docs/world/region')
  if (c.country && existsSync(coarse)) cpSync(coarse, join(files, 'world/region'), { recursive: true }), own(files)
  if (c.country === 'gives') {
    mkdirSync(join(root, 'public/world'), { recursive: true })
    // Not the region tiles a local build may have left there: the road reads Pokkhiraj's, in public/places/sky
    cpSync(join(src, 'public/world'), join(root, 'public/world'), { filter: (f) => !/[\\/]world[\\/]region$/.test(f) })
    own(join(root, 'public/world'))
  }
  // Paths that counted on being alone in a project.
  for (const f of readdirSync(join(code, 'src'), { recursive: true }).map((f) => join(code, 'src', f))) {
    if (!/\.(ts|js|css)$/.test(f)) continue
    const old = readFileSync(f, 'utf8')
    const now = old
      .replace(/(['"])(?:\.\.\/)+public\//g, '$1' + relative(dirname(f), files).replaceAll('\\', '/') + '/')
      .replace(/url\((['"]?)\/(?!\/)/g, 'url($1/places/' + id + '/')
      .replaceAll("unzip('chunks/'", "unzip('../../../world/chunks/'") // the shared country
    if (now !== old) writeFileSync(f, now)
  }
  if (existsSync(join(src, 'handover/credits.md'))) {
    mkdirSync(join(code, 'handover'), { recursive: true })
    cpSync(join(src, 'handover/credits.md'), join(code, 'handover/credits.md'))
    own(join(code, 'handover'))
  }
  // The page: drop the search and share tags, add the bridge before anything else runs.
  let html = readFileSync(join(src, 'index.html'), 'utf8')
  html = html
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<meta\s+(?:property|name)="(?:og:|twitter:|description)[\s\S]*?\/?>/g, '')
    .replace(/<link\s+rel="(?:canonical|icon)"[\s\S]*?\/?>/g, '')
    .replace('src="/src/main.ts"', 'src="./src/main.ts"')
    .replace('<head>', '<head>\n    <meta name="robots" content="noindex" />\n    <script>window.OB_PLACE = "' + id + '"</script>\n    <script src="../bridge.js"></script>')
  writeFileSync(join(code, 'index.html'), html.replace(/\n\s*\n+/g, '\n'))
  console.log(id.padEnd(10), 'from', src.replace(root, '.'))
}
