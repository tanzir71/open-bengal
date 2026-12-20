// From reference/journey/test.mjs and the fixed-step player. Exercise the actual saved journey through arrival.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openRoads } from '../../src/world/roads.ts'
import { newLife } from '../../src/life/life.ts'
import { Journey } from '../../src/road/journey.ts'
import { boardFerry, gate, stamp, exchange, cross } from '../../src/road/crossings.ts'
import { jobs, take } from '../../src/road/work.ts'
import { mount, offers, callGap } from '../../src/road/truck.ts'
import { makeLost } from '../../src/life/lost.ts'
const fetch = globalThis.fetch
globalThis.fetch = async (f) => new Response(readFileSync('public/' + f))
const roads = await openRoads('world/')
globalThis.fetch = fetch
const make = (stop = 'mohakhali') => {
  const l = newLife('road-158', 'f')
  l.road.stop = stop
  l.purse.Tk = 20000
  return new Journey(roads, l)
}
const steps = (j) => {
  let i = 0
  while (j.ticket && i++ < 180000) {
    if (j.s.crossing === 'ghat') assert.ok(boardFerry(j))
    else if (j.s.crossing === 'border') {
      stamp(j)
      cross(j)
    }
    if (j.s.truck) {
      if (j.s.event?.kind === 'gap') callGap(j, 'go')
      if (j.s.event?.kind === 'rain' || j.s.event?.kind === 'shift') callGap(j, 'ropes')
      if (j.s.truck.mode === 'driver') j.keys.add('KeyW')
    }
    j.tick(1 / 60)
    if (i === 150) {
      j.snapshot()
      j = new Journey(roads, structuredClone(j.life))
    }
  }
  assert.ok(!j.ticket, 'Journey stalled near ' + j.s.stop + ' to ' + j.dest)
  assert.equal(j.life.who, 'f')
  return j
}
for (const stop of roads.stops) {
  const j = make()
  if (j.s.stop === stop.id) continue
  const p = j.routes(stop.id)[0]
  assert.ok(j.buy(p))
  const end = steps(j)
  assert.equal(end.here.id, stop.id)
}
console.log('Every destination reachable from Mohakhali, with reload')
const j = make('paturia')
gate(j)
assert.equal(j.s.crossing, 'ghat')
assert.equal(steps(j).s.stop, 'daulatdia')
const border = make('benapole')
border.s.t = 1200
gate(border)
stamp(border)
assert.equal(border.s.t, 1440 + 360 + 55)
assert.ok(exchange(border))
assert.equal(border.life.purse['₹'], 704)
cross(border)
assert.equal(steps(border).s.stop, 'petrapole')
const delivery = make()
const job = jobs(delivery)[0]
take(delivery, job)
const price = delivery.routes(job.to)[0]
delivery.buy(price)
const delivered = steps(delivery)
assert.equal(delivered.s.done, 1)
assert.equal(delivered.life.purse.Tk, 20000 - price.tk + delivered.s.receipt.paid)
console.log('Crossings and payment passed')
let truck = make()
for (let trip = 0; trip < 4; trip++) {
  const o = offers(truck, truck.s.stop === 'mohakhali' ? 'savar' : 'mohakhali')[0]
  assert.ok(mount(truck, o.p, o.id, o.load, trip === 3 ? 'driver' : 'helper'))
  assert.ok(truck.hour >= 22 || truck.hour < 6)
  for (let k = 0; k < 60; k++) truck.tick(1 / 60)
  truck.roadside()
  truck.snapshot()
  const off = new Journey(roads, structuredClone(truck.life))
  assert.ok(off.s.roadside)
  assert.ok(Math.hypot(off.point.x - truck.point.x, off.point.z - truck.point.z) < 4)
  off.roadside()
  truck = steps(off)
}
assert.ok(truck.s.trust[0] >= 4)
console.log('Trust, wheel and truck ban passed')
for (const active of [true, false]) {
  const lost = makeLost()
  lost.arrive(0)
  let n = 0
  for (let i = 1; i <= 45; i++) {
    if (active) lost.touch(i)
    n += lost.look(i, active ? String(i) : 'idle', [i, i])
  }
  assert.equal(n, active ? 0 : 1)
}
console.log('Reminders passed')
