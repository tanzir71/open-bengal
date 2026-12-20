import { hash } from '../jobs/rng'
import { judge, night, fireHours } from '../jobs/camp'
import { newCast, lift, step } from '../jobs/fishing'
import { season, moon, until, level } from '../jobs/calendar'
import { shore, land, type, road } from '../world'
import type { Game } from '../game'
import { dt } from './motion'
import { act } from '../jobs/run'
import { NIGHT, HELP, SHOP } from '../tuning'
export type Camp = {
  x: number
  z: number
  y: number
  quality: number
  why: string
  bundles: number
  food: number
  fire: number
  guests: number
  near: boolean
}
export function findCamp(g: Game) {
  const { b, run: r, level: lv } = g
  let best: Camp | undefined
  for (let i = 0; i < 24; i++)
    for (let d = 6; d <= NIGHT.shoreM; d += 4) {
      const a = (i * Math.PI) / 12,
        x = b.x + Math.sin(a) * d,
        z = b.z + Math.cos(a) * d
      const shoreM = -shore(x, z, lv)
      if (shoreM < 2 || road(x, z) < 7) continue
      const y = land(x, z, lv),
        slope = Math.max(
          Math.abs(land(x + 3, z, lv) - land(x - 3, z, lv)),
          Math.abs(land(x, z + 3, lv) - land(x, z - 3, lv)),
        )
      const near =
        (r.job?.twists.includes('elephants') ||
          (r.job?.type === 'overnight' && hash(r.job.id + ':camp') % 4 === 0)) ??
        false
      const q = judge({
        slope,
        shoreM,
        wind: g.sky === 'squall' ? 1 : 0,
        trees: type(x, z) === 1 ? 1 : 0.2,
        elephants: near,
        rising: Math.max(0, level(r.day + 1) - lv),
      })
      if (g.stage?.kind === 'camp' && g.inRing && g.atlas.site(g.stage.site).camp && q.why === 'far')
        q.quality = 0.9
      if (!best || q.quality > best.quality)
        best = {
          x,
          y,
          z,
          ...q,
          near,
          bundles: 0,
          fire: 0,
          food: 0,
          guests: r.aboard.people + Number(r.aboard.guide),
        }
      if (q.quality === 1) return best
    }
  if (!best && g.stage?.kind === 'camp' && g.inRing) {
    const [x, z] = g.atlas.site(g.stage.site).land
    best = {
      x,
      z,
      y: Math.max(0, land(x, z, lv)),
      quality: 0.9,
      why: 'Sheltered',
      near: false,
      bundles: 0,
      food: 0,
      fire: 0,
      guests: r.aboard.people,
    }
  }
  return best
}
export function addWood(g: Game) {
  const r = g.run,
    c = r.camp
  if (c && r.wood) {
    r.wood--
    c.bundles++
    c.fire += fireHours(1)
    g.save()
  } else if (!r.wood) g.notice('No wood left')
}
function pitch(g: Game) {
  const c = findCamp(g),
    r = g.run
  if (!c) {
    g.notice('Move closer to a flat shore')
    return
  }
  g.remain = 0
  g.b.v = 0
  g.b.engine = false
  g.b.cruise = false
  r.camp = c
  addWood(g)
  g.save()
}
function rest(g: Game) {
  const r = g.run,
    c = r.camp!
  if (c.near && c.fire >= 3) c.quality = Math.min(1, c.quality + 0.5)
  const result = night(c)
  if (r.job?.type === 'overnight') r.guestMood = result.guestMood
  r.rest = result.rest
  r.comfort = result.guestMood
  r.nightReport = result.woke ? 'The party woke up ' + result.woke + '.' : 'Everyone slept well.'
  delete r.camp
  if (g.stage?.kind === 'camp' && g.inRing) {
    r.lastCamp = g.stage.site
    g.advance()
  } else r.stats.nights++
  g.b.engine = true
  g.pass(until(r.hour, 6) + 0.01)
  g.save()
}
function cast(g: Game) {
  const r = g.run
  if (season(r.day).ban) {
    g.notice('Closed season · no netting')
    return
  }
  if (g.by !== 'water' || Math.abs(g.b.v) > 1.4) {
    g.notice('Stop the boat to set the net')
    return
  }
  g.remain = 0
  g.b.engine = false
  g.b.v = 0
  g.b.light = true
  g.b.cruise = false
  r.casts = (r.casts ?? 0) + 1
  r.cast = newCast({
    seed: r.seed + ':' + r.casts,
    place: r.siteId,
    night: r.day,
    mate: r.aboard.fisher,
    moon: moon(r.day),
  })
  g.save()
}
function landFish(g: Game, kg: number, rui = 0) {
  const r = g.run
  r.stats.kg += kg + rui
  if (g.stage?.kind === 'fish' && g.inRing) {
    const forJob = Math.min(kg, g.stage.p.kg - (r.jobKg ?? 0))
    r.jobKg = (r.jobKg ?? 0) + forJob
    kg -= forJob
    if ((r.jobKg ?? 0) >= g.stage.p.kg) {
      if (r.job?.type === 'overnight') {
        r.food += Math.ceil((r.aboard.people + 1) / 2)
        g.notice('Supper for the camp')
      }
      g.advance()
    }
  }
  r.fish += kg
  r.rui += rui
  if (r.aboard.fisher) r.catchShare = 0.5
}
function haul(g: Game) {
  const r = g.run
  if (!r.cast) return
  const result = lift(r.cast)
  if (g.b.engine || !g.b.light) {
    result.kg = 0
    result.rui = 0
  }
  landFish(g, result.kg, result.rui)
  g.notice(result.kg ? result.kg + ' kg' + (result.rui ? ' plus a big rui' : '') : 'Empty net', 5)
  delete r.cast
  g.save()
}
export function nightAction(g: Game, k: string) {
  const r = g.run,
    c = r.camp
  if (g.page === 'dusk') {
    if (k === 'continue' || k === 'escape') {
      g.show()
      return true
    }
    if (k === 'camp' || k === 'net') g.show()
  }
  if (g.page === 'pitch' && k === 'pitch') {
    g.show()
    pitch(g)
    return true
  }
  if (g.page && k === 'fish-sale' && g.at?.sell.includes('m')) {
    const tk = act.sellFish(r, r.catchShare ?? 1)
    r.catchShare = 1
    g.show()
    g.notice('Catch sold · Tk ' + tk)
    g.save()
    return true
  }
  if (g.page) return false
  if (k === 'wait-dusk' && g.inRing && !g.afterDusk) {
    g.pass(until(r.hour, NIGHT.atHour) + 0.01)
    return true
  }
  if (r.cast) {
    if (k === ' ' || k === 'lift') {
      haul(g)
      return true
    }
    if (k === 'leave') {
      delete r.cast
      g.b.engine = true
      g.save()
      return true
    }
    return false
  }
  if (c) {
    if (k === 'e') {
      addWood(g)
      return true
    }
    if (k === 'z') {
      if (c.near && c.fire < 3 && r.wood) {
        g.notice('Boughs nearby · Feed the fire first')
        return true
      }
      rest(g)
      return true
    }
    if (k === 'meal' && r.food) {
      r.food--
      c.food++
      g.save()
      return true
    }
    if (k === 'f' && !season(r.day).ban && r.hour < 29) {
      landFish(g, NIGHT.shoreCatchKg)
      g.pass(NIGHT.supperS)
      g.notice('Caught 1 kg from shore')
      return true
    }
    if (k === 'leave') {
      delete r.camp
      g.b.engine = true
      g.save()
      return true
    }
  }
  if (k === 'gather' && !c && r.hour < 19) {
    if (r.wood < SHOP.maxWood) {
      r.gatherS = HELP.gatherS
      g.b.v = 0
      g.notice('Gathering wood', HELP.gatherS)
    }
    return true
  }
  if ((k === 'camp' || k === 't') && g.afterDusk && !c) {
    if (Math.abs(g.b.v) > 1.4 || !findCamp(g)) {
      g.notice('Stop near a flat shore')
      return true
    }
    g.show('pitch')
    return true
  }
  if (k === 'f' || k === 'net') {
    if (g.afterDusk) cast(g)
    else g.notice('Set the lamp net after dusk')
    return true
  }
  return false
}
export function nightTick(g: Game) {
  const r = g.run
  if (r.gatherS) {
    r.gatherS -= dt
    if (r.gatherS <= 0) {
      r.wood++
      delete r.gatherS
      g.notice('One bundle of wood')
    }
  }
  if (r.hour >= NIGHT.atHour && r.dusk !== r.day) {
    r.dusk = r.day
    if (!r.cast && !r.camp) {
      g.show('dusk')
      g.save()
      return true
    }
  }
  if (r.cast) step(r.cast, dt, g.b.engine || !g.b.light ? 2 : 0)
  if (r.camp) {
    const c = r.camp
    c.fire = Math.max(0, c.fire - dt / (r.hour >= 19 ? 30 : 60))
    if (r.hour > 29.99) {
      rest(g)
      return true
    }
  }
  if (r.hour > 29.95 && g.stage?.kind === 'fish') {
    delete r.cast
    g.advance()
  }
  if (r.hour > 29.99 && r.cast) {
    delete r.cast
    g.b.engine = true
  }
  return false
}
