// Original synthesized sounds and arrangements. CC0, see handover/credits.md.
import { makeRng } from '../rules/rng'
import type { Voyage } from '../sim/voyage'
const melodies = {
  day: [0, 4, 7, 9, 12, 11, 7, 4, 2, 4, 7, 4, 2, 0, -3, 0],
  lamp: [12, 10, 7, 5, 3, 2, 0, -2, 3, 5, 7, 10, 7, 5, 2, 0],
  storm: [0, 1, 5, 7, 8, 5, 1, 0, -5, 0, 3, 5, 3, 1, -5, 0],
  camp: [7, 9, 7, 4, 2, 0, -3, 0, 4, 7, 9, 12, 9, 7, 4, 2],
}
type Mood = keyof typeof melodies
const random = makeRng('kuakata-sound')
export class Sound {
  ctx?: AudioContext
  bus!: GainNode
  music!: GainNode
  motor!: OscillatorNode
  gain!: GainNode
  layers: GainNode[] = []
  next = 0
  phrase = 0
  bird = 0
  beep = false
  mood: Mood = 'day'
  musicOn = true
  enabled = true
  unlock() {
    if (!this.enabled) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext())
    this.bus = c.createGain()
    this.bus.gain.value = 0
    this.bus.connect(c.destination)
    this.music = c.createGain()
    this.music.connect(this.bus)
    const buf = c.createBuffer(1, c.sampleRate * 7, c.sampleRate),
      a = buf.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = 2 * random.next() - 1
    for (const freq of [430, 115, 1800, 5100, 2900, 660, 90]) {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        level = c.createGain()
      filter.type = 'bandpass'
      filter.frequency.value = freq
      filter.Q.value = freq === 2900 ? 7 : 0.8
      level.gain.value = 0
      source.buffer = buf
      source.loop = true
      source.connect(filter).connect(level).connect(this.bus)
      source.start(0, random.next() * 5)
      this.layers.push(level)
    }
    const motor = (this.motor = c.createOscillator()),
      l = (this.gain = c.createGain()),
      low = c.createBiquadFilter()
    const harmonics = Float32Array.from([
      0, 0.4, 1, 0.1, 0.25, 0.8, 0.65, 0.3, 0.2, 0.7, 0.1, 0.3, 0.1, 0.5, 0.2, 0.22, 0.08, 0.3,
    ])
    motor.setPeriodicWave(c.createPeriodicWave(new Float32Array(harmonics.length), harmonics))
    low.frequency.value = 370
    l.gain.value = 0
    motor.connect(low).connect(l).connect(this.bus)
    motor.start()
  }
  tone(
    freq: number,
    duration: number,
    volume: number,
    bend: number,
    delay = 0,
    music = false,
    pluck = false,
  ) {
    const c = this.ctx!,
      o = c.createOscillator(),
      env = c.createGain(),
      t = c.currentTime + delay
    o.type = pluck ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(bend, t + duration * 0.45)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(volume, t + (pluck ? 0.012 : 0.17))
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(env).connect(music ? this.music : this.bus)
    o.start(t)
    o.stop(t + duration)
  }
  update(g: Voyage, active: boolean) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime,
      r = g.run,
      b = r.boat,
      v = Math.abs(r.move.v),
      s = g.sky,
      wind = s.wind(r.t),
      near = g.world.edge(b.x, b.z)
    this.bus.gain.setTargetAtTime(this.enabled && active ? 0.66 : 0, t, 0.3)
    if (!this.enabled || !active) return
    const amp = [
      0.05 + v * 0.009,
      0.035 + wind.kmh * 0.004,
      s.force(r.t) * (r.camp ? 0.27 : 0.14),
      r.rig.lamp ? 0.018 : 0,
      g.port && s.minute(r.t) < 540 ? 0.04 : 0,
      Math.max(0, 1 - near / 130) * (0.08 + 0.035 * Math.sin(t)),
      r.camp ? 0.02 : 0.05,
    ]
    this.layers.forEach((l, i) => l.gain.setTargetAtTime(amp[i], t, 0.2))
    this.motor.frequency.setTargetAtTime(13 + v * 1.3, t, 0.09)
    this.gain.gain.setTargetAtTime(
      !g.dead && v > 0.1 && !r.camp && !(b.diesel < 5 && random.chance(0.18)) ? 0.12 : 0,
      t,
      0.05,
    )
    if (t > this.bird) {
      if (g.port) {
        for (let i = 0; i < 5; i++) this.tone(200 + random.next() * 140, 0.37, 0.025, 245, i * 0.28)
      } else if (!g.night) {
        this.tone(1180, 0.63, 0.023, 690)
        this.tone(1030, 0.45, 0.013, 900, 0.58)
      }
      this.bird = t + random.range(11, 35)
    }
    if (r.rig.horn && !this.beep) {
      this.tone(146, 1.5, 0.13, 145)
      this.tone(220, 1.5, 0.055, 219)
    }
    this.beep = r.rig.horn
    const m: Mood = r.camp ? 'camp' : s.force(r.t) > 0.25 ? 'storm' : r.rig.lamp ? 'lamp' : 'day'
    this.music.gain.setTargetAtTime(this.musicOn ? 1 : 0, t, 0.8)
    if (m !== this.mood) {
      this.mood = m
      this.next = t + 2
      this.phrase = 0
    }
    if (t < this.next || !this.musicOn) return
    const beat = m === 'storm' ? 0.76 : 1.22,
      base = m === 'lamp' ? 146.83 : m === 'camp' ? 130.81 : 164.81
    const tune = melodies[m]
    // Plucked answer beneath the long, bending flute line. Vary each return across eight phrases.
    for (let i = 0; i < tune.length; i++) {
      const f = base * 2 ** ((tune[(i + this.phrase * 4) % 16] + (this.phrase % 3 === 2 ? 7 : 0)) / 12)
      if (i % 4 !== 3) this.tone(f * 1.92, beat * 2, 0.038, f * 2, i * beat, true)
      if (i % 2 === 0) this.tone(f, beat * 1.5, 0.032, f, i * beat + 0.33, true, true)
      if (i % 4 === 0) this.tone(base / 2, beat * 4, 0.029, base / 2, i * beat, true)
    }
    this.next = t + beat * 16
    if (++this.phrase >= 12) {
      this.next += random.range(55, 110)
      this.phrase = 0
    }
  }
}
