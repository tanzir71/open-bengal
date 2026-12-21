import type { DistrictModule, Host } from '../district'
import type { Screens } from './screens'
import { clockOf, seasonOf } from '../district/jobs/run'
import type { Run } from '../district/jobs/types'
// Four eight-bar phrases are varied across 64 bars, then transposed.
// The quickest arrangement runs over 150 s before the next stanza.
const parts = [
  { bpm: 78, roots: [0, 5, 0, 7, 9, 5, 7, 0], tune: [0, 2, 4, 7, 9, 12, 14, 16], type: 'triangle' },
  { bpm: 62, roots: [0, -2, 3, 5, 0, -5, -2, 0], tune: [0, 3, 5, 7, 10, 12, 15, 17], type: 'sine' },
  { bpm: 98, roots: [0, 0, -2, 0, 5, 3, 1, 0], tune: [0, 1, 3, 5, 7, 8, 10, 12], type: 'triangle' },
  { bpm: 92, roots: [0, 3, 5, 7, 0, 8, 5, 7], tune: [0, 2, 3, 5, 7, 10, 12, 14], type: 'triangle' },
] as const
export class Mixer {
  fx?: typeof import('zzfx').ZZFX
  buses: GainNode[] = []
  step = 0
  at = 0
  track = -1
  last = ''
  engine = 0
  rain = 0
  busy = false
  constructor(
    readonly h: Host,
    readonly port: DistrictModule,
    readonly menus: Screens,
  ) {
    const unlock = () => {
      if (!window.AudioContext || this.busy) return
      if (this.fx) {
        if (this.fx.audioContext.state === 'suspended') void this.fx.audioContext.resume()
        return
      }
      this.busy = true
      void import('zzfx')
        .then(({ ZZFX }) => {
          this.fx = ZZFX
          const ctx = ZZFX.audioContext
          for (const part of parts) {
            const gain = ctx.createGain()
            gain.gain.value = 0
            gain.connect(ctx.destination)
            this.buses.push(gain)
          }
          this.busy = false
          void ctx.resume()
        })
        .catch(() => {
          this.busy = false
        })
    }
    addEventListener('pointerdown', unlock)
    addEventListener('keydown', (e) => {
      unlock()
      if (e.code === 'KeyF') this.horn()
    })
    h.events.on('job:done', () => this.horn())
    h.events.on('pass:punched', () => this.horn())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.fx?.audioContext.suspend()
    })
    setInterval(() => this.tick(), 100)
  }
  horn() {
    if (this.menus.prefs.sound) {
      this.fx?.play(0.28, 0, 136, 0.06, 0.36, 0.32, 1, 1.4)
      this.fx?.play(0.17, 0, 204, 0.06, 0.42, 0.35, 1, 1.4)
    }
  }
  note(time: number, semitone: number, duration: number, volume: number, wave: OscillatorType) {
    const c = this.fx!.audioContext,
      o = c.createOscillator(),
      g = c.createGain()
    o.type = wave
    o.frequency.value = 146.83 * 2 ** (semitone / 12)
    g.gain.setValueAtTime(0, time)
    g.gain.linearRampToValueAtTime(volume, time + 0.024)
    g.gain.exponentialRampToValueAtTime(0.00001, time + duration)
    o.connect(g).connect(this.buses[this.track])
    o.start(time)
    o.stop(time + duration + 0.01)
  }
  tick() {
    if (!this.fx) return
    const { prefs, mode } = this.menus,
      c = this.fx.audioContext,
      t = c.currentTime
    const { run: r, player: p } = this.port.save() as { run: Run; player: any }
    const job = r.job,
      storm = job?.type === 'signal'
    const track: number = !prefs.music || mode ? -1 : storm ? 2 : job?.big ? 3 : clockOf(r).night ? 1 : 0
    if (this.track !== track) {
      this.track = track
      this.step = 0
      this.at = t + 0.02
      this.buses.forEach((g, i) => g.gain.setTargetAtTime(i === track ? 0.55 : 0, t, 0.55))
    }
    if (track >= 0) {
      const a = parts[track],
        beat = 30 / a.bpm
      while (this.at < t + 0.22) {
        const b = this.step++,
          bar = Math.floor(b / 8),
          n = b % 8,
          x = a.roots[bar % 8],
          turn = Math.floor(bar / 8) % 8
        if (!n) {
          this.note(this.at, x - 12, beat * 10, 0.075, 'sine')
          this.note(this.at, x + 7, beat * 8, 0.026, 'sine')
        }
        if (n === 4 || (track === 2 && !(n % 2))) this.note(this.at, x, beat * 3, 0.036, 'triangle')
        if ((n + bar + turn) % 3 !== 0 && n !== 7 && (track !== 1 || n % 2 === 0))
          this.note(this.at, 12 + a.tune[(bar * 5 + n * 3 + turn) % 8], beat * 4, 0.029, a.type)
        this.at += beat
      }
    }
    if (mode || !prefs.sound) return
    const count = r.sim?.stats?.opened ?? r.sim?.stats?.moves ?? r.sim?.grabs ?? 0
    const state = `${p.cargo}.${r.stage}.${count}`
    if (this.last && state !== this.last)
      this.fx.play(0.42, 0.08, 956, 0.001, 0.01, 0.18, 3, 1, -9, 0, 420, 0.04, 0, 0.4)
    this.last = state
    if ((p.mode === 'truck' || (p.mode === 'sampan' && (r.sim?.engine || p.cargo))) && t > this.engine) {
      this.fx.play(0.13, 0.02, 56 + Math.abs(p.speed) * 4, 0.01, 0.055, 0.075, 1, 1.7, -0.3, 0, 0, 0, 0, 0.22)
      this.engine = t + 0.09
    }
    if (
      (storm ||
        job?.twists.includes('rain') ||
        (seasonOf(r) === 'monsoon' && Math.floor(r.min / 73) % 3 !== 2)) &&
      t > this.rain
    ) {
      this.fx.play(0.05, 0.2, 660, 0.16, 0.3, 0.43, 4, 1, 0, 0, 0, 0, 0, 1)
      this.fx.play(0.035, 0.6, 1100, 0, 0.003, 0.1, 2, 1, -30, 0, 0, 0, 0, 0.7)
      this.rain = t + 0.42
    }
  }
}
