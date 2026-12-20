import { AUDIO } from '../tuning'
import { type Run } from '../sim/run'
import type { World } from '../world/world'
import { conditions } from '../sim/weather'
import { timeLeft } from '../dispatch/front'
import { prefs } from '../ui/preferences'

type Channel = { gain: GainNode; source: AudioBufferSourceNode; level: number }
export class Sound {
  context?: AudioContext
  loops = new Map<string, Channel>()
  buffers = new Map<string, Promise<AudioBuffer>>()
  motor?: AudioBufferSourceNode
  rotor?: GainNode
  shot = 0
  msg = ''
  lastAzan = -1
  init() {
    if (!this.context && typeof AudioContext !== 'undefined') this.context = new AudioContext()
    if (this.context && !this.motor) {
      const c = this.context
      const sound = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
      const y = sound.getChannelData(0)
      for (let i = 0; i < y.length; i++) {
        const a = (i / c.sampleRate) * Math.PI * 2,
          p = Math.cos(a * 20)
        y[i] =
          (0.12 + 0.88 * ((p + 1) * 0.5) ** 4) *
          (0.38 * Math.sin(60 * a) +
            0.18 * Math.cos(120 * a) +
            0.14 * Math.sin(220 * a) +
            (Math.random() - 0.5) * 0.22)
      }
      this.motor = c.createBufferSource()
      this.motor.buffer = sound
      this.motor.loop = true
      this.rotor = c.createGain()
      this.rotor.gain.value = 0
      this.motor.connect(this.rotor).connect(c.destination)
      this.motor.start()
    }
    if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
  }
  load(name: string) {
    let p = this.buffers.get(name)
    if (!p) {
      p = fetch('./audio/' + name + '.mp3')
        .then((r) => r.arrayBuffer())
        .then((bytes) => this.context!.decodeAudioData(bytes))
      this.buffers.set(name, p)
    }
    return p
  }
  loop(name: string, level: number, rate = 1, fade = 0.35) {
    const c = this.context!
    let ch = this.loops.get(name)
    if (!ch) {
      if (!level) return
      const source = c.createBufferSource(),
        gain = c.createGain()
      gain.gain.value = 0
      source.loop = true
      source.connect(gain).connect(c.destination)
      ch = { source, gain, level: 0 }
      this.loops.set(name, ch)
      this.load(name)
        .then((buf) => {
          source.buffer = buf
          source.start()
        })
        .catch(() => {})
    }
    if (Math.abs(level - ch.level) > 0.001 || (level === 0 && ch.level > 0)) {
      ch.gain.gain.setTargetAtTime(level, c.currentTime, fade)
      ch.level = level
    }
    ch.source.playbackRate.setTargetAtTime(rate, c.currentTime, 0.2)
  }
  once(name: string, volume: number) {
    const c = this.context!
    this.load(name)
      .then((buffer) => {
        const source = c.createBufferSource(),
          gain = c.createGain()
        source.buffer = buffer
        gain.gain.value = volume
        source.connect(gain).connect(c.destination)
        source.start()
      })
      .catch(() => {})
  }
  mute() {
    for (const [key] of this.loops) this.loop(key, 0)
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {})
  }

  tick() {
    const c = this.context
    if (!c || !prefs.effects) return
    const o = c.createOscillator(),
      g = c.createGain()
    o.type = 'square'
    o.frequency.value = 780
    g.gain.value = 0.035
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.05)
    o.connect(g).connect(c.destination)
    o.start()
    o.stop(c.currentTime + 0.055)
  }
  update(w: World, r: Run) {
    const c = this.context
    if (!c || c.state !== 'running') return
    const { D, f, T, haz } = r,
      wx = conditions(r),
      fx = prefs.effects
    this.rotor!.gain.setTargetAtTime(fx ? AUDIO.rotorGain * (f.landed ? 0.65 : 1) : 0, c.currentTime, 0.14)
    this.motor!.playbackRate.setTargetAtTime(
      (AUDIO.rotorHz[f.key] / 20) * (0.95 + f.speed * 0.0007),
      c.currentTime,
      0.3,
    )
    if (this.msg !== r.notice) {
      this.tick()
      this.msg = r.notice
    }
    if (fx && haz.burst > this.shot && T.guns !== 'smoke') this.once('shot', AUDIO.shotGain)
    this.shot = haz.burst
    const low = f.up < 18,
      town = low && w.cell(f.x, f.z, 2) === 8
    if (fx && town && this.lastAzan !== T.day && D.t > 270) {
      this.once('azan', AUDIO.azanGain)
      this.lastAzan = T.day
    }
    this.loop('rain', wx.rain && fx ? AUDIO.rainGain : 0)
    this.loop('market', town && fx ? AUDIO.marketGain : 0)
    this.loop('water', low && fx && w.shore(f.x, f.z) > 0 ? 0.08 : 0)
    if (!f.landed && fx && f.up < 8 && f.up > 1 && this.lastDust + 4 < D.t) {
      this.once('dust', 0.07)
      this.lastDust = D.t
    }
    const urgent = D.posts.some((p) => timeLeft(T, D, p) < 40)
    const track = urgent ? 'urgent' : wx.dark ? 'night' : D.posts.some((p) => p.contact) ? 'busy' : 'morning'
    for (const name of ['urgent', 'night', 'busy', 'morning'])
      this.loop(name, prefs.music && track === name ? AUDIO.scoreGain : 0, 1, AUDIO.crossfadeS)
  }
  lastDust = -10
}
