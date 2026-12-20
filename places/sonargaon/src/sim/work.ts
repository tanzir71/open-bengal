import { auction } from './auction'
import { act, cartRoom } from '../jobs/run'
import { dist, places } from '../world/map'
import { atLoom } from './walk'
import type { Life } from './street'
import { payText } from '../jobs/text.en'
export const here = (life: Life) => {
  const { run: r, p } = life,
    s = r.job?.stages[r.stage]
  return !!s && (s.site === r.loom ? atLoom(p) : dist(s, p) <= Math.max(12, s.radiusM))
}
export function work(life: Life, dt: number, hold: boolean, save: () => void) {
  const { run: r, p, tell } = life,
    j = r.job
  if (!j) return
  r.jobClockS += dt
  const s = j.stages[r.stage]
  if (s.kind === 'jump') return
  if (s.kind === 'buy') {
    if (r.cart.filter((g) => g.good === s.p.good).length >= s.p.n) {
      act.stageDone(r)
      save()
    }
    return
  }
  const ready = here(life) && p.speed < 0.8
  if (s.kind === 'sleep') {
    if (ready && hold) {
      if ((r.stageProgress += dt) >= 1) {
        const news = act.stay(places(), r, s.site)
        p.ride = ''
        act.stageDone(r)
        save()
        return news
      }
    } else r.stageProgress = 0
    return
  }
  if (!ready || !p.cart || life.drops.length || (s.kind === 'board' && !hold)) {
    if (!auction(r)) r.stageProgress = 0
    return
  }
  if (s.kind === 'load' && cartRoom(r) < 1) return
  const need = s.p.waitS ?? (s.kind === 'board' ? s.p.n * 2 : 2)
  if ((r.stageProgress += dt) < need) return
  if (s.kind === 'load') life.cargo = 1
  if (s.kind === 'deliver' && s.p.good) {
    if (r.cart.filter((g) => g.good === s.p.good).length < s.p.n) {
      tell('Order incomplete')
      r.stageProgress = 0
      return
    }
    for (let i = 0; i < s.p.n; i++)
      r.cart.splice(
        r.cart.findIndex((g) => g.good === s.p.good),
        1,
      )
  }
  if (act.stageDone(r) === 'done') {
    const late = j.timeLimitS && r.jobClockS > j.timeLimitS
    const points = act.complete(places(), r)
    life.cargo = 0
    life.bid.calls = 0
    life.bid.away = 0
    life.bid.answer = 0
    tell('+' + points + ' · ' + (late ? 'Late · half pay' : payText(j)))
  }
  save()
}
