// The whole run, as plain data. Pure: no page, no Three.js, no Math.random, no Date. Everything that matters is in here,
// so it can be saved at any moment, picked up again, and read by Open Bengal.
import { makeRng } from './rng'

export const newRun = (seed: string, who: 'm' | 'f') => ({
  version: 1,
  seed,
  /** The player: a man or a woman. Open Bengal sets this to the person the whole life is about */
  who,
  /** Minutes since the first midnight */
  t: 6 * 60,
  /** The one pocket. Open Bengal moves your purse in and out of it */
  money: 200,
  /** Metres from this map's 0, 0. x east, z south */
  pose: { x: 0, z: 0, yaw: 0, speed: 0 },
  found: 0,
})
export type Run = ReturnType<typeof newRun>

export const PLAY = { runMps: 6, turnPerS: 3.2, reachM: 2, payTk: 5, minPerS: 1 }
/** Where the next thing to find is. Same seed, same place, so it is never stored */
export function next(r: Run) {
  const rng = makeRng(`${r.seed}:${r.found}`)
  return { x: rng.range(-28, 28), z: rng.range(-28, 28) }
}
export function step(r: Run, dt: number, turn: number, go: number) {
  r.t += dt * PLAY.minPerS
  r.pose.yaw -= turn * PLAY.turnPerS * dt
  r.pose.speed += (go * PLAY.runMps - r.pose.speed) * Math.min(1, dt * 8)
  r.pose.x = Math.max(-32, Math.min(32, r.pose.x + Math.sin(r.pose.yaw) * r.pose.speed * dt))
  r.pose.z = Math.max(-32, Math.min(32, r.pose.z + Math.cos(r.pose.yaw) * r.pose.speed * dt))
  const n = next(r)
  if (Math.hypot(n.x - r.pose.x, n.z - r.pose.z) < PLAY.reachM) (r.found++, (r.money += PLAY.payTk))
}
