// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js'
export const GAME = {
  name: 'Jonaki',
  native: 'জোনাকি', // native: the name in its own script, or '' to leave it out
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map: OpenStreetMap and Overture Maps, ESA WorldCover, EC JRC/Google',
  unit: 'km/h',
  meters: [
    ['food', '#EA8552'],
    ['water', C.sky],
    ['hull', C.mint],
  ], // energy, water in hand, and the van
  firefly: '#E6F07A', // the one colour the night gets
}
