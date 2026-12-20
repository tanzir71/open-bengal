import type { Game } from '../game'
import { closest } from '../sim/motion'

type Song = { bpm: number; root: number; lead: number[]; bass: number[] }
const songs: Song[] = [
  { bpm: 66, root: 62, lead: [0, 2, 7, 9, 7, 4, 2, -1, 0, 4, 7, 12, 9, 7, 2, -1], bass: [0, 5, 9, 7] },
  { bpm: 82, root: 60, lead: [7, 9, 12, 9, 7, 4, 2, 0, 4, 7, 2, -1, 0, 2, 4, -1], bass: [0, 7, 9, 5] },
  { bpm: 58, root: 57, lead: [3, 7, -1, 5, 3, 0, -1, 0, 3, 5, 7, 10, 7, -1, 5, 0], bass: [0, 3, 5, 0] },
  { bpm: 70, root: 59, lead: [12, 10, 7, 5, 3, -1, 5, 2, 3, 5, -1, 7, 5, 3, 2, 0], bass: [0, 5, 3, 7] },
]
export class Sound {
  ctx?: AudioContext
  master?: GainNode
  fx?: GainNode
  layers: GainNode[] = []
  loops = new Map<string, GainNode>()
  engine?: OscillatorNode
  motor?: GainNode
  beat = 0
  next = 0
  last = -1
  nextCall = 0
  get ready() {
    return this.ctx?.state === 'running'
  }
  async unlock() {
    if (!window.AudioContext) return
    if (this.ctx) {
      if (!this.ready) await this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    const mix = (dst: AudioNode) => {
      const gain = c.createGain()
      gain.gain.value = 0
      gain.connect(dst)
      return gain
    }
    this.master = mix(c.destination)
    this.fx = mix(this.master)
    this.layers = songs.map(() => mix(this.master!))
    this.motor = mix(this.fx)
    const low = c.createBiquadFilter()
    low.frequency.value = 280
    low.connect(this.motor)
    this.engine = c.createOscillator()
    this.engine.type = 'sawtooth'
    this.engine.connect(low)
    this.engine.start()
    await c.resume()
  }
  async samples() {
    if (!this.ctx || !this.fx) return
    const c = this.ctx
    for (const name of ['birds', 'rain', 'waves', 'water', 'town', 'fire', 'forest', 'thunder']) {
      const bus = c.createGain()
      bus.gain.value = 0
      bus.connect(this.fx)
      const src = c.createBufferSource()
      try {
        src.buffer = await c.decodeAudioData(await (await fetch('./audio/' + name + '.mp3')).arrayBuffer())
      } catch {
        continue
      }
      src.loop = true
      src.connect(bus)
      src.start()
      this.loops.set(name, bus)
    }
  }
  note(
    bus: GainNode,
    t: number,
    hz: number,
    length: number,
    volume: number,
    type: OscillatorType = 'sine',
    end = hz,
  ) {
    const c = this.ctx!,
      o = c.createOscillator(),
      a = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + length)
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(volume, t + Math.min(0.12, length * 0.1))
    a.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(a)
    a.connect(bus)
    o.start(t)
    o.stop(t + length)
  }
  horn() {
    if (!this.ready) return
    for (const hz of [370, 466]) this.note(this.fx!, this.ctx!.currentTime, hz, 0.25, 0.065, 'square')
  }
  music(track: number, t: number) {
    if (this.next < t - 1) this.next = t
    if (this.last !== track) {
      this.last = track
      this.next = t
      this.beat = 0
    }
    const song = songs[track],
      bus = this.layers[track],
      sec = 60 / song.bpm
    const pitch = (n: number) => 440 * 2 ** ((song.root + n - 69) / 12)
    while (this.next < t + 0.3) {
      const i = this.beat % 256,
        bar = Math.floor(i / 4),
        q = song.bass[(bar + Math.floor(bar / 16)) % 4]
      if (i % 4 === 0)
        for (const d of [-24, -12, -5]) this.note(bus, this.next, pitch(q + d), sec * 5, 0.027, 'triangle')
      if (i % 2 === 0) this.note(bus, this.next, pitch(q + (i % 4 ? 7 : 0)), sec * 1.4, 0.03, 'triangle')
      const m = song.lead[(i + Math.floor(bar / 8) * 3) % 16]
      if (m !== -1 && bar % 8 !== 7) {
        const hz = pitch(m + (bar % 16 > 11 ? 12 : 0))
        this.note(bus, this.next, hz, sec * 1.6, 0.036, 'sine', hz * 1.004)
        this.note(bus, this.next, hz * 2, sec * 0.75, 0.007)
      }
      if (i % 4 === 0 || (track === 1 && i % 4 === 3)) this.note(bus, this.next, 155, 0.32, 0.09, 'sine', 52)
      if (i % 8 === 6) this.note(bus, this.next + sec * 0.5, 230, 0.12, 0.038, 'triangle', 125)
      this.next += sec
      this.beat++
    }
  }
  tick(g: Game) {
    const c = this.ctx
    if (!c || !this.ready) return
    const t = c.currentTime,
      b = g.b,
      r = g.run,
      car = g.by === 'road',
      storm = g.sky === 'squall'
    const night = r.hour >= 19 && r.hour < 29.5,
      p = closest(b, 70)
    const track = storm || g.sky === 'rain' ? 3 : r.camp || night ? 2 : car && r.hour > 8 ? 1 : 0
    const set = (gain: GainNode, v: number, s = 0.15) => gain.gain.setTargetAtTime(v, t, s)
    set(this.master!, g.page || document.hidden ? 0 : 0.74)
    set(this.fx!, g.settings.mute ? 0 : 1)
    for (let i = 0; i < 4; i++) set(this.layers[i], !g.settings.musicOff && track === i ? 0.75 : 0, 1.2)
    if (g.page) return
    this.music(track, t)
    this.engine!.frequency.setTargetAtTime((car ? 48 : 24) + Math.abs(b.v) * (car ? 6 : 3), t, 0.1)
    set(this.motor!, b.engine && !r.camp ? (car ? 0.065 : 0.09) : 0)
    for (const [name, bus] of this.loops) {
      let volume = 0
      switch (name) {
        case 'rain':
          volume = track === 3 ? 0.32 : 0
          break
        case 'thunder':
          volume = storm ? 0.16 : 0
          break
        case 'waves':
          volume = car ? 0 : 0.12 + Math.abs(b.v) * 0.008
          break
        case 'water':
          volume = p?.spot === 'fall' ? 0.46 : 0
          break
        case 'town':
          volume = p?.kind === 'bazar' || p?.kind === 'town' ? 0.18 : 0
          break
        case 'forest':
          volume = night ? 0.15 : 0.075
          break
        case 'fire':
          volume = (r.camp?.fire ?? 0) > 0 ? 0.36 : 0
          break
        case 'birds':
          volume = !night && car ? 0.14 : 0
      }
      set(bus, volume)
    }
    if (t > this.nextCall) {
      this.nextCall = t + 6 + (this.beat % 7)
      if (g.conditions.hazard?.kind === 'elephants' || r.camp?.near) {
        this.note(this.fx!, t, 180, 0.15, 0.08, 'triangle', 60)
        this.note(this.fx!, t + 0.45, 245, 1.9, 0.036, 'triangle', 116)
      } else if (night) {
        if (this.beat % 3)
          for (let i = 0; i < 4; i++) this.note(this.fx!, t + i * 0.22, 490, 0.17, 0.03, 'triangle', 284)
        else for (const s of [0, 0.65]) this.note(this.fx!, t + s, 432, 0.52, 0.024, 'sine', 376)
      }
    }
  }
}
export const sound = new Sound()
