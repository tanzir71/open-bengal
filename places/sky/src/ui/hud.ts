import { GUN } from '../tuning'
import { conditions } from '../sim/weather'
import { loadPanel } from './planning'
import { html, instruments, btn, panel } from './parts'
import { calls, liftFree, leg, clock, spec, seatsUsed, siteOf } from '../dispatch/front'
import { type Call } from '../dispatch/types'
import { distance, type World } from '../world/world'
import { T } from './text.en'
import { type Run, pumps } from '../sim/run'
import { C, icon } from './pixel'
export const tone = (c: Call) => (c.late ? C.red : c.leftS - c.flyS < 35 ? C.mustard : C.mint)
export function row(c: Call, i: number, r: Run, w: World) {
  const time = (s: number) =>
    r.D.plan.twists.includes('quiet_radio') ? '~' + T.time(Math.round(s / 10) * 10) : T.time(s)
  const task = r.D.tasks.find((t) => t.id === c.site)
  const home = task?.aboard
    ? siteOf(w.front, r.D, task.stages[task.stage].to === 'base' ? 'base' : r.D.plan.hub)
    : undefined
  if (home) {
    const flyS = leg(w.front, r.T, r.D, r.D.heli, home).s
    c = { ...c, flyS, late: flyS > c.leftS }
  }
  const label = home?.en ?? (task && !task.at ? siteOf(w.front, r.D, task.post).en : c.en),
    k = tone(c),
    flag = r.D.promises.some((q) => q.post === c.site),
    need =
      c.kind === 'reinforce'
        ? c.teams + ' team' + (c.teams === 1 ? '' : 's')
        : c.kind === 'wounded'
          ? c.people + ' hurt'
          : c.kind === 'pull_out'
            ? 'Evacuate'
            : task?.aboard
              ? task.aboard + ' aboard'
              : c.people
                ? c.people + ' people'
                : c.kind === 'ammo'
                  ? '1 crate'
                  : c.kind.replaceAll('_', ' ')
  return `<div class="row g4"><button class="row g8 call ${c.late ? 'late' : k === C.mustard ? 'soon' : 'ok'}" data-do="to:${home?.id ?? c.site}" style="--tone:${k}"><i></i>${icon(flag ? 'flag' : c.kind === 'reinforce' ? 'post' : 'human', 24, k)}<span class="t-title">${label}</span><span class="mut">${need}</span>${c.hold !== undefined ? `<span style="width:22px;background:var(--raise)"><i style="display:block;height:6px;background:var(--tone);width:${c.hold}%"></i></span>` : ''}<span class="spacer"></span><span>${time(c.flyS)}</span><span class="t-title time">${time(c.leftS)}</span></button>${c.kind === 'reinforce' ? btn(flag ? '✓' : String(i + 1), 'Digit' + (i + 1), 'slot') : ''}</div>`
}
export function updateHud(w: World, r: Run) {
  const { T: t, D: d, f } = r,
    h = d.heli,
    H = spec(t),
    list = calls(w.front, t, d),
    target = siteOf(w.front, d, r.target) || w.front.sites[0]
  const c = list.find((p) => p.site === target.id)
  instruments(
    w,
    f,
    target,
    r.guide,
    seatsUsed(h),
    `${t.score.toLocaleString()} <span class="t-body must">×${t.streak.toFixed(1)} · ${t.marks}/3</span>`,
    `Day ${t.day} · ${clock(d)} · ${Math.ceil(h.fuelL)} L ${conditions(r).warn}`,
    h.fuelL / H.tankL,
    h.hull,
    h.wounded || h.tired ? `${h.wounded} hurt · ${h.tired} tired` : '',
    c ? tone(c) : C.mint,
    h,
  )
  html(
    'calls',
    list.length
      ? `<div class="p-ink board"><div class="row sp mut"><span>${icon('radio')} ${list.filter((q) => q.kind === 'reinforce').length > 1 ? 'Who do you promise?' : 'Calls · # promise'}</span><span>Flight　 Left</span></div>${list.map((q, i) => row(q, i, r, w)).join('')}</div>`
      : '',
  )
  html('radio', r.until > d.t ? panel(r.notice) : '')
  const hzd = r.haz
  html(
    'hazard',
    hzd.warning && !f.landed
      ? panel(icon('warn', 24, C.red) + hzd.warning + ' · ' + (f.low ? 'Low' : 'Clear above'))
      : '',
  )
  html(
    'gun',
    hzd.lock
      ? btn(hzd.door ? 'Pin ' + Math.floor((hzd.aim / GUN.aimS) * 100) + '%' : 'Hold F · Pin', 'fire', 'red')
      : '',
  )
  const camp = d.camps[h.at],
    post = d.posts.find((p) => p.id === h.at)
  let action = ''
  if (r.wait) action = panel((r.transfer || 'Fuel van') + ' · ' + Math.ceil(r.busy || r.wait) + ' s')
  else if (f.landed) {
    if (r.expanded && camp) action = loadPanel(w, r)
    else if (camp)
      action += btn('Load up', 'load') + btn('Board · ' + camp.ready + ' ready', 'board', 'mustard')
    if (!r.expanded && d.fuel[h.at] !== undefined)
      action += btn('Refuel · ' + Math.floor(d.fuel[h.at]) + ' L', 'fuel')
    if (!camp && liftFree(w.front, t, d) < 0) action += btn('Pump out 100 L', 'dump')
    if (post)
      action +=
        btn('Collect', 'pickup') +
        panel(post.lost ? 'Post left' : `${post.teams.length} teams · ${Math.ceil(post.hold)}% held`)
  }
  const task = d.tasks.find(
    (q) => q.kind !== 'cut_off' && !q.aboard && distance(f, siteOf(w.front, d, q.id)) < 18,
  )
  if (task && !r.wait) {
    const stage = task.stages[task.stage]
    if (stage)
      action +=
        stage.verb === 'hold'
          ? panel('Stay nearby · ' + Math.ceil(30 - task.holdS) + ' s')
          : r.gear.lifting
            ? panel('Lifting · ' + Math.floor(r.gear.lift * 100) + '%')
            : btn(T.stage[stage.verb as keyof typeof T.stage] + ' · E', 'act', 'mustard')
  }
  if (!f.landed && (h.drums || h.crates)) action += btn('Release · Q', 'discard')
  if (r.phase === 'transfer') action = btn('Skip flight', 'skip', 'mustard')
  html('action', action)
  html(
    'alerts',
    r.low
      ? panel(
          'Low fuel · ' +
            (pumps(w, t, d)
              .map((s) => btn(s.en + ' ' + Math.floor(d.fuel[s.id]) + ' L', 'to:' + s.id))
              .join('') ||
              (d.queue.trucks.length
                ? 'Truck to base · ' + clock({ ...d, t: d.queue.trucks[0].t })
                : 'Land for assistance')),
        )
      : '',
  )
}
