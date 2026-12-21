import { newSweep, stepSweep, stepSort, sweepResult, type Sweep } from '../sim/ber'
import { BER, PALM } from '../tuning'
import { act, sunset, sunrise } from '../farm/farm'
import { can } from './run'
import { button, body, barOnPaper } from '../ui/kit'
import type { Work } from './work'
import type { Props } from '../render/action'
export function pondPoint(s: Sweep, u: number, v: number) {
  const p = s.pond,
    a = (p.rot * Math.PI) / 180
  return [p.at[0] + Math.cos(a) * u - Math.sin(a) * v, p.at[1] + Math.sin(a) * u + Math.cos(a) * v]
}
export class Round {
  constructor(public work: Work) {}
  get kind() {
    return this.work.stage?.kind
  }
  get active() {
    return this.kind === 'sweep' || this.kind === 'sort'
  }
  get s(): Sweep {
    return this.work.r.sim
  }
  get palm() {
    return this.work.site.field.dates[this.work.stage!.p.palms[this.work.r.stageProgress]]
  }
  start() {
    const w = this.work,
      r = w.r,
      p = w.stage!.p
    r.sim = newSweep({
      pond: w.site.pond,
      crew: r.aboard.crew,
      twists: w.twists,
      seed: r.seed + r.jobIndex,
      sweepS: p.sweepS,
      kg: p.kg,
    })
    w.g.p.warp(pondPoint(this.s, this.s.net.up, -this.s.pond.d / 2 - 1))
    w.g.target = undefined
  }
  tick(dt: number) {
    const w = this.work,
      g = w.g,
      r = w.r,
      s = this.s,
      i = g.host.input
    if (this.kind === 'sort') {
      stepSort(s, dt, i.pressed('act'))
      if (!s.sort!.small.length || s.over) {
        const result = sweepResult(s, r.job!.kg)
        w.quality = result.result * result.backShare
        w.kg = result.keptKg
        w.outcome = result.keptKg + ' kg kept · ' + result.back + ' fish back in the pond'
        if (result.won) w.next()
        else w.fail()
        g.panel = 'catch'
      }
      return
    }
    const pace = (i.held('act') ? (i.held('run') ? 1.65 : 0.78) : 0) * (w.twists.includes('deep') ? 0.7 : 1)
    stepSweep(s, dt, { u: s.net.up + pace * dt, call: can(r).call && i.held('second') })
    const q = pondPoint(s, s.net.up, -s.pond.d / 2 - 1)
    g.p.x = q[0]
    g.p.z = q[1]
    g.p.phase += dt * pace * 5
    g.p.heading = Math.PI / 2 - (s.pond.rot * Math.PI) / 180
    if (s.done) {
      w.next(s)
      g.target = undefined
    } else if (s.over) w.fail()
  }
  hint() {
    const s = this.s,
      t = s.sort
    if (t)
      return {
        prompt: 'E · Return ' + t.small.length + ' small groups',
        sub: t.back + ' released · ' + Math.ceil(BER.sortS - t.t) + ' s',
        bar: barOnPaper(1 - t.t / BER.sortS),
      }
    return {
      prompt:
        s.twists.includes('hyacinth') && !s.net.lift
          ? 'Hold F to clear hyacinth'
          : s.net.lifted
            ? 'Slack · slow down'
            : 'Hold E to pull · F to call',
      sub:
        (s.net.lift > 0 ? 'Floats lifted' : 'Match the crew') + ' · ' + Math.round(s.jumpedKg) + ' kg jumped',
      bar: barOnPaper((s.net.up + s.pond.w / 2) / s.pond.w),
    }
  }
  draw(a: Props) {
    if (!this.active) return
    const s = this.s,
      v = s.pond.d / 2 + 1,
      u = s.net.uc,
      [x, z] = pondPoint(s, u, v),
      [px, pz] = pondPoint(s, s.net.up, -v)
    const m = a.put(
      'seine_net',
      (x + px) / 2,
      0.13 + s.net.lift * 0.18,
      (z + pz) / 2,
      Math.atan2(pz - z, x - px),
    )
    if (m) m.scale.x = Math.hypot(px - x, pz - z) / 20
    for (let i = 0; i < s.crew; i++) {
      const [cx, cz] = pondPoint(s, u - i * 0.95, v)
      a.put(
        i % 2 ? 'neighbour_man' : 'fisherman',
        cx,
        Math.max(0, a.view.w.height(cx, cz)),
        cz,
        Math.PI,
        1.25,
        'seine' + i,
      )
    }
    if (Math.sin(s.t * 2) > 0.8) {
      const [fx, fz] = pondPoint(s, u + 2, 0)
      a.put('item_fish', fx, 1 + Math.cos(s.t * 2), fz, s.t, 1.4)
    }
  }
  sap() {
    const w = this.work,
      g = w.g,
      r = w.r,
      f = g.farm
    switch (this.kind) {
      case 'pots':
        if (f.minute < sunset(f) - 30) g.evening.skip(false)
        w.pots.push(f.minute)
        g.note('Pot hung · bamboo skirt fitted')
        break
      case 'sleep':
        g.evening.skip(true)
        w.next()
        return
      case 'collect': {
        const hours = (1440 - w.pots[r.stageProgress] + sunrise(f)) / 60
        w.sap +=
          hours *
          PALM.dates.lPerHour *
          (w.twists.includes('cold') ? 1.2 : 1) *
          Math.max(0, 1 - (Math.max(0, f.minute - sunrise(f)) / 60) * PALM.dates.soursPerHour)
        g.note(w.sap.toFixed(1) + ' L for boiling')
        break
      }
      case 'boil': {
        const kg = +(w.sap / PALM.dates.litresPerKgGur).toFixed(1)
        g.host.clock.advance?.(PALM.dates.boilMin)
        w.quality = Math.min(1, kg / 2)
        w.next()
        g.note('Boiled ' + kg + ' kg of gur')
        return
      }
    }
    g.p.pose = 0.65
    if (++r.stageProgress === w.stage!.p.palms.length) w.next()
    else w.guide()
  }
  get date() {
    const g = this.work.g
    return g.farm.season === 'winter' && g.farm.dates.find((d) => g.p.distance(d.at) < 3)
  }
  home() {
    const g = this.work.g,
      f = g.farm,
      d = this.date
    if (!d) return false
    if (d.pot?.full) {
      act.takePot(f, d.id)
      g.note('Take the sap home to boil')
    } else if (d.pot) g.note('Collect at sunrise')
    else if (f.minute < sunset(f) - 40) g.note('Return at dusk')
    else {
      act.setPot(f, d.id)
      g.note('Covered pot hung')
    }
    return true
  }
}
