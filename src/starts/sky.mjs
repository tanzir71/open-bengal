// From places/sky/src/main.ts start and ui/screens.ts setup, using the default front and season.
import { newSeed } from '../../places/sky/src/dispatch/rng'
import { fresh } from '../../places/sky/src/sim/run'
import { fronts } from '../../places/sky/src/world/world'

export default function start() {
  return fresh(
    fronts.find((front) => front.key === 'chengi'),
    newSeed(),
    'autumn',
  )
}
