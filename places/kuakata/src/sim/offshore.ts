import { LIMITS, SAIL, TRAFFIC as T } from '../rules/tuning'
import { act } from '../rules/run'
import { hash, type World } from '../rules/world'
import type { Sky } from '../rules/sky'
import type { Shoal } from '../rules/fish'
import type { State } from './voyage'
import { angle } from './weather'
import { distance } from './net'
export const rig = () => ({
  lamp: false,
  lit: 0,
  sail: false,
  trim: 0,
  torn: false,
  drying: 0,
  flag: false,
  rescue: 0,
  mesh: false,
  bonus: 0,
  help: false,
  news: 0,
  guide: 0,
  stakes: [] as { x: number; z: number; t: number; s: Shoal }[],
  foul: 0,
  cool: 0,
  horn: false,
  notice: '',
  warned: {} as Record<string, number>,
})
export const dead = (b: { engine: string; diesel: number }) => b.engine !== 'ok' || b.diesel <= 0
export function sailSpeed(wind: { to: number; kmh: number }, ry: number, trim: number) {
  const a = Math.abs(angle(Math.PI / 2 - wind.to - ry)),
    deg = (a * 180) / Math.PI
  if (deg > 180 - SAIL.noGo) return 0
  const error = Math.abs(angle(trim - a / 2))
  return (
    (((SAIL.run + Math.sin(a) * (SAIL.reach - SAIL.run)) * wind.kmh) / 20) *
    Math.max(0.45, 1 - Math.max(0, error - (SAIL.trim * Math.PI) / 180))
  )
}
export function traffic(world: World, sky: Sky, x: number, z: number, t: number, crowd = false) {
  const list: Obstacle[] = [],
    flow = sky.tide(t + 4) > sky.tide(t) || sky.forecast(t) ? -1 : 1
  const busy = crowd || !!sky.forecast(t),
    spacing = busy ? 90 : T.spacing
  for (let i = Math.floor((x - T.radius) / T.lane); i <= Math.ceil((x + T.radius) / T.lane); i++) {
    const X = i * T.lane + hash(i, 1) * 46,
      q = flow * t * T.speed + hash(i, 5) * spacing
    for (
      let j = Math.floor((z - q - T.radius) / spacing);
      j <= Math.ceil((z - q + T.radius) / spacing);
      j++
    ) {
      const Z = j * spacing + q
      if (Math.hypot(X - x, Z - z) > T.radius || world.edge(X, Z) < 16) continue
      list.push({
        id: 'boat' + i + ':' + j + ':' + flow + ':' + spacing,
        x: X,
        z: Z,
        k: 'sea_trawler',
        ry: flow < 0 ? Math.PI : 0,
      })
    }
  }
  const shipX = ((t * 8 + 400) % 600) - 300 + 600 * Math.round((x - ((t * 8 + 400) % 600) + 300) / 600)
  if (Math.abs(z - 2000) < T.radius && world.edge(shipX, 2000) > 30)
    list.push({
      id: 'ship' + Math.floor((shipX - t * 8) / 600),
      x: shipX,
      z: 2000,
      k: 'coastal_ship',
      ry: Math.PI / 2,
    })
  return list
}
export type Obstacle = { x: number; z: number; k: string; ry: number; id: string }
export function cellObject(i: number, j: number) {
  const c = hash(i, j, 30),
    x = i * 16 + 3 + hash(i, j, 31) * 10,
    z = j * 16 + 3 + hash(i, j, 32) * 10
  const k =
    c < 0.42
      ? 'gull'
      : c < 0.91
        ? 'foam'
        : c < 0.935
          ? 'drift_log'
          : c < 0.97
            ? 'buoy_green'
            : c < 0.98
              ? 'stake_net'
              : c < 0.99
                ? 'net_floats'
                : 'dingi'
  return { x, z, k, ry: hash(i, j, 33) * 6.28, id: i + '_' + j }
}
export function obstacles(w: World, r: State) {
  const b = r.boat,
    out: Obstacle[] = [],
    x = Math.floor(b.x / 16),
    z = Math.floor(b.z / 16)
  for (let i = x - 6; i <= x + 6; i++)
    for (let j = z - 6; j <= z + 6; j++) {
      if (hash(i, j, 30) < 0.91) continue
      const p = cellObject(i, j)
      if (p.k === 'buoy_green' || distance(p, b) > T.clearance + 24 || w.edge(p.x, p.z) < 5) continue
      out.push(p)
    }
  return out
}
export function encounters(r: State, boats: ReturnType<typeof traffic>, dt: number, action: boolean) {
  const a = r.rig,
    b = r.boat
  a.cool -= dt
  a.horn = false
  a.notice = ''
  a.warned ??= {}
  const fx = Math.sin(b.ry),
    fz = Math.cos(b.ry)
  for (const p of boats) {
    const d = distance(p, b),
      moving = p.k === 'sea_trawler' || p.k === 'coastal_ship'
    if (d > T.clearance + 24) {
      delete a.warned[p.id]
      continue
    }
    const x = p.x - b.x,
      z = p.z - b.z,
      forward = x * fx + z * fz,
      side = Math.abs(x * fz - z * fx)
    const hazard = moving || (forward > 0 && side < 7 && r.move.v > 1)
    if (!hazard) {
      delete a.warned[p.id]
      continue
    }
    a.warned[p.id] = (a.warned[p.id] || 0) + dt
    if (moving) {
      a.horn = true
      r.move.cruise = false
    } else
      a.notice =
        p.k === 'net_floats'
          ? 'Drift net ahead'
          : p.k === 'stake_net'
            ? 'Stakes ahead'
            : p.k === 'drift_log'
              ? 'Driftwood ahead'
              : 'Dingi ahead'
    if (
      a.cool > 0 ||
      d > (moving ? 10 : p.k === 'dingi' ? 7 : 4) ||
      a.warned[p.id] < LIMITS.warnS ||
      r.move.fast
    )
      continue
    if (p.k === 'net_floats') {
      a.foul = 4
      a.cool = 6
      continue
    }
    const hard = moving && Math.abs(angle(p.ry - b.ry)) > Math.PI / 6 && r.move.v > 9
    act.hurt(r, hard ? T.crash : T.scrape)
    r.move.v *= hard ? 0.15 : 0.75
    a.cool = 2
  }
  if (a.foul && action) {
    a.foul = Math.max(0, a.foul - dt)
    if (!a.foul) {
      r.dadon += 300
      a.cool = 6
    }
  }
}
