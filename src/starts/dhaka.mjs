// From places/dhaka/src/main.ts start(), using the game's default winter shift at hospital 4.
import { newSession } from '../../places/dhaka/src/jobs/session'
import { newSeed } from '../../places/dhaka/src/jobs/rng'
import { hospitals } from '../../public/places/dhaka/world/places.json'

export default function start() {
  const park = 4
  return newSession({ seed: newSeed(), at: hospitals[park], season: 'winter' }, false, park)
}
