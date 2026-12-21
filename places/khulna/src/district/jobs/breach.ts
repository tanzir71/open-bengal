import { can } from './run'
import { newBreach, stepBreach, breachResult, tideAt, dryShare, type Breach } from '../sim/bandh'
import { BANDH } from '../tuning'
import { body, button, card, title, barOnPaper, C } from '../ui/kit'
import type { Work } from './work'
export class BreachJob {
  constructor(public work: Work) {}
  get active() {
    return this.work.stage?.kind === 'hold'
  }
  get s(): Breach {
    return this.work.r.sim
  }
  get data() {
    return this.work.site.bandh
  }
  begin() {
    const w = this.work,
      r = w.r,
      s = w.stage!
    r.sim = newBreach({
      ...this.data,
      area: s.p.area,
      holdS: s.p.holdS,
      seed: r.seed + r.jobIndex,
      crew: r.aboard.crew,
      twists: w.twists,
    })
    this.guide('pit')
  }
  guide(id: string) {
    const p = this.data[id]
    if (p)
      this.work.g.guide(
        p,
        (
          { pit: 'Borrow pit', high: 'High road', gher: 'Lift fry', breach: 'The gap' } as Record<
            string,
            string
          >
        )[id],
      )
  }
  tick(dt: number) {
    const w = this.work,
      g = w.g,
      p = g.p,
      i = g.host.input,
      S = this.s,
      b = this.data
    const fill = p.distance(b.pit) < 6,
      atFry = b.gher && p.distance(b.gher) < 6,
      high = p.distance(b.high) < 6
    const dx = p.x - b.breach[0],
      dz = p.z - b.breach[1],
      r = Math.hypot(dx, dz)
    if (r < 10 && r > 2 && S.area > 0) {
      const push = dt * (w.twists.includes('current') ? 0.65 : 0.3)
      p.x -= (dx / r) * push
      p.z -= (dz / r) * push
    }
    const e = stepBreach(S, dt, {
      x: p.x,
      z: p.z,
      fill: !g.panel && fill && i.held('act'),
      place: i.pressed('act'),
      lift: !g.panel && atFry && i.held('act'),
      herd: high && i.pressed('act') ? S.ducks.left : 0,
    })
    if (e.filled) g.host.events.emit('audio:cue', 'sack')
    if (e.second) g.note('Second crack · split the sacks')
    if (e.fry) g.note('Fry lifted')
    if (e.ducks) g.note(e.ducks + ' ducks safe')
    if (S.over) {
      const result = breachResult(S)
      w.quality = result.result
      w.sacks = result.sacks
      w.outcome =
        Math.round(result.dry * 100) +
        '% dry · ' +
        result.ducks +
        ' ducks safe · fry ' +
        (result.fry ? 'lifted' : 'lost')
      g.evening.log.push(w.outcome)
      if (result.won) w.next()
      else w.fail()
      g.panel = 'outcome'
    }
  }
  get action() {
    const p = this.work.g.p,
      b = this.data
    if (p.distance(b.high) < 6) return 'Herd'
    if (b.gher && p.distance(b.gher) < 6) return 'Lift fry'
    if (p.distance(b.pit) < 6) return can(this.work.r).chain ? 'Chain' : 'Fill'
    return 'Lay sack'
  }
  info() {
    const s = this.s
    return {
      prompt:
        Math.round(dryShare(s) * 100) + '% dry · ' + s.sacks + ' sacks · ' + Math.ceil(s.holdS - s.t) + ' s',
      sub: 'Tide ' + tideAt(s).toFixed(1) + ' m · hold E · F for tasks',
      bar: barOnPaper(tideAt(s) / BANDH.crestM, C.sky),
    }
  }
  tasks() {
    const s = this.s
    return card(
      'At the bandh',
      body('Hold E at the pit. The crew pass the sacks.') +
        button('rescue/pit', 'Borrow pit · ' + s.sacks + ' sacks', 'mustard') +
        button('rescue/high', 'High road · ' + s.ducks.left + ' ducks', 'line') +
        (s.gher
          ? button(
              'rescue/gher',
              'Gher · ' + (s.fry.lifted ? 'safe' : s.fry.lost ? 'lost' : 'hold E for 6 s'),
              'line',
            )
          : '') +
        button('rescue/breach', 'Inspect the gap', 'line'),
    )
  }
}
