// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js'
export const GAME = {
  name: 'Kuakata',
  native: 'কুয়াকাটা', // native: the name in its own script, or '' to leave it out
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Coast: Bangladesh Bureau of Statistics and OCHA, via geoBoundaries, CC BY 3.0 IGO',
  unit: 'km/h',
  meters: [
    ['fuel', C.mustard],
    ['hull', C.mint],
    ['human', C.orange],
    ['ice', C.sky],
  ], // diesel, hull, strength, ice: [icon, colour]
}
