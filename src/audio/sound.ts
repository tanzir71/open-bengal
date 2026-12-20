// From places/rivers/src/audio/sound.ts. Reuse the same decoded clips and crossfade on the road.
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
      p = fetch('./places/rivers/audio/' + name + '.mp3')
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
  horn(ok:boolean){
    if(this.context?.state==='running')this.once('horn',ok?.14:.3)
  }
}
