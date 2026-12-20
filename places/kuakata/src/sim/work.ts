import { makeOffers, type Offer, type Stage } from '../rules/generator'
import { act } from '../rules/run'
import { WORK } from '../rules/tuning'
import { SPECIES } from '../rules/fish'
import { distance, pull, cast, type Net } from './net'
import type { State, Voyage } from './voyage'
export function contract() {
  return { held: 0, towing: false, started: 0, rough: false, net: null as Net | null }
}
export const task = (r: State) => r.trip?.stages[r.stage]
export const twist = (r: State, k: string) => !!r.trip?.twists.includes(k)
export function board(g: Voyage) {
  const r = g.run
  if (!g.landing) return []
  return makeOffers(g.world, g.sky, {
    seed: r.seed,
    trip: r.trips,
    place: g.landing,
    t: r.t,
    again: r.again,
    recent: r.recent,
    gear: r.gear,
  })
}
export function accept(g: Voyage, offer: Offer) {
  const r = g.run
  r.job = contract()
  r.job.started = r.t
  act.take(r, offer)
  g.anchor()
  g.save()
  g.open('')
}
export const landedKg = (r: State, s: Stage) =>
  r.hold.reduce((a, q) => a + (q.k === s.fish && (!s.gear || q.gear === s.gear) ? q.kg : 0), 0)
export function canWork(g: Voyage) {
  const r = g.run,
    s = task(r)
  if (!s || r.net || r.camp || r.sort || s.kind === 'camp' || s.kind === 'catch') return false
  if (s.fish && landedKg(r, s) < s.kg! - 0.01) return false
  const limit = s.kind === 'search' ? (r.rig.lamp ? s.r! : WORK.search) : s.r || WORK.mooring
  if (distance(r.boat, s) > limit && !(s.place.startsWith('c') && distance(r.boat, s) < 250 && g.ashore))
    return false
  if (s.kind === 'land' && twist(r, 'night') && !g.night) return false
  if (s.kind === 'land' && twist(r, 'ebb') && g.sky.tide(r.t) < -0.6) return false
  return true
}
export function finishStage(g: Voyage) {
  const r = g.run,
    j = r.trip!,
    s = task(r)!
  if (s.kind === 'ashore') act.pass(r, 60 * s.waitH!)
  if (s.kind === 'tow') r.job.towing = true
  if (s.kind === 'haulnet') r.rig.mesh = true
  r.job.held = 0
  if (act.next(r)) {
    if (s.fish) {
      let need = s.kg!
      for (const q of r.hold)
        if (q.k === s.fish && need > 0 && (!j.stages[0].gear || q.gear === j.stages[0].gear)) {
          if (j.premium) q.premium = j.premium
          need -= q.kg
        }
    }
    if (j.smooth && !r.job.rough) j.pay = Math.round(j.pay * WORK.smooth)
    if (j.melts && r.t - r.job.started > j.hours * 60) j.pay = Math.round(j.pay * WORK.melt)
    const pay = act.done(r, true)
    g.say('Trip finished · Tk ' + pay, 6)
    r.job = contract()
  } else g.say('Next · ' + task(r)!.at)
  g.save()
}
export function perform(g: Voyage, dt: number, action: boolean) {
  const r = g.run,
    s = task(r)
  if (!s) return
  if (r.weather.height > 1.1 || r.rig.cool > 0) r.job.rough = true
  if (s.kind === 'catch') {
    if (landedKg(r, s) >= s.kg! - 0.01 && (!s.r || distance(r.boat, s) <= s.r)) finishStage(g)
    return
  }
  if (!canWork(g)) {
    r.job.held = 0
    return
  }
  if (s.kind === 'haulnet') {
    const n = (r.job.net ??= cast(r.boat, {
      ...s,
      id: 'lost',
      i: 0,
      j: 0,
      r: 20,
      d: 0,
      depth: 10,
      density: 0,
      main: '',
      sign: '',
    }))
    if (pull(n, dt, action, r.strength)) {
      r.job.net = null
      finishStage(g)
    }
    return
  }
  if (!action) {
    r.job.held = 0
    return
  }
  g.anchor()
  r.job.held += dt
  if (r.job.held >= (s.kind === 'load' || s.kind === 'board' ? WORK.load : 0.15)) finishStage(g)
}
export function instruction(g: Voyage) {
  const r = g.run,
    s = task(r)!
  if (s.kind === 'catch')
    return (
      (s.gear === 'lamp' ? 'Dip ' : 'Catch ') +
      SPECIES[s.fish!].en +
      ' · ' +
      landedKg(r, s).toFixed(1) +
      ' / ' +
      s.kg +
      ' kg'
    )
  if (s.kind === 'land' && twist(r, 'night') && !g.night) return 'Land after dark · ' + s.at
  if (s.kind === 'land' && twist(r, 'ebb') && g.sky.tide(r.t) < -0.6) return 'Wait for water · ' + s.at
  if (s.kind === 'haulnet' && r.job.net) return 'Haul · ' + Math.round(r.job.net.pulled * 100) + '%'
  return s.kind + ' · ' + s.at + ' · ' + (distance(r.boat, s) / 100).toFixed(1) + ' km'
}
