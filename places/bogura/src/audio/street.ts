// Noise filters and oscillator envelopes adapted from Garam Tawa. Original scores for Doi Pata.
import { AUDIO } from '../tuning'
import { hash } from '../world'
const scores = [
  [0, 7, 10, 12, 15, 10, 7, 5, 3, 5, 7, 3, 0, -2, 0, 5],
  [0, 2, 4, 7, 9, 7, 4, 2, 7, 9, 12, 14, 12, 9, 7, 4],
  [7, 9, 10, 14, 12, 10, 7, 5, 7, 3, 5, 7, 10, 9, 5, 2],
  [0, 5, 7, 8, 7, 5, 2, 0, -2, 2, 5, 8, 12, 8, 7, 2],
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
  rail = 0
  horn = 0
  warning = false
  voices: GainNode[] = []
  count = [0, 0, 0, 0]
  call = 0
  crow = 0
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
    this.bed.gain.value = this.music.gain.value = 0
    this.bed.connect(a.destination)
    for (let i = 0; i < 4; i++) {
      const v = a.createGain()
      v.gain.value = 0
      v.connect(this.music)
      this.voices.push(v)
    }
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
  bell(hz = 1260) {
    this.tone(hz, 0.45, 0.045)
    this.tone(hz * 1.5, 0.46, 0.021, 'sine', 0.08)
    this.tone(hz, 0.6, 0.026, 'sine', 0.16)
  }
  hush() {
    if (this.ctx) {
      const t = this.ctx.currentTime
      this.music.gain.setTargetAtTime(0, t, 0.035)
      this.bed.gain.setTargetAtTime(0, t, 0.035)
    }
  }
  update(
    scene: number,
    boil: boolean,
    rain: boolean,
    bell: boolean,
    gate: boolean,
    crow: boolean,
    market: boolean,
  ) {
    const a = this.ctx
    if (!a) return
    const t = a.currentTime
    if (scene !== this.theme) {
      this.theme = scene
      this.next = t
      this.bed.gain.setTargetAtTime(+(scene >= 0) * 0.55, t, 0.05)
      this.music.gain.setTargetAtTime(+(scene >= 0) * 0.42, t, 0.2)
      for (let i = 0; i < 4; i++) this.voices[i].gain.setTargetAtTime(+(i === scene), t, AUDIO.fadeS)
    }
    if (scene < 0) return
    if (t >= this.ambient) {
      this.ambient = t + 0.25
      this.wind.gain.setTargetAtTime(rain ? 0.32 : 0, t, 0.2)
      this.fry.gain.setTargetAtTime(boil ? 0.06 : 0, t, 0.25)
      if (boil) this.tone(260 + hash(t * 100, 20) * 110, 0.16, 0.018, 'sine', 0, 540)
    }
    if (gate && t > this.rail) {
      this.bell(980)
      this.rail = t + 0.72
    }
    if (bell && t > this.horn) {
      this.bell()
      this.horn = t + 4
    }
    if (crow && t > this.crow) {
      for (let i = 0; i < 2; i++) this.tone(790, 0.3, 0.016, 'sawtooth', i * 0.46, 390)
      this.crow = t + 4
    }
    if (market && t > this.call) {
      this.tone(248, 0.47, 0.035, 'triangle', 0, 393)
      this.tone(388, 0.78, 0.032, 'triangle', 0.32, 251)
      this.call = t + 27
    }
    if (t < this.next - 0.08) return
    const n = this.count[scene]++ % AUDIO.beats,
      bar = Math.floor(n / 8),
      i = n % 8,
      voice = this.voices[scene]
    const dur = AUDIO.beatS[scene],
      root = [147, 196, 165, 131][scene],
      at = Math.max(0, this.next - t)
    this.next = t + at + dur
    const phrase = hash(bar >> 1, scene),
      notes = scores[scene],
      shift = [0, 5, 0, -2, 0, 7, 5, 0][(bar >> 1) % 8]
    if (i === 0 || i === 4) {
      const low = root * 2 ** (shift / 12)
      this.tone(low, 4 * dur, 0.072, 'sine', at, low, voice)
      this.tone(low * 1.5, 3 * dur, 0.036, 'triangle', at, low * 1.5, voice)
    }
    if (i === 0 || i === 5) this.tone(118, 0.28, 0.095, 'sine', at, 58, voice)
    if (hash(n, scene + 11) > (scene === 0 ? 0.49 : 0.22)) {
      const note = notes[(n + Math.floor(phrase * 4) * 4) % 16] + (bar % 8 === 7 ? -5 : 0)
      const hz = 2 * root * 2 ** (note / 12)
      this.tone(hz * 0.989, dur * 2, 0.07, 'triangle', at, hz, voice)
      this.tone(hz * 2, dur * 0.7, 0.022, 'sine', at, hz * 2, voice)
    }
  }
}
