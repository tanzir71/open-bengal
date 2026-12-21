// From ../sylhet/src/ui/jobs.ts and reference/ui/screens.js
import { type Run } from '../sim/picking'
import { type MapData, point, dist, type Region } from '../world/map'
import { type Job } from '../jobs/run'
import { stage, amount, target, nearWork, route, type Routes } from '../sim/work'
import { homeName, TITLE, STAGE, SLOT, TWIST, fill } from './text.en'
import { card, big, wrap, tk, clock } from './screens'
import { updateHud, button, way, mini, notice, time } from './hud'
import { pads, commitPads, element } from './input'
import * as P from './parts.js'
import { C } from './pixel.js'
import { lens } from '../jobs/lens'
import { homeMarket } from '../sim/road'
import { DAYS } from '../tuning'
const name = (j: Job) => fill(TITLE[j.type as keyof typeof TITLE], j.p)
export function boardMenu(r: Run, jobs: Job[], place: string) {
  if (r.job) {
    card(
      big(name(r.job)) +
        P.body('Stage ' + (1 + r.stage) + ' of ' + r.job.stages.length + ' · ' + time(r.jobClockS)) +
        P.body(r.job.twists.map((t) => TWIST[t as keyof typeof TWIST]).join(' · ')) +
        button('play', 'Continue', 'mustard') +
        button('abandon', 'Leave job'),
    )
    return
  }
  card(
    big(place + ' · Job board') +
      P.body(DAYS[r.day].date + ' · ' + tk(r.money)) +
      P.panel(
        'pick',
        [2, 6],
        P.spr('v_mango_old', 86, 54) + P.title('Your orchard · ' + homeName(r.home)),
        'row g12',
        '',
        'mine',
      ) +
      jobs
        .map(
          (j, i) =>
            '<button class="offer p-line row g12" data-act="take-' +
            i +
            '">' +
            P.spr('v_' + (pics[j.type] || 'jhuri'), 86, 54) +
            '<span class="col g4">' +
            P.title(name(j)) +
            P.body(
              SLOT[i] +
                ' · ' +
                tk(j.pay) +
                ' · ' +
                (j.timeLimitS ? time(j.timeLimitS) : 'No timer') +
                ' · ' +
                (j.metres / 100).toFixed(1) +
                ' km',
              'teal',
            ) +
            P.body(j.twists.map((t) => TWIST[t as keyof typeof TWIST]).join(' · ')) +
            '</span></button>',
        )
        .join('') +
      wrap(button('play', 'Back', 'mustard') + button('reroll', 'Other offers') + button('chart', 'Chart')),
  )
}
export function chart(r: Run, map: MapData, w: Region, routes: Routes) {
  const dest =
      stage(r)?.site ?? (r.destination >= 0 ? r.destination : r.cargo.length ? homeMarket(r, map).id : -1),
    goal = dest >= 0 && !r.job ? point(map.places[dest].board) : target(r, map)
  const path = route(routes, w.near.id, dest)
  const [lon, lat] = lens.toLonLat(r.pose.x, r.pose.z)
  const [x, z] = [r.pose.x, r.pose.z]
  const dot = (a: number, b: number, c: string) =>
    '<rect x="' +
    (a - 75) +
    '" y="' +
    (b - 75) +
    '" width="150" height="150" stroke="' +
    C.ink +
    '" stroke-width="36" fill="' +
    c +
    '"/>'
  card(
    big('Rajshahi mango belt') +
      '<div class="atlas"><div class="map"><img class="px" src="./img/chart_2x.png" alt="The mango belt"><svg viewBox="0 0 10240 13312">' +
      '<polyline points="' +
      [[x, z], ...path, [goal.x, goal.z]].join(' ') +
      '" fill="none" stroke="' +
      C.mustard +
      '" stroke-width="60"/>' +
      map.places.map((p) => dot(p.x, p.z, C.paper)).join('') +
      dot(goal.x, goal.z, C.mustard) +
      dot(x, z, C.sky) +
      '</svg></div><div class="col places">' +
      map.places.map((p) => button('place-' + p.id, p.en, p.id === dest ? 'mint' : 'ink')).join('') +
      '</div></div>' +
      P.body(
        'Blue · You at ' +
          lat.toFixed(3) +
          '° N, ' +
          lon.toFixed(3) +
          '° E · Gold · ' +
          (map.places[dest]?.en || 'Van'),
      ) +
      wrap(button('play', 'Back', 'mustard') + button('jobs', 'Jobs') + button('calendar', 'Calendar')),
  )
}
export function line(p: { x: number; z: number }, path: number[][]) {
  return (
    '<polyline points="' +
    path
      .map(([x, z]) => [62 + (x - p.x - z + p.z) * 0.177, 62 + (x - p.x + z - p.z) * 0.177].join(','))
      .join(' ') +
    '" fill="none" stroke-width="3" stroke="' +
    C.mustard +
    '"/>'
  )
}
export function workHud(r: Run, map: MapData, w: Region, routes: Routes) {
  const s = stage(r)!,
    j = r.job!,
    p = r.pose,
    q = target(r, map),
    near = nearWork(r, map, s),
    drive = p.on !== 'foot',
    need = amount(s)
  const message =
    s.kind === 'train'
      ? 'Weigh in by ' + clock(s.p.leaveH)
      : s.kind === 'count'
        ? 'Bloom count · ' + r.bloom
        : s.kind === 'load' && s.p.boxes
          ? 'Load ' + s.p.boxes + ' boxes'
          : fill(STAGE[s.kind as keyof typeof STAGE], s.p)
  const use = ['crew', 'deliver', 'guard', 'inspect', 'bid'].includes(s.kind),
    automatic = ['reach', 'transfer'].includes(s.kind)
  const hint =
    !drive && !near && dist(p, q) > 75 && dist(p, r.van) < dist(p, q)
      ? dist(p, r.van) < 5
        ? 'E · Ride the van'
        : 'Van ' + way(p, r.van)
      : near && s.kind === 'train'
        ? 'Hold F · Q porter'
        : near
          ? automatic
            ? 'Stop here'
            : use
              ? 'E · Confirm'
              : 'Hold F · ' + s.kind
          : way(p, q)
  const actions = near && !automatic ? [[use ? 'e' : 'f', use ? 'Confirm' : 'Work']] : []
  pads(
    ['e', near && use ? 'Use' : drive ? 'Off' : 'Ride'],
    ...(drive ? [['w', 'Gas']] : []),
    ...actions.filter((a) => a[0] !== 'e'),
    ...(r.aboard.crew && s.kind === 'pick' ? [[' ', 'Catch']] : []),
  )
  commitPads()
  const html =
    P.place(w.near.en, DAYS[r.day].date + ' · ' + clock(r.hour), w.near.bn) +
    P.score(r.score, r.streak.toFixed(1)) +
    P.task(r.jobIndex + 1, message, hint, [
      Math.floor(r.stageProgress) + ' / ' + need,
      r.stageProgress / need,
    ]) +
    P.state({
      meters: [r.needs.strength, r.needs.wear],
      v: drive ? Math.round(Math.abs(r.speed) * 3.6) : r.contractKg,
      unit: drive ? 'km/h' : 'kg loaded',
      note: j.deadlineH
        ? 'Due ' + clock(j.deadlineH)
        : j.timeLimitS
          ? time(j.timeLimitS - r.jobClockS)
          : tk(j.pay),
      gauge: ['basket', r.stageProgress / need, C.mint],
    }) +
    P.keys([
      ['J', 'Job'],
      ['M', 'Chart'],
      ['E', 'Ride / use'],
      ['F', 'Work'],
    ]) +
    mini(p, w, q, line(p, route(routes, w.near.id, s.site))) +
    notice(r.toastS > 0 ? r.toast : r.repairS > 0 ? 'Tyre · ' + Math.ceil(r.repairS) + ' s' : '') +
    '<div class="pause">' +
    (s.kind === 'train' && !r.porter ? button('porter', 'Porter') : '') +
    button('escape', 'II') +
    '</div>'
  updateHud(
    html
      .replace('data-name="Job strip"', 'data-act="jobs" data-name="Job strip"')
      .replace('data-name="Chart window"', 'data-act="chart" data-name="Chart window"'),
  )
}
const pics: Record<string, string> = {
  pick: 'jhuri',
  haul: 'motor_van',
  spray: 'item_sprayer',
  bag: 'item_bag',
  water: 'pump',
  salvage: 'mango_heap',
  courier: 'box_stack',
  night: 'machan',
  gift: 'temple_puthia',
  supply: 'cycle_van',
  train: 'loco',
  truck: 'truck_mango',
  export: 'crate_stack',
  lease: 'mango_old',
}
