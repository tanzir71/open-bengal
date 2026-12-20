// From places/kolkata/src/sim/game.ts morning(). resume() supplies the remaining default fields.
import { newRun } from '../../places/kolkata/src/jobs/run'
import { makePlans } from '../../places/kolkata/src/jobs/generator'
import { newSeed } from '../../places/kolkata/src/jobs/rng'
import { T } from '../../places/kolkata/src/tuning'
import city from '../../public/places/kolkata/world/city.json'

// Fetch the map and model index together, ahead of View.init's dependent requests.
export const preload = ['world/city.json', 'world/road.png', 'world/kind.png', 'world/lots.bin', 'models/manifest.json']

export default function start() {
  const home = T.homeId
  const run = newRun({ seed: newSeed(), season: 'winter', home, homeDistrict: city.pitches[home].district })
  return { run, ...makePlans(city, run), chosen: home, destination: home, screen: 'board', open: false }
}
