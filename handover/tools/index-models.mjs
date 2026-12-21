// One list of every model in the project: name -> file. The road layer borrows from the places instead of copying.
//   node handover/tools/index-models.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { cousins } from './cousins.mjs'
// First one wins when two places have a model of the same name.
const order = ['dhaka', 'rivers', 'rangamati', 'sylhet', 'sonargaon', 'kuakata', 'kolkata', 'sky'] // the road's look was made with these first
for (const c of cousins()) if (!order.includes(c.id)) order.push(c.id)
const out = {}
const own = 'public/models/manifest.json'
if (existsSync(own)) for (const m of JSON.parse(readFileSync(own))) out[m.name] = { ...m, file: 'models/' + m.file, from: 'road' }
// A place that keeps its models deeper says where in cousin.json "models"
const dir = Object.fromEntries(cousins().map((c) => [c.id, c.models || 'models']))
for (const id of order.filter((id) => existsSync(`public/places/${id}/${dir[id]}/manifest.json`)))
  for (const m of JSON.parse(readFileSync(`public/places/${id}/${dir[id]}/manifest.json`)))
    out[m.name] ??= { ...m, file: `places/${id}/${dir[id]}/${m.file}`, from: id }
writeFileSync('public/models/index.json', JSON.stringify(Object.values(out)))
console.log(Object.keys(out).length, 'models')
