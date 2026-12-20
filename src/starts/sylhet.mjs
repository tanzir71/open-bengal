// From places/sylhet/src/main.ts begin. Only a first-ever visit has no saved cards.
import { newRun } from '../../places/sylhet/src/jobs/run'
import { newSeed } from '../../places/sylhet/src/jobs/rng'

export default function start() {
  return newRun({ seed: newSeed(), season: 'spring', who: 'woman', cards: [] })
}
