// From reference/ui/game.js
// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js'
export const GAME = {
  name: 'Madhumas',
  native: 'মধুমাস', // native: the name in its own script, or '' to leave it out
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map: OpenStreetMap and Overture Maps, ESA WorldCover, EC JRC/Google, Mapzen terrain',
  unit: 'km/h',
  meters: [
    ['food', '#EA8552'],
    ['fuel', C.mustard],
    ['hull', C.mint],
  ], // your strength, diesel, and the van
}
