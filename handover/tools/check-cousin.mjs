// Does a game fit into Open Bengal? Reads its files, changes nothing. Run from the Open Bengal folder:
//   node handover/tools/check-cousin.mjs <id>          a cousin that has a folder in src/cousins
//   node handover/tools/check-cousin.mjs ../some-game  any game, before you write its cousin.json
//   node handover/tools/check-cousin.mjs               all of them
// Every line marked FIX would break it. Each says what to do. stitch-check.mjs then proves it live.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { cousins } from './cousins.mjs'
const own = JSON.parse(readFileSync('package.json', 'utf8')).dependencies,
  stops = JSON.parse(readFileSync('public/world/stops.json', 'utf8')).map((s) => s.id),
  icons = readFileSync('reference/ui/icons.js', 'utf8'),
  all = cousins(), ask = process.argv[2]
const list = !ask ? all : all.filter((c) => c.id === ask || resolve(c.source.folder) === resolve(ask))
if (!list.length) list.push({ id: basename(resolve(ask)), source: { folder: ask }, loose: true })
let total = 0
for (const c of list) {
  const bad = [], look = [], fix = (s) => bad.push(s), see = (s) => look.push(s)
  const root = [c.source.folder, '../' + basename(c.source.folder), c.source.onOwnersPc || '', '.import/' + c.id].find((f) => f && existsSync(join(f, 'index.html')))
  if (!root) { console.log(`\n${c.id}\n  FIX      no game at ${c.source.folder}. Clone ${c.source.repo || 'its repo'} there`); total++; continue }
  const has = (f) => existsSync(join(root, f)), read = (f) => readFileSync(join(root, f), 'utf8')
  for (const f of ['src/main.ts', 'public', 'package.json']) if (!has(f)) fix(`${f} is missing. Open Bengal builds src/main.ts and serves public/`)
  const files = has('src') ? readdirSync(join(root, 'src'), { recursive: true }).map((f) => 'src/' + String(f).replaceAll('\\', '/')).filter((f) => /\.(ts|js|css)$/.test(f)) : [],
    code = files.map((f) => [f, read(f)]), find = (re) => code.filter(([, t]) => re.test(t)).map(([f]) => f), any = (re) => code.some(([, t]) => re.test(t))
  const pk = has('package.json') ? JSON.parse(read('package.json')) : {}, html = read('index.html')
  // one build for all
  for (const [n, v] of Object.entries(pk.dependencies || {})) if (!own[n]) fix(`it needs ${n} ${v}. Add it to package.json here, or do without it`); else if (own[n] !== v) fix(`${n} is ${v} there and ${own[n]} here. Use ${own[n]}, so it is loaded once`)
  if (has('vite.config.ts') && /plugins\s*:/.test(read('vite.config.ts'))) see('its vite.config.ts has plugins. Only what they do at run time matters here: see import-places.mjs for how region tiles were handled')
  if (!html.includes('<head>')) fix('index.html needs a plain <head>: the bridge goes right after it')
  if (!/src="(\.?\/)src\/main\.ts"/.test(html)) fix('index.html must start the game with <script type="module" src="/src/main.ts">')
  for (const f of find(/(?:fetch|loadAsync|new URL|Worker)\(\s*[`'"]\//)) fix(`${f} loads a file by a path that starts with /. Use ./ so it works one folder down`)
  // start, go on, stop
  const act = (a) => html.includes(`="${a}"`) || any(new RegExp(`data-(?:act|do|menu|action)=\\\\?["'\`]${a}\\b|["'\`]${a}["'\`]`))
  if (!any(/data-(act|do|menu|action)=/) && !/data-(act|do|menu|action)=/.test(html)) fix('buttons need data-act="..." (or data-do, data-menu, data-action): the bridge presses them by that name')
  for (const a of ['new', 'resume', ...(c.first || [])]) if (!act(a)) fix(`no button called "${a}" was found`)
  // the save
  if (!any(/\.run\.a/) || !any(/sum: hash\(body\)/)) fix('it does not save the way the family does. Copy src/life/save.ts and change the key')
  if (!any(/pagehide/)) fix('it must save on pagehide: that is how Open Bengal asks for a save')
  // A host may put its own prefix in front, as 'jonaki.' + 'khulna.run.a'. Each part must be in the code
  if (c.saveKey && c.saveKey.split('.').some((k) => !any(new RegExp(`['"\`]${k}['"\`.]`)))) fix(`saveKey is "${c.saveKey}", which its code never mentions`)
  if (any(/\b(indexedDB|sessionStorage)\b/)) see(`${find(/\b(indexedDB|sessionStorage)\b/)}: only localStorage reaches the one save. Anything kept elsewhere stays behind`)
  // the page it lives in
  // 'k' + i builds a name, not a key
  if (any(/KeyK\b|['"]k['"](?!\s*\+)/)) fix(`${find(/KeyK\b|['"]k['"](?!\s*\+)/)} uses K. K opens the regional map everywhere`)
  if (any(/\b(window\.top|window\.parent|top\.location|parent\.)/)) see('it reaches outside its own page')
  if (any(/location\.(assign|replace)\(|location\.href\s*=/)) fix('it navigates away. Inside Open Bengal that would lose the frame')
  if (!/class="mark"/.test(html) && !any(/class=\\?["']mark|\.mark\b/)) see('the tanziro.com link should have class="mark", so two of them never show at once')
  // the person
  // Most games keep their models in public/models. A game that keeps them deeper says where in cousin.json "models"
  const dir = 'public/' + (c.models || 'models')
  if (has(dir + '/manifest.json')) {
    const kit = JSON.parse(read(dir + '/manifest.json'))
    if (!kit.every((m) => m.name && m.file)) fix(`${dir}/manifest.json must list { name, file } for every model`)
    for (const [w, n] of Object.entries(c.person || {}).filter(([k]) => k === 'm' || k === 'f')) {
      const m = kit.find((q) => q.name === n)
      if (!m) { fix(`person.${w} is "${n}", which is not in its manifest`); continue }
      const b = readFileSync(join(root, dir, m.file)), nodes = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).nodes.map((q) => q.name)
      for (const k of ['head', 'arm_l', 'arm_r']) if (!nodes.includes(k)) fix(`${n} has no node called ${k}, so it cannot be dressed as you`)
    }
  } else see(`no ${dir}/manifest.json: the road cannot borrow its models and the player cannot be dressed. If they are elsewhere, set "models" in cousin.json`)
  if (!c.person && !c.loose) see('cousin.json has no "person", so the player will not be the same person as everywhere else')
  // size and papers
  const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(join(d, e.name)) : statSync(join(d, e.name)).size), 0)
  if (has('public')) { const mb = size(join(root, 'public')) / 1e6; if (mb > 16 && !c.country) see(`public/ is ${mb.toFixed(0)} MB. Under 10 is better: GitHub Pages stops at 1 GB for the whole site`) }
  if (!has('handover/credits.md')) see('no handover/credits.md. Its sources must be on the credits screen')
  if (c.loose) see(`there is no src/cousins/${c.id} yet. Write it by ADDING_A_GAME.md, step 2`)
  else {
    const d = `src/cousins/${c.id}`
    if (!existsSync(d + '/cousin.json') || !existsSync(d + '/adapter.ts')) fix(`${d} needs cousin.json and adapter.ts. The folder must be named like the id`)
    if (all.filter((q) => q.order === c.order).length > 1) fix(`order ${c.order} is used twice`)
    for (const s of c.stops) if (!stops.includes(s)) fix(`there is no stop called ${s}`)
    if (!new RegExp(`["']?${c.icon}["']?\\s*:`).test(icons)) fix(`there is no icon called ${c.icon} in reference/ui/icons.js`)
    if (!c.goal || c.goal.length > 60) fix('"goal" must say what to do there in one line of at most 60 letters. It is the first thing a new player reads')
    if (!Array.isArray(c.keys) || c.keys.length < 1 || c.keys.length > 3 || c.keys.some((k) => k.length !== 2 || k[1].length > 26)) fix('"keys" must hold one to three pairs, ["E", "What it does"], at most 26 letters each')
    if (!c.pause || !act(c.pause)) fix(`"pause" must be the data-act of the button on its pause card that goes back to play${c.pause ? `. "${c.pause}" was not found` : ''}`)
    if (existsSync(d + '/adapter.ts')) for (const f of ['at', 'when', 'now', 'progress']) if (!new RegExp(`\\b${f}:`).test(readFileSync(d + '/adapter.ts', 'utf8'))) fix(`${d}/adapter.ts has no ${f}`)
    if (!c.bn) see('"bn" is empty. The map and the place sign show it')
    if (!c.source.commit) see('"commit" is empty. Fill it in once it has a repo, so a fresh clone builds the same game')
  }
  total += bad.length
  console.log(`\n${c.id}   ${root}${bad.length ? '' : '   fits'}`)
  for (const s of bad) console.log('  FIX     ', s)
  for (const s of look) console.log('  look at ', s)
}
console.log(`\n${list.length} checked, ${total} to fix`)
process.exit(total ? 1 : 0)
