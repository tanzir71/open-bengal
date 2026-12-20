import { stock, rumour } from '../jobs/stock'
import { act } from '../jobs/run'
import { makeRng, hash } from '../jobs/rng'
import { RIDE, FUEL, HELP, DRIVE } from '../tuning'
import type { Game } from '../game'
import { position } from './motion'
import type { Id } from '../world'
import type { Fuel } from '../jobs/types'

export function supply(g: Game, id: Id, kind: Fuel = g.fuel) {
  const r = g.run,
    p = g.atlas.site(id),
    q = stock(r.seed, r.day, p)[kind]
  if (!q) return null
  if (r.sold[id] > r.day) {
    q.price = FUEL[kind]
    q.litres = 200
  }
  if (
    r.job?.twists.includes('nofuel') &&
    kind === 'diesel' &&
    (r.sold[id] ?? 0) <= r.day &&
    !p.sell.includes('d')
  )
    q.litres = 0
  q.litres = Math.max(0, q.litres - (r.bought?.[id + kind] ?? 0))
  return q
}
export function pour(g: Game, can = false) {
  const p = g.at,
    r = g.run,
    k = g.fuel
  if (!p) return
  const q = supply(g, p.id)
  if (!q || !q.litres) return
  const cans = (r.reserve ??= { octane: 0, diesel: 0 })
  const room = can
    ? Math.max(0, g.freeCans * FUEL.hand - cans.octane - cans.diesel)
    : RIDE[g.b.ride].tank - r.fuel[k]
  const amount = Math.min(0.5, q.litres, room, Math.max(0, r.money / q.price))
  if (amount < 0.001) return
  if (can) {
    r.money -= Math.ceil(amount * q.price)
    cans[k] += amount
  } else act.buyFuel(r, g.by, amount, q.price)
  const bought = (r.bought ??= {})
  bought[p.id + k] = (bought[p.id + k] ?? 0) + amount
  g.save()
}
export function refill(g: Game) {
  const k = g.fuel,
    r = g.run
  if (!r.reserve?.[k]) return
  const l = Math.min(r.reserve[k], RIDE[g.b.ride].tank - r.fuel[k])
  r.reserve[k] -= l
  r.fuel[k] += l
  g.notice('Poured ' + l.toFixed(1) + ' L')
  g.save()
}
export function burn(g: Game, distance: number) {
  const r = g.run,
    p = g.at
  if (p && !r.told.includes(p.id)) r.told.push(p.id)
  if (!g.dry && g.b.engine) {
    // Batch the reference burn function, which rounds each debit to a millilitre.
    const m = (r.unbilled ??= { road: 0, water: 0 })
    m[g.by] += distance
    if (m[g.by] >= DRIVE.burnBatchM) {
      act.burn(r, g.by, DRIVE.burnBatchM)
      m[g.by] -= DRIVE.burnBatchM
      if (g.dry) {
        g.b.cruise = false
        g.notice('Tank empty · H for help')
      }
    }
  } else r.stats.metres += distance
  if (r.job && r.aboard.people && r.jobClockS >= 40 && r.heard !== r.job.id) {
    r.heard = r.job.id
    const tip = rumour(g.atlas, r, makeRng(r.job.id + ':fuel'))
    if (tip) {
      const q = supply(g, tip.place, tip.kind)
      r.told.push(tip.place)
      g.notice(
        (r.aboard.fisher
          ? 'Ratan'
          : r.aboard.guide
            ? 'Mita'
            : ['Maya', 'Tapan', 'Rina', 'Suman'][hash(r.job.id) % 4]) +
          ' · ' +
          g.atlas.site(tip.place).en +
          (q?.litres ? ' has ' + tip.kind + ' today.' : ' is out of ' + tip.kind + '.'),
        7,
      )
    }
  }
}
export function help(g: Game) {
  const r = g.run
  if (!g.dry) return
  if (g.by === 'road') {
    if (r.money < HELP.litreTk) {
      g.notice('Hold W to push to the next stand')
      return
    }
    r.fuel.octane++
    r.money -= HELP.litreTk
    g.notice('One litre of octane · Tk ' + HELP.litreTk)
  } else {
    const p = g.atlas.site(r.siteId)
    const port =
      [p, ...g.atlas.reach(r.siteId, 'water', r.level, 50000).map((q) => q.to)].find(
        (q) => q.moor && q.sell.includes('d'),
      ) ?? p
    const price = Math.min(
      HELP.towTk[1],
      HELP.towTk[0] + Math.round((g.atlas.byWater(r.siteId, port.id, r.level) ?? 0) * DRIVE.kmPerM) * 10,
    )
    if (r.money < price) {
      g.notice('Paddle with A and D, or alternate left and right')
      return
    }
    r.money -= price
    g.jump(position(port, g.b.ride, g.level))
    r.siteId = r.parked.water = port.id
    g.notice('Towed to ' + port.en + ' · Tk ' + price)
  }
  g.pass(HELP.askMin)
  g.save()
}
