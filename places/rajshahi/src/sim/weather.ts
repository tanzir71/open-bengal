// From ../sylhet/src/sim/weather.ts, reference/missions/orchard.js
import { storm, ready, variety } from '../jobs/orchard'
import { act, can } from '../jobs/run'
import { WEATHER as W, ORCHARD as O, CLOCK, KOTA, DRIVE, DAYS } from '../tuning'
import { tell, under, weight, type Run } from './picking'
import { dist, type MapData } from '../world/map'
import { stage, twist, next, nearWork, target } from './work'
import { pulpPay } from '../jobs/market'
export const weatherState = () => ({
  warningS: 0,
  hitS: 0,
  forecastDay: -1,
  stormDay: -1,
  permitFor: '',
  fallenS: 0,
  pulpKg: 0,
  lamp: false,
  watching: false,
  watchS: 0,
  visitS: 0,
  visits: 0,
  visitor: '',
  gap: { x: 0, z: 0 },
  post: { x: 0, z: 0 },
  guest: { x: 0, z: 0 },
  ropes: [0, 0, 0],
  sheetS: 0,
})
export const raining = (r: Run) => r.hitS > 0 || twist(r, 'rain')
export function weather(r: Run, dt: number) {
  if (r.watching) return
  if (r.fallenKg > 0 && (r.fallenS -= dt) <= 0) r.fallenKg = 0
  const forecast = r.storms.find((s) => s.day === r.day)
  if (
    r.forecastDay !== r.day &&
    ((forecast && r.hour >= forecast.hour - O.storm.warnH) || twist(r, 'norwester'))
  ) {
    r.forecastDay = r.day
    r.warningS = W.warnS
    tell(r, 'Nor’wester in three hours')
  }
  if (r.warningS > 0 && (r.warningS -= dt) <= 0) {
    r.stormDay = r.day
    r.hitS = W.stormS
    const down = storm(r, r.trees, forecast?.strength)
    r.fallenKg += down
    r.stats.kgLost += down
    r.fallenS = O.fallen.rotH * CLOCK.hourS
    r.revision++
    tell(r, down + ' kg down · gather for pulp')
  }
  r.hitS = Math.max(0, r.hitS - dt)
}
export function permit(r: Run) {
  const v = r.trees.find((t) => t.crop > 0 && variety(t.variety).from === r.day + 1)
  if (!v || r.warningS <= 0) {
    tell(r, 'No new variety tomorrow')
    return
  }
  r.permit = true
  r.permitFor = v.variety
  r.revision++
  tell(r, 'Early note · ' + variety(v.variety).en)
}
export function gather(r: Run, hold: boolean, dt: number) {
  if (hold && r.fallenKg > 0 && (under(r) || r.watching)) {
    const kg = Math.min(r.fallenKg, dt * W.fruitKgS)
    r.pulpKg += kg
    r.fallenKg -= kg
    if (r.fallenKg < 0.01) {
      r.fallenKg = 0
      tell(r, 'Pulp buyer at the haat')
    }
  }
}
export function pulp(r: Run) {
  const pay = pulpPay(r.pulpKg)
  act.sold(r, pay, r.pulpKg)
  r.pulpKg = 0
  tell(r, 'Pulp · Tk ' + pay)
}
export function watch(r: Run, post: { x: number; z: number }) {
  r.watching = true
  r.hour = CLOCK.dayEnd
  r.watchS = r.visits = 0
  r.visitS = W.intervalS
  r.visitor = ''
  r.post = { x: post.x, z: post.z }
  r.gap = { x: post.x + W.gapM, z: post.z }
  r.pose.on = 'foot'
  r.speed = 0
  r.cruise = false
  r.revision++
  if (!r.pickers) r.fallenKg += O.thief.takeKg
}
export function night(r: Run, light: boolean, whistle: boolean, dt: number) {
  const th = O.thief,
    s = stage(r),
    hours = s?.kind === 'guard' ? s.p.hours : W.watchHours
  r.watchS += dt
  r.hour = CLOCK.dayEnd + r.watchS / CLOCK.nightHourS
  if (s?.kind === 'guard') r.stageProgress = r.watchS / (hours * CLOCK.nightHourS)
  if (light) r.lamp = !r.lamp
  if (r.watchS >= hours * CLOCK.nightHourS) {
    r.watching = false
    r.lamp = false
    r.visitor = ''
    r.stats.nights++
    if (s?.kind === 'guard') next(r)
    return true
  }
  if (!r.pickers) {
    r.visitor = ''
    return
  }
  r.visitS -= dt
  if (!r.visitor && r.visitS <= 0 && r.visits < W.visits) {
    r.visits++
    r.visitor = 'approach'
    r.visitS = can(r).dog ? th.dogWarnS : th.warnS
    Object.assign(r.guest, r.gap)
    tell(r, can(r).dog ? 'Dog barking · light the lamp' : 'Rustle at the gap')
  }
  if (!r.visitor) return
  const stop = () => {
    r.visitor = ''
    r.visitS = W.intervalS
    tell(r, 'The sack stays here')
  }
  const d = dist(r.guest, r.pose)
  if (r.visitor !== 'leave' && r.lamp && d < th.lampM) {
    stop()
    return
  }
  if (r.visitor === 'approach') {
    r.guest.x = Math.max(r.post.x, r.guest.x - W.approachMs * dt)
    if (r.visitS <= 0 && r.guest.x === r.post.x) {
      r.visitor = 'tree'
      r.visitS = W.sackS
    }
  } else if (r.visitor === 'tree') {
    if (whistle && d < W.whistleM) {
      stop()
      return
    }
    if (r.visitS <= 0) r.visitor = 'leave'
  } else {
    if (dist(r.pose, r.gap) < th.blockM) {
      stop()
      return
    }
    r.guest.x += W.leaveMs * dt
    if (r.guest.x >= r.gap.x) {
      let left = th.takeKg
      for (const t of r.trees) {
        if (!ready(t, r.day)) continue
        const n = Math.min(left, t.crop)
        t.crop -= n
        left -= n
        if (left <= 0) break
      }
      r.stats.kgLost += th.takeKg - left
      r.visitor = ''
      r.visitS = W.intervalS
      tell(r, 'Lost ' + Math.round(th.takeKg - left) + ' kg')
    }
  }
}
export function crew(r: Run, map: MapData, catching: boolean, call: boolean, dt: number) {
  const s = stage(r),
    c = can(r)
  if (!s || !c.crewPick || s.kind !== 'pick' || !nearWork(r, map, s)) return
  if (call) tell(r, 'Crew at the next tree')
  for (let i = 0; i < c.ropes; i++) {
    const v = (r.ropes[i] += dt)
    if (v < KOTA.ropeFillS) continue
    if ((catching && c.sheet) || call) {
      r.stageProgress += W.crewCatch
      r.ropes[i] = 0
      tell(r, 'Basket caught')
    } else if (v > KOTA.ropeFillS + KOTA.ropeWaitS) {
      r.ropes[i] = 0
      r.stats.kgLost += KOTA.fruitKg
      tell(r, 'One fruit dropped')
    }
  }
  if (r.stageProgress >= s.p.trees) next(r)
}
