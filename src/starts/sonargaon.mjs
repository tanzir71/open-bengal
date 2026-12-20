// From places/sonargaon/src/main.ts begin. The game supplies the starting thread when it enters town.
import { newRun } from '../../places/sonargaon/src/jobs/run'
import { newSeed } from '../../places/sonargaon/src/jobs/rng'

export default function start() {
  return newRun({ seed: newSeed() })
}
