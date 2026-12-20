// node ask.mjs mohakhali kuakata 07:00   The ways from one stop to another, as the regional map lists them.
import { readFileSync } from 'node:fs'; import { makeNet } from './net.js'; import { plan } from './rides.js'
const net = makeNet(JSON.parse(readFileSync(new URL('../../public/world/stops.json', import.meta.url)))), [a = 'mohakhali', b = 'kuakata', h = '07:00'] = process.argv.slice(2), t = 1440 + +h.slice(0, 2) * 60 + +h.slice(3)
const hm = (t) => { t = Math.round(t) % 1440; return String((t / 60) | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') }
console.log(net.by[a].en, 'to', net.by[b].en, Math.round(net.km(a, b)), 'km'); for (const p of plan(net, 'mukto', a, b, t)) console.log(' ', p.legs.map((l) => `${l.ride.kind} ${hm(l.leave)} ${l.from} > ${l.to} ${Math.round(l.km)} km Tk ${l.tk}`).join(', then '), '| there', hm(p.arrive), '| Tk', p.tk, '|', (p.min / 60).toFixed(1), 'h')
