// From places/rivers/src/audio/sound.ts. Reuse the same decoded clips and crossfade on the road.
import type { Journey } from '../road/journey'
type Channel = { gain: GainNode; source: AudioBufferSourceNode; level: number }
export class Sound {
  context?: AudioContext
  loops = new Map<string, Channel>()
  buffers = new Map<string, Promise<AudioBuffer>>()
  init() {
    if (!this.context && typeof AudioContext !== 'undefined') this.context = new AudioContext()
    if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
  }
  load(name: string) {
    let p = this.buffers.get(name)
    if (!p) {
      p = fetch((name === 'morning' ? './places/sky/audio/' : './places/rivers/audio/') + name + '.mp3')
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
  enabled = true
  private next = 0
  private lastCall = -1
  private lastStop = ''
  private arrived = 0
  update(j: Journey, active: boolean, v: Record<string, boolean>) {
    this.enabled = active && v.sound
    const c = this.context
    if (!c || c.state !== 'running' || c.currentTime < this.next) return
    this.next = c.currentTime + 0.25
    const gain = this.enabled ? 1 : 0
    const day = Math.floor(j.s.t / 1440)
    if (this.lastStop !== j.s.stop) {
      this.lastStop = j.s.stop
      this.arrived = c.currentTime + 12
    }
    const music = active && v.music ? 0.12 : 0
    const theme = c.currentTime < this.arrived ? 'morning' : j.mood === 'night' ? 'night' : 'calm'
    for (const key of ['calm', 'night', 'morning']) this.loop(key, key === theme ? music : 0, 1, active ? 1 : 0.12)
    this.loop('diesel', j.moving ? gain * 0.065 : 0, 0.72 + j.ride.v / 180)
    this.loop('rain', j.s.event?.kind === 'rain' ? gain * 0.24 : 0)
    this.loop('market', !j.ticket || j.s.event?.kind === 'hawker' ? gain * 0.12 : 0)
    if (gain && j.hour >= 5 && j.hour < 5.2 && day !== this.lastCall) {
      this.lastCall = day
      this.loop('azan', 0.036)
    } else if (!gain || j.hour >= 5.2) this.loop('azan', 0)
  }
  horn(ok: boolean) {
    if (this.enabled && this.context?.state === 'running') this.once('horn', ok ? 0.14 : 0.3)
  }
}
