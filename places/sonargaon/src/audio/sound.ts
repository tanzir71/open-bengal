import type { Life } from '../sim/street'
import { road, wet } from '../world/world.js'
import { dist } from '../world/map'
import { hash } from '../jobs/rng'
const clips = ['shuttle', 'gavel', 'brick', 'mud', 'coins', 'needle', 'cart'] as const
type Clip = (typeof clips)[number]
const scales = [
  [0, 2, 3, 7, 9],
  [0, 2, 5, 7, 10],
  [0, 2, 4, 7, 9],
  [0, 3, 5, 7, 10],
  [0, 4, 5, 7, 11],
  [0, 2, 4, 7, 11],
  [0, 1, 3, 6, 7],
]
// One shuttle at 84 bpm. Keep the phase through a throw. A cycle is 96 bars.
export class Sound {
  ctx?: AudioContext
  master!: GainNode
  voices: GainNode[] = []
  samples = new Map<Clip, AudioBuffer>()
  era = 2
  pulse = 0
  next = 0
  last = 0
  needle = 0
  bell = 0
  enabled = true
  async start() {
    if (!this.enabled || !window.AudioContext) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume()
      return
    }
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.value = 0.34
    this.master.connect(ctx.destination)
    this.voices = scales.map((_, i) => {
      const g = ctx.createGain()
      g.gain.value = i === this.era ? 1 : 0
      g.connect(this.master)
      return g
    })
    this.next = ctx.currentTime + 0.15
    setInterval(() => this.schedule(), 100)
    await Promise.allSettled(
      clips.map(async (name) => {
        const bytes = await (await fetch('./audio/' + name + '.mp3')).arrayBuffer()
        this.samples.set(name, await ctx.decodeAudioData(bytes))
      }),
    )
  }
  sample(name: Clip, amp = 0.6, rate = 1, time = 0) {
    const ctx = this.ctx,
      b = this.samples.get(name)
    if (!ctx || !this.enabled || !b) return
    const src = ctx.createBufferSource(),
      g = ctx.createGain()
    src.buffer = b
    src.playbackRate.value = rate
    g.gain.value = amp
    src.connect(g).connect(this.master)
    src.start(time)
  }
  note(dest: GainNode, f: number, t: number, d: number, v: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!,
      o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = type
    o.frequency.value = f
    o.connect(g).connect(dest)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.022)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.start(t)
    o.stop(t + d + 0.02)
  }
  schedule() {
    const ctx = this.ctx!
    if (!this.enabled) return
    this.next = Math.max(this.next, ctx.currentTime)
    while (this.next < ctx.currentTime + 0.35) {
      const t = this.next,
        i = this.pulse++ % 768,
        bar = i >> 3
      if (i % 4 === 0) this.sample('shuttle', 0.075, i % 8 ? 0.78 : 0.59, t)
      for (const [era, out] of this.voices.entries()) {
        if (era !== this.era && out.gain.value < 0.008) continue
        const scale = scales[era],
          root = [146.83, 146.83, 146.83, 110, 146.83, 220, 73.42][era]
        const tone = hash(era + '-' + bar + '-' + (i % 8))
        const k = ((tone % 5) + [0, 2, 1, 0, 3, 2, 1, 0][bar % 8]) % 5
        const f = root * 2 ** (scale[k] / 12)
        if (i % 8 === 0) this.note(out, root / 2, t, 3.1, 0.12, 'triangle')
        if (i % 4 === 0) this.note(out, root * 1.5, t, 1.55, 0.07)
        if (i % 8 === 7 || tone % 5 === 1) continue
        this.note(
          out,
          f * (i % 2 ? 2 : 1),
          t,
          [1.4, 0.8, 1.8, 0.6, 0.85, 2, 0.44][era],
          0.085,
          era % 2 ? 'triangle' : 'sine',
        )
        this.note(out, f * (era === 6 ? 1.06 : 3), t, 0.32, 0.022)
      }
      this.next += 30 / 84
    }
  }
  update(l: Life) {
    const ctx = this.ctx
    if (!ctx) return
    const { p, menders, run } = l
    const era = menders.some((m) => m.state !== 'away' && dist(p, m) < 32) ? 6 : run.era
    const t = ctx.currentTime
    if (this.era !== era) {
      this.era = era
      this.voices.forEach((g, i) => g.gain.setTargetAtTime(i === era ? 1 : 0, t, 0.55))
    }
    if (t > this.needle && era === 6) {
      this.sample('needle', 0.4)
      this.needle = t + 1.6
    }
    if (t > this.last) {
      if (p.cart && p.speed > 1)
        this.sample(road(p.x, p.z) > 0 ? 'brick' : 'mud', 0.23, 0.65 + p.speed * 0.04)
      if (p.cart && p.speed > 3 && this.pulse % 4 === 0) this.sample('cart', 0.09)
      if (wet(p.x, p.z) > -8) this.sample('mud', 0.12, 0.34)
      this.last = t + 0.42
    }
    if (t > this.bell && l.actors.some((a) => a.large && dist(a, p) < 75)) {
      this.note(this.master, 233, t, 0.5, 0.09, 'triangle')
      this.note(this.master, 294, t, 0.5, 0.09, 'triangle')
      this.bell = t + 3
    }
  }
  mute(on: boolean) {
    this.enabled = !on
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.34, this.ctx.currentTime, 0.06)
    if (!on) void this.start()
  }
}
