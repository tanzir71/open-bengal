// From places/rangamati/src/game.ts start(), before the game places the CNG at its stand.
import { newRun } from '../../places/rangamati/src/jobs/run'
import { newSeed } from '../../places/rangamati/src/jobs/rng'

export default function start() {
  return newRun({ seed: newSeed(), siteId: 9 })
}
