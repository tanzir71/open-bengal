// From reference/journey/hauls.js. Types only, same offers and settlement.
// Work that needs the road. Three offers at every stop, for ever: calm, fair, bold.
import { makeRng } from './rng.js'
import { GOODS, ERRANDS } from './goods.js'
import { LIMITS, PAY, RIDES } from './tuning.js'
import type { Net } from './net'
import type { Good } from './goods'
type Slot = 'calm' | 'fair' | 'bold'
type Context = { seed: string; at: string; done: number; season: string; keys?: string[]; recent?: string[] }
type Rng = ReturnType<typeof makeRng>
const need: Record<Good['size'], keyof typeof RIDES> = { hand: 'coach', roof: 'coach', load: 'truck' }
function finish(
  net: Net,
  _rng: Rng,
  ctx: Context,
  slot: Slot,
  good: string,
  g: Pick<Good, 'size' | 'kg' | 'en' | 'freshH'>,
  to: string,
  range = LIMITS[`${slot}Km` as const],
) {
  const way = net.way(ctx.at, to)
  if (!way || to === ctx.at) return null
  const km = way.reduce((a, w) => a + w.km, 0),
    [lo, hi] = range
  if (km < lo || km > hi) return null
  if (net.crosses(ctx.at, to) && (!ctx.keys?.includes('passport') || g.size === 'load')) return null
  if (ctx.recent?.includes(good + to) || ctx.recent?.includes('to:' + to)) return null
  // time allowed: the ride at its usual speed, a wait for one, ferry or border, then slack
  const extra = way.reduce((a, w) => a + (w.kind === 'ferry' ? 60 : 0), 0) + (net.crosses(ctx.at, to) ? 14 * 60 : 0),
    usual = (km / RIDES[need[g.size]].kmh) * 60 + 150 + extra + (g.size === 'load' ? 16 * 60 : 0)
  if (g.freshH && usual > g.freshH * 60) return null
  const within = Math.round(Math.max(usual * LIMITS.slackMin, 240) / 15) * 15,
    heat = PAY.heat[0] + (PAY.heat[1] - PAY.heat[0]) * Math.min(1, Math.log1p(ctx.done || 0) / 4),
    tk = Math.round(((PAY.base[g.size] + km * PAY.tkPerKm[g.size] * heat) * (g.freshH ? PAY.fresh : 1)) / 10) * 10
  return {
    id: `${ctx.seed}:${ctx.done}:${ctx.at}:${slot}`,
    slot,
    good,
    en: g.en,
    size: g.size,
    kg: g.kg,
    from: ctx.at,
    to,
    km: Math.round(km),
    within: g.freshH ? Math.min(within, g.freshH * 60) : within,
    fresh: !!g.freshH,
    tk,
    by: g.size === 'load' ? ['truck'] : ['local', 'coach', 'truck'],
  }
}
const errand = (rng: Rng) => ({ en: rng.pick(ERRANDS), size: 'hand' as const, kg: rng.int(1, 6) })
/** ctx: { seed, at, done, season, keys, recent } -> three jobs, or two where no truck load fits */
export type Job = NonNullable<ReturnType<typeof finish>> & { far?: boolean }
export function offers(net: Net, ctx: Context) {
  const out: Job[] = []
  for (const slot of ['calm', 'fair', 'bold'] as const) {
    let job = null
    for (let i = 0; i < 40 && !job; i++) {
      const rng = makeRng(`${ctx.seed}:${ctx.done}:${ctx.at}:${slot}:${i}`),
        c = i > 24 ? { ...ctx, recent: [] } : ctx
      if (slot === 'calm') {
        job = finish(net, rng, c, slot, 'errand', errand(rng), rng.pick(net.stops).id)
        continue
      }
      // goods made here first. Anywhere else, a trader has some to send on
      const here = Object.entries(GOODS).filter(
          ([, g]) =>
            (slot === 'bold' ? g.size !== 'hand' || i > 12 : g.size !== 'load') &&
            (!g.season || g.season.includes(ctx.season)),
        ),
        made = here.filter(([, g]) => g.from.includes(ctx.at)),
        [k, g] = rng.pick(made.length && i < 16 ? made : here)
      job = finish(net, rng, c, slot, k, g, i < 30 ? rng.pick(g.to) : rng.pick(net.stops).id)
    }
    if (job && !out.some((o) => o.to === job!.to && o.good === job!.good)) out.push(job)
  }
  // no stop is ever without work: an errand a little further off fills a gap
  for (let i = 0; out.length < 2 && i < 60; i++) {
    const rng = makeRng(`${ctx.seed}:${ctx.done}:${ctx.at}:more:${i}`),
      job = finish(
        net,
        rng,
        { ...ctx, recent: [] },
        out.some((o) => o.slot === 'calm') ? 'fair' : 'calm',
        'errand',
        errand(rng),
        rng.pick(net.stops).id,
        LIMITS.anyKm,
      )
    if (job && !out.some((o) => o.to === job.to)) out.push({ ...job, far: true })
  }
  return out
}
/** Late pays half. Spoiled pays a quarter. Nothing pays nothing, so a bad trip is never a wasted one. */
export const settle = (job: Job, tookMin: number, whole = 1) =>
  Math.round((job.tk * whole * (tookMin <= job.within ? 1 : job.fresh ? 0.25 : PAY.late)) / 5) * 5
