import { World, Point, distance, clamp } from '../world/world'
import { Run, act, Stage } from '../jobs/run'
import { stage, duration } from '../jobs/stages'
import { FIRE, LIMITS, COMBAT as D, STEP_S as dt } from '../tuning'
import { Boat, Input, sizes } from './boat'
import { Traffic } from './traffic'

type Kind = 'lookout' | 'gang' | 'patrol'
function enemy(kind: Kind, x: number, z: number, delay: number) {
  return {
    kind,
    x,
    z,
    yaw: 0,
    pins: 0,
    hull: FIRE.gangBoatHull,
    pin: 0,
    suppression: 0,
    cool: delay,
    aim: 0,
    dir: 0,
    burst: 0,
    gone: false,
  }
}
type Enemy = ReturnType<typeof enemy>
const shot = () => ({
  x: 0,
  z: 0,
  dx: 0,
  dz: 0,
  left: 0,
  friendly: false,
  splash: 0,
  near: Infinity,
  source: null as Enemy | null,
})
function segment(p: Point, x: number, z: number, dx: number, dz: number, length: number) {
  const a = p.x - x,
    b = p.z - z,
    t = clamp(a * dx + b * dz, 0, length)
  return Math.hypot(a - dx * t, b - dz * t)
}
export const aim = { manual: false, yaw: 0, mouse: false, touch: false }
export function seats(n: number) {
  return n % 2 === 0 ? -0.68 : 0.68
}
export function rowZ(n: number) {
  return 2.6 - Math.floor(n / 2) * 1.1
}
export class Combat {
  bullets = Array.from({ length: D.poolSize }, shot)
  enemies: Enemy[] = []
  border = ''
  home = 0
  seen = 0
  cross = 0
  beam = 0
  back = 0
  prevDistance = Infinity
  retreat = 0
  extra = false
  returning = false
  notice = ''
  quiet = 10
  cool = 0
  burst = 0
  ducks = 0
  gun = 0
  camp?: Stage
  get unsafe() {
    return !!this.border || this.quiet < D.quietS
  }
  reset() {
    this.enemies.length = 0
    this.camp = undefined
    this.border = ''
    this.seen = this.cross = this.beam = this.home = this.back = 0
    this.quiet = 10
    this.notice = ''
    this.extra = false
    this.prevDistance = Infinity
    this.retreat = 0
    this.burst = 0
    this.returning = false
    for (const p of this.bullets) p.left = p.splash = 0
  }
  stopPatrol() {
    this.border = ''
    this.seen = this.cross = this.beam = this.retreat = 0
    this.extra = false
    this.enemies = this.enemies.filter((e) => e.kind !== 'patrol')
    for (const p of this.bullets) if (p.source?.kind === 'patrol') p.left = 0
    this.back = D.graceS
  }
  patrol(b: Boat, w: World, r: Run, atPort: boolean) {
    const country = w.reg('country', b.x, b.z),
      d = w.reg('borderDist', b.x, b.z) * 8
    if (!country || atPort || d >= D.freeM) {
      if (this.border) this.stopPatrol()
      this.home = country
      this.prevDistance = d
      this.returning = false
      return
    }
    if (!this.home) this.home = country
    const crossed = this.home !== country
    const signed = crossed ? -d : d
    // Continue to give way as the boat retreats, including across flat samples.
    if (this.returning) {
      if (signed >= this.prevDistance) {
        this.prevDistance = signed
        return
      }
      this.returning = false
    }
    this.back -= dt
    if (this.border) {
      if (signed > this.prevDistance) this.retreat += signed - this.prevDistance
      if (signed < this.prevDistance) this.retreat = 0
      // Compare heading to the local gradient even between 32 m country samples.
      const aheadX = b.x + Math.sin(b.yaw) * 48,
        aheadZ = b.z + Math.cos(b.yaw) * 48
      const ahead =
        w.reg('borderDist', aheadX, aheadZ) * 8 * (w.reg('country', aheadX, aheadZ) === this.home ? 1 : -1)
      if (
        (!crossed && this.cross > 0) ||
        this.retreat >= 8 ||
        ahead > signed + 8 ||
        (!crossed && d > D.seenM)
      ) {
        this.stopPatrol()
        this.prevDistance = signed
        this.returning = true
        return
      }
    }
    this.prevDistance = signed
    if (
      !this.border &&
      (this.back > 0 ||
        (!crossed &&
          (d > D.seenM ||
            (!r.lamp && Math.abs(b.speed) < D.fastMps && !r.job?.mods.includes('patrol_alert')))))
    )
      return
    this.seen += dt
    if (crossed) this.cross += dt
    this.border =
      this.cross >= D.aimAfterS
        ? 'Aimed fire'
        : crossed || this.seen >= D.warningS
          ? 'Warning shots'
          : this.seen >= D.hailS
            ? 'Hailed'
            : 'Seen'
    if (!this.enemies.some((e) => e.kind === 'patrol')) {
      const a = b.yaw + 0.68
      this.enemies.push(enemy('patrol', b.x + Math.sin(a) * 46, b.z + Math.cos(a) * 46, 1))
    }
    const patrol = this.enemies.find((e) => e.kind === 'patrol')!
    if (this.extra && patrol.pin <= 0 && this.enemies.filter((e) => e.kind === 'patrol').length < 2)
      this.enemies.push(enemy('patrol', b.x - 25, b.z - 25, 2))
    if (patrol.pin > 0) return
    if (r.gunfire === 'searchlight') {
      this.border = this.seen >= D.hailS ? 'Searchlight' : 'Seen'
      if (this.seen >= D.hailS && distance(patrol, b) < 50) {
        this.beam += dt
        if (this.beam >= D.beamS) {
          r.streak = 1
          this.beam = 0
        }
      } else this.beam = 0
    }
    this.notice = 'Border patrol · ' + this.border + ' · Turn back'
  }
  camps(r: Run, b: Boat) {
    const s = stage(r)
    if (!s || r.job?.type !== 'hostage_rescue') {
      if (this.camp) {
        this.camp = undefined
        this.enemies = this.enemies.filter((e) => e.kind === 'patrol')
      }
      return
    }
    const hold = s.kind === 'reach' ? r.job.stages[r.stage + 1] : s.kind === 'hold' ? s : undefined
    if (hold && distance(b, hold) < D.campM && hold !== this.camp) {
      this.enemies = this.enemies.filter((e) => e.kind === 'patrol')
      this.camp = hold
      for (let i = 0; i < (hold.p.shooters || 1); i++)
        this.enemies.push(enemy('lookout', hold.x - 7 + i * 4.7, hold.z - 9, 1 + i * 0.6))
      if (r.job.mods.includes('gang_boats')) this.enemies.push(enemy('gang', hold.x + 34, hold.z + 22, 2))
    }
    if (s.kind === 'escape') {
      if (!this.camp) this.camp = s
      if (!this.enemies.some((e) => e.kind === 'gang'))
        for (let i = 0; i < Number(s.p.chase || 0); i++)
          this.enemies.push(enemy('gang', s.x + 35 - i * 15, s.z + 25, 1 + i))
    }
    if (s.kind === 'hold' && !s.p.n) this.notice = 'Empty camp · Hold to search'
  }
  launch(x: number, z: number, a: number, source: Enemy | null) {
    const p = this.bullets.find((p) => p.left <= 0 && p.splash <= 0)
    if (!p) return
    p.friendly = !source
    p.source = source
    p.x = x
    p.z = z
    p.dx = Math.sin(a)
    p.dz = Math.cos(a)
    p.near = Infinity
    p.left = source ? D.enemyRangeM : FIRE.rangeM
  }
  player(b: Boat, r: Run, t: Traffic, input: Input, w: World) {
    this.cool -= dt
    this.ducks -= dt
    const n = r.aboard.soldiers
    if (!n || !r.aboard.rounds || (this.ducks > 0 && n === 1)) {
      this.burst = 0
      return
    }
    if (this.cool > 0 || (!input.fire && !this.burst)) return
    const i = this.gun % n,
      dx = seats(i),
      dz = rowZ(i)
    const x = b.x + dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw),
      z = b.z + dz * Math.cos(b.yaw) - dx * Math.sin(b.yaw)
    let a = b.yaw,
      min = FIRE.rangeM
    if (aim.manual) a = aim.yaw
    else
      for (const e of this.enemies) {
        const d = distance(e, b),
          angle = Math.atan2(e.x - x, e.z - z)
        if (!e.gone && d < min && Math.cos(angle - b.yaw) > Math.cos((FIRE.assistDeg * Math.PI) / 180)) {
          min = d
          a = angle
        }
      }
    const spread =
      Math.abs(input.turn) > 0.6
        ? FIRE.spreadDeg.hardTurn
        : Math.abs(b.speed) > 4
          ? FIRE.spreadDeg.fast
          : FIRE.spreadDeg.steady
    a += (Math.sin(this.gun * 53 + 13) * spread * Math.PI) / 180
    const u = Math.sin(a),
      v = Math.cos(a)
    let blocked =
      !!this.camp &&
      stage(r)?.kind !== 'escape' &&
      segment(this.camp, x, z, u, v, FIRE.rangeM) < FIRE.holdFireM
    for (const h of t.items.values())
      if ((h.route >= 0 || h.berth) && segment(h, x, z, u, v, FIRE.rangeM) < FIRE.holdFireM + sizes[h.key].w)
        blocked = true
    for (let d = 3; d <= FIRE.rangeM; d += 3)
      if (w.cell(x + u * d, z + v * d, 2) === 8 && w.shore(x + u * d, z + v * d) < 0) blocked = true
    if (blocked) {
      this.notice = '× Hold fire · People nearby'
      return
    }
    if (!act.shoot(r)) return
    this.quiet = 0
    if (!this.burst) this.burst = FIRE.burst
    this.launch(x, z, a, null)
    this.gun++
    this.burst--
    this.cool = this.burst ? FIRE.shotGapS : FIRE.reloadS / Math.max(1, n)
  }
  tick(b: Boat, r: Run, w: World, t: Traffic, input: Input, port: boolean) {
    this.notice = ''
    this.quiet += dt
    if (r.job?.type === 'sea_rescue' || w.reg('exposure', b.x, b.z) > 100) {
      if (this.enemies.length) this.reset()
      return
    }
    this.patrol(b, w, r, port)
    this.camps(r, b)
    this.player(b, r, t, input, w)
    let guns = 0
    for (const e of this.enemies) {
      if (e.gone) continue
      e.pin -= dt
      const d = distance(e, b)
      e.yaw = Math.atan2(b.x - e.x, b.z - e.z)
      if (e.kind !== 'lookout') {
        const v = (e.pin > 0 && e.kind === 'patrol' ? -1 : d > D.standoffM ? 1 : 0) * dt * D.enemySpeedMps
        e.x += Math.sin(e.yaw) * v
        e.z += Math.cos(e.yaw) * v
      }
      if (
        e.pin > 0 ||
        d > D.enemyRangeM - 6 ||
        (e.kind === 'patrol' &&
          (r.gunfire === 'searchlight' || !['Aimed fire', 'Warning shots'].includes(this.border))) ||
        ++guns > LIMITS.shooters
      ) {
        e.aim = e.burst = 0
        continue
      }
      if (e.aim > 0) {
        e.aim -= dt
        if (e.aim <= 0) e.burst = FIRE.burst
        else continue
      }
      e.cool -= dt
      if (e.cool > 0) continue
      if (e.burst) {
        this.launch(e.x, e.z, e.dir, e)
        this.quiet = 0
        e.cool = --e.burst ? FIRE.shotGapS : D.burstDelayS
      } else {
        const warning = e.kind === 'patrol' && this.border === 'Warning shots'
        e.dir = warning
          ? Math.atan2(b.x + Math.sin(b.yaw) * 14 - e.x, b.z + Math.cos(b.yaw) * 14 - e.z)
          : e.yaw
        e.aim = Math.max(LIMITS.aimWarnS, r.job?.danger.aimWarnS ?? 0.9)
      }
    }
    for (const p of this.bullets) {
      if (p.left <= 0) {
        p.splash -= dt
        continue
      }
      const step = (p.friendly ? FIRE.bulletMps : LIMITS.bulletMps) * dt
      p.x += p.dx * step
      p.z += p.dz * step
      p.left -= step
      if (p.friendly) {
        for (const e of this.enemies) {
          if (e.gone || e.pin > 0 || distance(e, p) > FIRE.suppress.nearM) continue
          if (e.kind === 'gang') {
            e.hull -= FIRE.gangBoatHit
            if (e.hull <= 0) {
              e.gone = true
              t.notify('+' + act.stalledGangBoat(r) + ' Engine stalled', r.clockS)
            }
          } else {
            e.suppression += FIRE.suppress.perRound
            if (e.suppression >= 1) {
              e.suppression = 0
              e.pin = FIRE.suppress.holdS
              e.pins++
              e.burst = e.aim = 0
              if (e.kind === 'patrol') {
                e.pin = FIRE.patrolBacksOffS
                this.extra = true
                if (r.job && !r.patrolPenalty) {
                  r.job.pay = Math.round(r.job.pay * (1 - FIRE.patrolPenalty))
                  r.patrolPenalty = true
                }
              } else if (e.pins >= FIRE.lookoutGivesUpAfter) e.gone = true
            }
          }
          p.left = 0
          break
        }
      } else if (!(p.source?.kind === 'patrol' && this.border !== 'Aimed fire')) {
        const d = distance(p, b) - sizes[b.key].w
        if (d <= 0) {
          p.left = 0
          if (t.immune <= 0) {
            r.needs.hull -= D.hitLoss
            t.immune = 1
            this.ducks = D.duckS
          }
        } else if (p.near > 0 && d > p.near + 0.3 && p.near < 3) {
          t.notify('+' + act.nearMiss(r, 1 - p.near / 3) + ' Close pass', r.clockS)
          p.near = -Infinity
        } else if (p.near !== -Infinity) p.near = Math.min(p.near, d)
      }
      if (p.left <= 0) p.splash = 0.3
    }
  }
}
export function boarding(r: Run) {
  const s = stage(r)
  return s && ['hold', 'board', 'alongside'].includes(s.kind)
    ? Math.floor(((s.p.n || 0) * r.stageProgress) / duration(s))
    : 0
}
