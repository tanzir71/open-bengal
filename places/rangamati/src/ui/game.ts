// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel'
export const GAME = {
  name: 'Rangamati',
  native: 'রাঙ্গামাটি',
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map data by OpenStreetMap contributors, EC JRC/Google, ESA WorldCover and Mapzen',
  unit: 'km/h',
  // [icon, colour]. The boat, the CNG and the camp each have three.
  meters: [
    ['fuel', C.lamp],
    ['smile', C.go],
    ['hull', C.sky],
  ],
  road: [
    ['fuel', C.lamp],
    ['smile', C.go],
    ['cng', C.sky],
  ],
  camp: [
    ['fire', '#F08A3C'],
    ['food', C.lamp],
    ['moon', C.sky],
  ],
}
