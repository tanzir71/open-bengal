import { Boat, Input } from '../sim/boat'
import { Run } from '../jobs/run'
import { hour, night } from '../sim/needs'
import { Combat } from '../sim/combat'
import { Traffic } from '../sim/traffic'
import { BOATS, AUDIO } from '../tuning'
import { prefs } from '../ui/preferences'

type Channel = { gain: GainNode; source: AudioBufferSourceNode; level: number }
export class Sound {
  context?: AudioContext
  loops = new Map<string, Channel>()
  buffers = new Map<string, Promise<AudioBuffer>>()
  lastHorn = -10
  lastCall = -1
  lastShot = 0
  gun = 0
  next = 0
  private throttleEngaged = false
  private nextEngineS = 0
  private engine?: { source: AudioBufferSourceNode; gain: AudioParam }
  init() {
    if (!this.context && typeof AudioContext !== 'undefined') this.context = new AudioContext()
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
  updateEngine(b: Boat, r: Run, input: Input) {
    const c = this.context
    if (!c || c.state !== 'running') return
    const spec = BOATS[b.key],
      cue = AUDIO.engine
    const powered =
      prefs.effects &&
      r.needs.fuel > 0 &&
      Number.isFinite(spec.rangeM) &&
      !input.brake &&
      (input.cruise || Math.abs(input.throttle) >= cue.minThrottle)
    if (!powered) return this.stopEngine()
    // Only a fresh throttle press can play the cue. Holding cruise past the
    // cooldown or tapping repeatedly during it must not queue another sound.
    if (this.throttleEngaged) return
    this.throttleEngaged = true
    if (c.currentTime < this.nextEngineS) return
    const source = c.createBufferSource()
    const volume = c.createGain()
    const gain = volume.gain
    this.engine = { source, gain }
    this.load('diesel')
      .then((buffer) => {
        if (this.engine?.source !== source) return
        const now = c.currentTime,
          end = now + cue.durationS
        this.nextEngineS = now + cue.cooldownS
        source.buffer = buffer
        source.playbackRate.value = cue.baseRate + spec.top * cue.ratePerMps
        source.connect(volume).connect(c.destination)
        gain.setValueAtTime(0, now)
        gain.linearRampToValueAtTime(cue.gain, now + cue.attackS)
        gain.setValueAtTime(cue.gain, end - cue.fadeS)
        gain.linearRampToValueAtTime(0, end)
        source.start(now)
        source.stop(end)
        source.onended = () => {
          if (this.engine?.source === source) this.engine = undefined
        }
      })
      .catch(() => {})
  }
  stopEngine(immediate = false) {
    this.throttleEngaged = false
    const active = this.engine
    this.engine = undefined
    if (!active?.source.buffer) return
    const { source, gain } = active
    const now = source.context.currentTime
    const end = now + (immediate ? 0 : AUDIO.engine.releaseS)
    const level = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(level, now)
    gain.linearRampToValueAtTime(0, end)
    source.stop(end)
  }
  mute() {
    this.stopEngine(true)
    for (const [key] of this.loops) this.loop(key, 0)
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {})
  }
  update(b: Boat, r: Run, f: Combat, t: Traffic, rain: boolean, near: boolean) {
    const c = this.context
    if (!c || c.state !== 'running') return
    if ((f.gun !== this.gun || f.quiet < this.lastShot) && prefs.effects) this.once('shot', AUDIO.shot)
    this.gun = f.gun
    this.lastShot = f.quiet
    if (c.currentTime < this.next) return
    this.next = c.currentTime + 0.14
    const mood = rain ? 'storm' : f.unsafe ? 'chase' : night(r) ? 'night' : 'calm'
    for (const key of ['calm', 'night', 'chase', 'storm'])
      this.loop(key, key === mood && prefs.music ? AUDIO.music : 0, 1, AUDIO.fadeS)
    const v = Math.abs(b.speed) / BOATS[b.key].cruise,
      fx = Number(prefs.effects)
    this.loop('water', fx * (0.14 + v * 0.24))
    this.loop('market', near ? fx * 0.17 : 0)
    this.loop('rain', rain ? fx * 0.33 : 0)
    if (fx && t.warning?.route !== undefined && t.warning.route >= 0 && c.currentTime - this.lastHorn > 9) {
      this.lastHorn = c.currentTime
      this.once('horn', 0.23)
    }
    const h = hour(r),
      call = Math.floor(r.clockS / 60)
    if (
      fx &&
      near &&
      !f.unsafe &&
      [5, 12, 16, 18, 20].includes(Math.floor(h)) &&
      h % 1 < 0.17 &&
      this.lastCall !== call
    ) {
      this.lastCall = call
      this.once('azan', 0.075)
    }
  }
}
