// The bhar on your shoulder. Two trays of pots swing on ropes from the ends of a pole: walk smooth and they ride, jolt them and a pot jumps out.
// Pure: no drawing, no clock. The game calls step() at its fixed 60 Hz with what the walker did.
import { BHAR, SIZE } from '../tuning'
/** front, back: lists of pots, each { size, kind, state }. A hari weighs 1.8 sora, a cup 0.22. */
export type Pot = {
  size: keyof typeof SIZE
  kind: 'lal' | 'shada' | 'tok'
  state: string
  tied?: boolean
  age?: number
  bitter?: boolean
  sweetH?: number
  serial?: number
}
export type Bhar = ReturnType<typeof newBhar>
export type Bump = keyof typeof BHAR.bump
export const newBhar = (front: Pot[] = [], back: Pot[] = []) => ({
  front,
  back,
  a: 0,
  v: 0,
  peak: 0,
  lost: [] as Pot[],
})
export const load = (side: Pot[]) => side.reduce((n, p) => n + SIZE[p.size].sora, 0)
/** Positive means the front tray is heavier. The swing leans that way and grows faster. */
export const imbalance = (b: Bhar) => load(b.front) - load(b.back)
/** One fixed step. speed m/s, accel m/s², turn rad/s, lean: Shift held, steady: Space held, bump: 'pothole' | 'breaker' | 'jostle' | null.
 * Returns { lost: pot or null, clean: true when a bump was ridden out calmly }. */
export function step(
  b: Bhar,
  dt: number,
  { speed = 0, accel = 0, turn = 0, lean = false, steady = false, bump = null as null | Bump } = {},
) {
  const drive =
    (accel * BHAR.accel * (lean ? 1.4 : 1) +
      Math.abs(turn) * BHAR.turn * Math.min(1, speed / BHAR.mps) * 0.4) *
      BHAR.k +
    imbalance(b) * BHAR.imbalance * BHAR.k * Math.min(1, speed / BHAR.mps)
  if (bump) b.v += (BHAR.bump[bump] || 0.2) * (lean ? 1.3 : 1) * (b.v >= 0 ? 1 : -1) * BHAR.k * 0.5
  const c = steady ? BHAR.steadyDamp : BHAR.damp
  b.v += (-BHAR.k * b.a - c * b.v + drive) * dt
  b.a += b.v * dt
  b.peak = Math.max(b.peak * 0.995, Math.abs(b.a))
  let lost = null
  if (Math.abs(b.a) > BHAR.limit) {
    const side = b.a > 0 ? b.front : b.back,
      i = side.length - 1
    if (i >= 0) {
      lost = side.splice(i, 1)[0]
      b.lost.push(lost)
    }
    b.a = Math.sign(b.a) * BHAR.limit * 0.6
    b.v *= -0.4
  }
  return { lost, clean: !!bump && Math.abs(b.a) < BHAR.cleanBelow }
}
/** Walking speed for the moment: leaning in is faster, holding steady slower. Tired shoulders take a fifth off. */
export const pace = ({ lean, steady, tired }: { lean: boolean; steady: boolean; tired: boolean }) =>
  (steady ? BHAR.mps * BHAR.steady : lean ? BHAR.lean : BHAR.mps) * (tired ? 0.8 : 1)
/** Move one pot across to even the trays. Takes a second, standing still. */
export function shift(b: Bhar) {
  const d = imbalance(b)
  if (Math.abs(d) < 1) return false
  const [from, to] = d > 0 ? [b.front, b.back] : [b.back, b.front]
  to.push(from.pop()!)
  return true
}
/** Load pots into the two trays, heavy ones low and the two sides even. Up to 12 places a side. */
export function pack(pots: Pot[]) {
  const b = newBhar(),
    sorted = [...pots].sort((x, y) => SIZE[y.size].sora - SIZE[x.size].sora),
    left = []
  for (const p of sorted) {
    const side = load(b.front) <= load(b.back) ? b.front : b.back,
      other = side === b.front ? b.back : b.front
    if (side.length < BHAR.perSide) side.push(p)
    else if (other.length < BHAR.perSide) other.push(p)
    else left.push(p)
  }
  return { bhar: b, left }
}
