// Copied from places/sky/src/sim/waves.ts. Not changed.
export const WAVES = [
  // dirX, dirZ, length m, steepness share
  [0.86, 0.51, 46, 0.5],
  [0.62, 0.78, 27, 0.28],
  [0.98, -0.17, 15, 0.14],
  [0.3, 0.95, 8.5, 0.08],
]
export function wave(x: number, z: number, t: number, amp: number, out = [0, 0, 0]) {
  // returns [dx, y, dz]
  let X = 0,
    Y = 0,
    Z = 0
  for (const [dx, dz, L, a] of WAVES) {
    const k = (2 * Math.PI) / L,
      w = Math.sqrt(9.81 * k),
      p = k * (dx * x + dz * z) - w * t,
      A = amp * a
    X += dx * A * 0.7 * Math.cos(p)
    Z += dz * A * 0.7 * Math.cos(p)
    Y += A * Math.sin(p)
  }
  out[0] = X
  out[1] = Y
  out[2] = Z
  return out
}
const sample = [0, 0, 0]
export function heightAt(x: number, z: number, t: number, amp: number) {
  let px = x,
    pz = z,
    w
  for (let i = 0; i < 3; i++) {
    w = wave(px, pz, t, amp, sample)
    px = x - w[0]
    pz = z - w[2]
  }
  return wave(px, pz, t, amp, sample)[1]
}
