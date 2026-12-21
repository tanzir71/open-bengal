import type { Host } from '../district'
const cues: Record<string, number[]> = {
  duck: [0.35, 0.08, 295, 0.02, 0.05, 0.14, 1, 1.6, -0.45, 0, 0, 0, 0, 0.18],
  hen: [0.22, 0.12, 510, 0.01, 0.04, 0.07, 1, 1.4, -1.5, 0, 0, 0, 0, 0.06],
  bell: [0.28, 0.01, 1180, 0.004, 0.012, 0.65, 0, 1, 0, 0, 600, 0.025, 0, 0, 0, 0, 0.14],
  chain: [0.075, 0.14, 1400, 0, 0.01, 0.05, 3, 2, 0, 0, 0, 0, 0, 0.8],
  cricket: [0.048, 0.09, 3900, 0.01, 0.04, 0.04, 0, 1, 0, 0, 0, 0, 0.06, 0, 6],
  frog: [0.16, 0.03, 130, 0.04, 0.09, 0.13, 1, 1.1, -0.2, 0, 0, 0, 0, 0.04, 10],
  splash: [0.32, 0.09, 260, 0.04, 0.06, 0.5, 4, 1, -0.25, 0, 0, 0, 0, 0.85],
  sack: [0.29, 0.06, 89, 0.01, 0.04, 0.22, 4, 1, -0.15, 0, 0, 0, 0, 0.6],
  rain: [0.106, 0.01, 520, 0.55, 0.75, 0.75, 4, 1, 0, 0, 0, 0, 0, 0.97],
  horn: [0.12, 0.01, 126, 0.23, 0.45, 0.36, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0.15],
  market: [0.07, 0.23, 270, 0.1, 0.05, 0.3, 1, 1, 0.28, 0, -78, 0.2, 0, 0.12],
  catch: [0.14, 0, 880, 0.015, 0.05, 0.2, 0, 1, 0.27],
  pick: [0.16, 0.02, 484, 0.01, 0.02, 0.16, 0, 1, -0.17],
}
const phrases = [
  [0, 4, 7, 9, 7, 4, 2, 0, -3, 2, 4, 7, 12, 9, 7, 4],
  [0, 3, 5, 7, 10, 7, 5, 3, -2, 0, 5, 3, 7, 5, 0, -5],
  [0, 0, 3, 5, 7, 8, 7, 5, 0, 3, 2, 0, -5, -2, 0, 2],
]
// A six-beat plucked figure under a slower flute line. 36 bars per variation.
export class Mixer {
  context?: AudioContext
  fx?: typeof import('zzfx').ZZFX
  buses: GainNode[] = []
  step = 0
  mode = 0
  music = true
  sound = true
  paused = true
  constructor(host: Host) {
    host.events.on('audio:cue', (k) => this.play(String(k)))
    host.events.on('audio:mood', (n) => (this.mode = Number(n)))
  }
  async unlock() {
    if (this.context) {
      void this.context.resume()
      return
    }
    if (!window.AudioContext) return
    const { ZZFX } = await import('zzfx')
    this.fx = ZZFX
    const c = (this.context = ZZFX.audioContext)
    void c.resume()
    for (let i = 0; i < 3; i++) {
      const v = c.createGain()
      v.gain.value = 0
      v.connect(c.destination)
      this.buses.push(v)
    }
    setInterval(() => this.beat(), 680)
  }
  play(k: string) {
    if (!this.fx || !this.sound || this.paused || !cues[k]) return
    this.fx.play(...cues[k])
  }
  note(hz: number, v: number, duration: number, flute: boolean, bus: GainNode, delay = 0) {
    const c = this.context!,
      t = c.currentTime + delay,
      osc = c.createOscillator(),
      amp = c.createGain()
    osc.type = flute ? 'sine' : 'triangle'
    osc.frequency.setValueAtTime(hz * (flute ? 0.966 : 1.01), t)
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.08)
    amp.gain.setValueAtTime(0.00001, t)
    amp.gain.linearRampToValueAtTime(v, t + (flute ? 0.18 : 0.012))
    amp.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    osc.connect(amp)
    amp.connect(bus)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }
  beat() {
    const c = this.context!,
      n = this.step,
      bar = Math.floor(n / 6),
      pulse = n % 6
    for (let i = 0; i < 3; i++) {
      const bus = this.buses[i],
        on = i === this.mode && this.music && !this.paused
      bus.gain.setTargetAtTime(on ? 0.75 : 0, c.currentTime, this.paused ? 0.08 : 1.1)
      if (!on) continue
      const phrase = phrases[i],
        root = [146.83, 130.81, 110][i]
      const index = (bar * 3 + Math.floor(bar / 6) + pulse) % phrase.length
      const tone = root * 2 ** (phrase[index] / 12)
      if (pulse === 0) {
        this.note(root, 0.045, 3, false, bus)
        this.note(root * 1.5, 0.023, 2, false, bus, 0.095)
      }
      if (pulse !== 5 && (i !== 1 || n % 2 === 0))
        this.note(tone * (pulse % 3 ? 2 : 1), 0.036, 1.35, false, bus, 0.04)
      if (bar % 4 !== 3 && (pulse === 1 || pulse === 4)) this.note(tone * 2, 0.05, 2.8, true, bus, 0.18)
      if (i === 2) this.note(root * 0.5, 0.046, 0.6, false, bus, 0.33)
    }
    if (!this.paused) {
      this.step = (n + 1) % 216
      if (this.mode === 1) this.play(n % 7 ? 'cricket' : 'frog')
      if (this.mode === 2 && n % 2 === 0) this.play('rain')
    }
  }
}
