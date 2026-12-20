// Starts a new small game that already fits. Run from the Open Bengal folder:
//   node handover/tools/new-cousin.mjs <id> "<Name>" "<what you do there>" <longitude> <latitude> <stop id>
//   node handover/tools/new-cousin.mjs chaa "Chaa" "Tea stall keeper" 91.735 24.308 sreemangal
// Makes ../<id> (a project of its own, with its own repo later) and src/cousins/<id> (how Open Bengal knows it).
// The save code, random numbers, pixel kit, fonts and the person come from what is already here. Nothing that exists is overwritten.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cousins } from './cousins.mjs'
const [id, name, job, lon, lat, stop] = process.argv.slice(2),
  die = (s) => (console.error(s), process.exit(1))
if (!/^[a-z][a-z0-9]*$/.test(id || '') || !stop || !+lon || !+lat) die(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 4).join('\n'))
const all = cousins(), stops = JSON.parse(readFileSync('public/world/stops.json', 'utf8')), to = '../' + id, here = 'src/cousins/' + id
if (!stops.some((s) => s.id === stop)) die(`No stop called ${stop}. Near there: ` + stops.map((s) => [s.id, Math.hypot(s.x - (lon - 87.6) * 10220.34, s.z - (26.6 - lat) * 11119.5)]).sort((a, b) => a[1] - b[1]).slice(0, 4).map((s) => s[0]).join(', '))
// An empty folder made ahead of time is fine. Anything in it is not touched
if ((existsSync(to) && readdirSync(to).length) || existsSync(here)) die(`${existsSync(here) ? here : to} is already there and not empty`)
cpSync('handover/cousin-template', to, { recursive: true })
for (const f of readdirSync(to, { recursive: true }).map((f) => to + '/' + f)) if (/\.(ts|json|html|md)$/.test(f)) writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__ID__', id).replaceAll('__NAME__', name))
cpSync(to + '/gitignore', to + '/.gitignore')
mkdirSync(to + '/handover'); cpSync(to + '/credits.md', to + '/handover/credits.md')
// the parts every game of this family shares
const from = 'places/rivers/src/'
cpSync(from + 'jobs/rng.ts', to + '/src/rng.ts')
cpSync(from + 'ui/pixel.ts', to + '/src/pixel.ts')
cpSync(from + 'ui/pixel.css', to + '/src/pixel.css')
cpSync(from + 'ui/icons.ts', to + '/src/icons.ts')
cpSync(from + 'ui/fonts', to + '/src/fonts', { recursive: true })
writeFileSync(to + '/src/save.ts', readFileSync('src/life/save.ts', 'utf8').replace("from './seam'", "from './rng'").replace("key: 'open-bengal'", `key: '${id}'`).replace(/^\/\/ The one Open Bengal save.*\n/, ''))
mkdirSync(to + '/public/models/people', { recursive: true })
for (const w of ['m', 'f']) cpSync(`public/person/road_${w}.glb`, `${to}/public/models/people/me_${w}.glb`)
writeFileSync(to + '/public/models/manifest.json', JSON.stringify(['m', 'f'].map((w) => ({ name: 'me_' + w, group: 'people', file: `people/me_${w}.glb` }))))
// how Open Bengal knows it
mkdirSync(here)
writeFileSync(here + '/cousin.json', JSON.stringify({
  id, order: Math.max(...all.map((c) => c.order)) + 1, job, place: name, bn: '', goal: 'Walk about and find the yellow things', keys: [['W', 'Walk'], ['A D', 'Turn'], ['Esc', 'Pause']], icon: 'pin', pin: [+lon, +lat], stops: [stop], first: ['new', 'play-m'], pause: 'play',
  source: { folder: to, onOwnersPc: resolve(to), repo: 'https://github.com/tanzir71/' + id, commit: '', live: `https://tanzir71.github.io/${id}/` },
  saveKey: id, person: { m: 'me_m', f: 'me_f' },
}, null, 2) + '\n')
writeFileSync(here + '/adapter.ts', `// ${name}. One metre there is one real metre, so a tenth of a country metre.
import { adapter, dayAndTime, from, pocket } from '../../life/roles'
const here = from(${+lon}, ${+lat}, 0.1)
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => here(r.pose.x, r.pose.z),
  when: (r) => dayAndTime(r.t),
  now: () => ({ text: 'Find the next yellow thing', key: 'W' }),
  progress: (r) => [r.found],
  lead: (r, who) => void (r.who = who),
})
`)
console.log(`${to} and ${here} are ready.
1. cd ${to} && npm install && npm run dev      build the game there
2. back here: node handover/tools/check-cousin.mjs ${id}
3. npm run places, then node handover/tools/portraits.mjs ${id}
4. npm run build, then npm run check:stitch -- ${id}
Fill in "bn" in ${here}/cousin.json, and the commit once it has a repo.`)
