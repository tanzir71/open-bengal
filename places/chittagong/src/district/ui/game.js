// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js'
export const GAME = {
  name: 'High Water',
  native: 'জোয়ার', // native: the name in its own script, or '' to leave it out
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map: OpenStreetMap and Overture Maps, ESA WorldCover, EC JRC/Google, Mapzen terrain',
  unit: 'km/h',
  meters: [
    ['food', '#EA8552'],
    ['fuel', C.mustard],
  ], // your energy, and diesel in the bike or truck you are in
}
