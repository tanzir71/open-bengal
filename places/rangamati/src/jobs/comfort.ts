// How the people in the back feel. One number from 0 to 1. Smooth driving brings it up slowly, rough driving takes it down fast. It sets the tip. Pure.
import { COMFORT as K, PAY } from '../tuning'
/** brake, turn: how hard, in g. bump: 1 for a pothole or a wave taken at speed. load .5 for an easy rider, 1.6 for a patient. */
export const ride = (c: number, dt: number, { brake = 0, turn = 0, bump = 0, honk = 0, load = 1 } = {}) =>
  Math.min(
    1,
    Math.max(
      0,
      c +
        dt * K.calm * (brake < 0.12 && turn < 0.18 ? 1 : 0) -
        load *
          (Math.max(0, brake - 0.28) * K.brake * dt * 10 +
            Math.max(0, turn - 0.32) * K.turn * dt * 10 +
            bump * K.bump +
            honk * K.honk),
    ),
  )
export const tip = (pay: number, c: number) =>
  Math.round((pay * PAY.tip * Math.max(0, (c - 0.4) / 0.6)) / 5) * 5
export const face = (c: number) => (c > 0.75 ? 'happy' : c > 0.45 ? 'fine' : c > 0.2 ? 'uneasy' : 'angry')
