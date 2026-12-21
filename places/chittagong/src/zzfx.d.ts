declare module 'zzfx' {
  export const ZZFX: { audioContext: AudioContext; play: (...params: number[]) => AudioBufferSourceNode }
}
