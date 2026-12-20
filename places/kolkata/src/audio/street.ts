// Original sound patches. Each dish has a different interval and rhythm.
import type { Game } from '../sim/game'
import { dist } from '../sim/street'
import { moment } from '../jobs/kitchen'
import { hash } from '../world'
const tunes = [
  [0, 2, 4, 7, 9, 12, 9, 7, 4, 7, 2, 0],
  [0, 5, 7, 10, 12, 14, 12, 7, 5, 2, 5, 7],
  [0, 3, 7, 10, 8, 7, 3, 2, 0, -5, 0, 3],
  [0, 4, 5, 7, 11, 12, 16, 12, 7, 5, 4, 7],
]
export class Sound {
  ctx?: AudioContext
  bed!: GainNode
  music!: GainNode
  wind!: GainNode
  fry!: GainNode
  next = 0
  beat = 0
  theme = -1
  ambient = 0
  tram = 0
  horn = 0
  warning = false
  played = new Map<number, number>()
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
      return
    }
    if (!window.AudioContext) return
    let a: AudioContext
    try {
      a = this.ctx = new AudioContext()
    } catch {
      return
    }
    this.bed = a.createGain()
    this.music = a.createGain()
    this.bed.connect(a.destination)
    this.music.connect(a.destination)
    const wave = a.createBuffer(1, a.sampleRate * 4, a.sampleRate),
      data = wave.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = hash(i, 15) * 2 - 1
    const noise = (hz: number) => {
      const n = a.createBufferSource(),
        f = a.createBiquadFilter(),
        level = a.createGain()
      n.buffer = wave
      n.loop = true
      f.type = 'bandpass'
      f.frequency.value = hz
      f.Q.value = 0.65
      level.gain.value = 0
      n.connect(f).connect(level).connect(this.bed)
      n.start()
      return level
    }
    this.wind = noise(1000)
    this.fry = noise(5700)
  }
  tone(
    hz: number,
    len: number,
    vol: number,
    type: OscillatorType = 'sine',
    delay = 0,
    end = hz,
    bus = this.bed,
  ) {
    const a = this.ctx
    if (!a) return
    const o = a.createOscillator(),
      v = a.createGain(),
      t = a.currentTime + delay
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + len)
    v.gain.setValueAtTime(0.00001, t)
    v.gain.linearRampToValueAtTime(vol, t + 0.012)
    v.gain.exponentialRampToValueAtTime(0.00001, t + len)
    o.connect(v).connect(bus)
    o.start(t)
    o.stop(t + len + 0.02)
  }
  tap() {
    this.tone(580, 0.08, 0.09, 'triangle', 0, 220)
    this.tone(2270, 0.13, 0.045, 'sine', 0.04)
  }
  tick(g: Game) {
    const a = this.ctx
    if (!a) return
    const t = a.currentTime,
      playing = g.playing
    this.bed.gain.setTargetAtTime(playing && g.opts.sound ? 0.7 : 0, t, 0.05)
    this.music.gain.setTargetAtTime(playing && g.opts.music ? 0.48 : 0, t, 0.5)
    if (!playing) return
    this.wind.gain.setTargetAtTime(g.wet ? (g.open ? 0.13 : 0.08) : 0.009, t, 0.3)
    this.fry.gain.setTargetAtTime(
      g.open ? Math.min(0.14, 0.038 * g.k.items.length + (g.k.pot ? 0.03 : 0)) : 0,
      t,
      0.09,
    )
    for (const i of g.k.items)
      if (moment(g.k, i, g.hands).state !== 'cooking' && this.played.get(i.id) !== i.step) {
        this.played.set(i.id, i.step)
        if (i.dish === 'roll') {
          this.tone(660, 0.32, 0.18)
          this.tone(990, 0.33, 0.12, 'sine', 0.09)
        } else if (i.dish === 'chow') this.tone(440, 0.33, 0.14, 'triangle', 0, 1250)
        else for (let n = 0; n < 3; n++) this.tone(330, 0.18, 0.19, 'triangle', n * 0.11, 210)
      }
    if (!g.k.items.length) this.played.clear()
    const warn = g.state.fx.warning > 0 || g.gusting
    if (warn && !this.warning) this.tone(1350, 0.85, 0.17, 'sine', 0, 1700)
    this.warning = warn
    for (const p of g.vehicles) {
      if (p.model === 'tram' && dist(p, g.cart) < 40 && t > this.tram) {
        this.tram = t + 7
        for (const d of [0, 0.32]) {
          this.tone(1240, 1, 0.08, 'sine', d)
          this.tone(2088, 0.75, 0.04, 'sine', d)
        }
      }
      if (p.warn < 3.2 && t > this.horn) {
        this.horn = t + 4
        this.tone(322, 0.6, 0.05, 'sawtooth')
        this.tone(419, 0.55, 0.04, 'triangle')
      }
    }
    if (t >= this.ambient) {
      this.ambient = t + 8 + hash(this.beat, 9) * 10
      if (!g.night && this.beat % 3) for (const d of [0, 0.45]) this.tone(870, 0.3, 0.024, 'sawtooth', d, 450)
      else
        for (let i = 0; i < 6; i++)
          this.tone([220, 330, 277, 440, 330, 277][i], 0.28, 0.013, 'triangle', i * 0.23)
    }
    if (!g.opts.music) return
    const theme = g.festival ? 3 : g.hour < 11 ? 0 : g.hour < 18 ? 1 : 2
    if (theme !== this.theme) {
      this.theme = theme
      this.beat = 0
      this.next = t + 0.3
      const old = this.music
      old.gain.cancelScheduledValues(t)
      old.gain.setTargetAtTime(0, t, 1)
      setTimeout(() => old.disconnect(), 5000)
      this.music = a.createGain()
      this.music.gain.value = 0
      this.music.connect(a.destination)
    }
    if (t < this.next) return
    const i = this.beat++,
      pace = [0.56, 0.46, 0.69, 0.32][theme],
      bar = Math.floor(i / 8)
    this.next = Math.max(this.next + pace, t + 0.1)
    if (bar % 12 >= 9) return
    const notes = tunes[theme],
      root = [293.66, 261.63, 220, 293.66][theme]
    const note = notes[(i + Math.floor(hash(bar, theme) * 7)) % notes.length]
    if (hash(i, 4) > 0.28)
      this.tone(root * 2 ** (note / 12), pace * 3, 0.077, 'triangle', 0, root * 2 ** (note / 12), this.music)
    if (i % 4 === 0) this.tone(root / 2, pace * 7, 0.059, 'sine', 0, root / 2, this.music)
    if (theme === 3) {
      this.tone(i % 4 ? 200 : 128, 0.32, 0.17, 'sine', 0, i % 4 ? 84 : 48, this.music)
      if (i % 3 === 0) this.tone(326, 0.15, 0.09, 'triangle', pace / 2, 114, this.music)
    }
  }
}
