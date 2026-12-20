import { BOATS, SEA, SEASONS, STEP_S as dt } from '../tuning'
import { World, sm, clamp, distance } from '../world/world'
import { Boat, Input } from './boat'
import { heightAt } from './waves'
import { Run, Job } from '../jobs/run'
import { stage } from '../jobs/stages'

export function secondRaft(j: Job) {
  if (!j.mods.includes('second_raft')) return
  const i = j.stages.findIndex((s) => s.kind === 'alongside')
  if (i === -1) return
  const first = j.stages[i],
    n = Math.floor((first.p.n || 0) / 2)
  first.p.n = (first.p.n || 0) - n
  j.stages.splice(
    i + 1,
    0,
    { ...j.stages[i - 1] },
    { ...first, x: first.x + SEA.raftGapM, p: { ...first.p, n } },
  )
}
export function raft(r: Run) {
  const s = stage(r)
  return s?.kind === 'search' ? r.job?.stages[r.stage + 1] : s?.kind === 'alongside' ? s : undefined
}
export class Sea {
  amp = 0.06
  signal = 0
  rain = false
  wind = 0
  heel = 0
  heelS = 0
  big = false
  warning = 0
  notice = ''
  last = -1
  pitch = 0
  tick(w: World, r: Run, b: Boat, input: Input) {
    const { x, z, yaw } = b,
      t = r.clockS,
      j = r.job
    const exposure = (w.reg('exposure', x, z) / 255) * sm(40, 95, w.shore(x, z))
    const expected = j?.type === 'sea_rescue' ? j.need.waveM : SEASONS[r.season].wave * SEA.heightM
    const waveM =
      expected *
      exposure *
      (j?.mods.includes('storm_rising') ? 0.6 + 0.4 * clamp(r.jobClockS / j.expectedS) : 1)
    const cycle = Math.floor(t / SEA.intervalS)
    this.big = cycle % 3 === 2
    this.warning = this.big && waveM >= 0.3 ? SEA.intervalS - (t % SEA.intervalS) : 0
    this.signal = waveM < 0.3 ? 0 : Math.min(10, Math.ceil(waveM * 2.4))
    this.rain = this.signal >= 4 || (this.signal > 0 && r.season === 'cyclone')
    this.wind = this.rain && !input.brake ? Math.sin(t * 0.24) * SEA.windMps : 0
    this.amp = 0.06 + waveM * (this.big ? 0.78 : 0.46)
    this.notice = ''
    if (this.signal) {
      this.notice = 'Signal ' + this.signal + ' · ' + waveM.toFixed(1) + ' m'
      if (this.warning > 0 && this.warning <= SEA.foamS)
        this.notice = 'Wave · Bow into it · ' + Math.ceil(this.warning) + ' s'
      const forwardX = Math.sin(yaw),
        forwardZ = Math.cos(yaw)
      const fore = heightAt(x + forwardX * 5, z + forwardZ * 5, t, this.amp)
      const aft = heightAt(x - forwardX * 5, z - forwardZ * 5, t, this.amp)
      const right = heightAt(x - forwardZ * 2, z + forwardX * 2, t, this.amp)
      const left = heightAt(x + forwardZ * 2, z - forwardX * 2, t, this.amp)
      this.pitch = Math.atan2(aft - fore, 10) * 0.9
      const side = Math.abs(0.86 * forwardZ - 0.51 * forwardX),
        severity = waveM / BOATS[b.key].waveM
      this.heel =
        Math.atan2(left - right, 4) * 0.7 + Math.sin(t * 0.87) * side * clamp(severity * 0.5, 0, 1.3)
      if (this.last !== -1 && cycle !== this.last) {
        const safe = side < Math.SQRT1_2 && Math.abs(b.speed) < SEA.safeMps
        if (!safe)
          r.waterAboard += (cycle % 3 === 0 ? SEA.bigLoss : SEA.mediumLoss) * clamp(severity, 0.4, 1.8)
      }
      this.heelS = Math.abs(this.heel) > (SEA.heelDeg * Math.PI) / 180 ? this.heelS + dt : 0
      this.last = cycle
    } else {
      this.heel = this.pitch = this.heelS = 0
      this.last = -1
    }
    if (input.bail && Math.abs(b.speed) < SEA.safeMps)
      r.waterAboard = Math.max(0, r.waterAboard - dt * SEA.bailPerS)
    if (r.waterAboard >= 1 || this.heelS >= SEA.capsizeS) r.needs.hull = 0
    const a = raft(r)
    if (a && distance(b, a) < SEA.searchM && !a.p.fixed) {
      const p = w.afloat(a.x, a.z, BOATS[b.key].draughtM)
      a.x = p.x
      a.z = p.z
      a.p.fixed = true
    }
  }
}
