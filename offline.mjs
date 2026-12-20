// From ../ambulance/offline.mjs, partitioned by cousin and installed in the background.
import { readdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cousins } from './handover/tools/cousins.mjs'
const paths = readdirSync('docs', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js' && !f.name.startsWith('.'))
  .map((f) => './' + (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^docs\//, ''))
  .sort()
const revision = createHash('sha256').update(readFileSync('offline.mjs'))
const groups = Object.fromEntries(cousins().map((c) => [c.id, []]))
const road = [],
  shell = []
for (const p of paths) {
  revision.update(p).update(readFileSync('docs/' + p))
  const [, folder, id] = p.split('/')
  if (folder === 'places' && id in groups) groups[id].push(p)
  if (
    folder === 'places' &&
    id in groups &&
    !p.includes('/models/') &&
    !p.includes('/world/region/') &&
    !/^\.\/places\/(rivers\/audio\/(calm|night|diesel|horn|rain|market|azan)|sky\/audio\/morning)\.mp3$/.test(p)
  )
    continue
  if (folder === 'world' && !p.includes('/chunks/') && !/\/(roads|stops)\.json$/.test(p)) continue
  if (p.startsWith('./assets/') || p === './index.html' || p.endsWith('/bridge.js')) shell.push(p)
  else road.push(p)
}
groups.road = road
writeFileSync(
  'docs/sw.js',
  `// From ../ambulance/offline.mjs. Generated at build time.
const prefix='open-bengal-',version=prefix+'${revision.digest('hex').slice(0, 12)}'
const shell=${JSON.stringify(shell)},groups=${JSON.stringify(groups)}
const scope=self.registration.scope
const saving=new Map()
async function store(files){
 const cache=await caches.open(version)
 const keys=new Set((await cache.keys()).map(r=>r.url))
 const pending=files.filter(f=>!keys.has(new URL(f,scope).href))
 for(let i=0;i<pending.length;i+=6)await Promise.all(pending.slice(i,i+6).map(async f=>{
   const r=await fetch(f,{cache:'no-cache'})
   if(!r.ok)throw Error(f)
   await cache.put(f,r)
 }))
}
self.addEventListener('install',e=>e.waitUntil(store(shell).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{
 const id=e.data?.save
 if(!Object.hasOwn(groups,id))return
 if(!saving.has(id))saving.set(id,store(groups[id]).catch(()=>{saving.delete(id);throw Error(id)}))
 e.waitUntil(saving.get(id).then(()=>e.source?.postMessage({saved:id}),()=>e.source?.postMessage({missed:id})))
})
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(scope)||r.headers.has('range'))return
 e.respondWith((async()=>{
   const cache=await caches.open(version)
   const url=new URL(r.url)
   if(url.pathname.endsWith('/'))url.pathname+='index.html'
   const hit=await cache.match(url.href,{ignoreSearch:true,ignoreVary:true})
   if(hit)return hit
   const res=await fetch(r)
   if(res.ok)await cache.put(url.href,res.clone()).catch(()=>{})
   return res
 })())
})
`,
)
