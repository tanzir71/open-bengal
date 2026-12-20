// From places/rivers/src/ui/fleet.ts prepare and src/main.ts launch. The game places the boat at the mooring.
import { newRun } from '../../places/rivers/src/jobs/run'
import { newSeed } from '../../places/rivers/src/jobs/rng'

export default function start() {
  return newRun({ seed: newSeed(), season: 'pre_monsoon', siteId: 0, majhi: 'majhi', gunfire: 'on' })
}
