// Everything about this game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js'
export const GAME = {
  name: 'Tana Poren',
  native: 'টানাপোড়েন',
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map data from OpenStreetMap contributors',
  unit: 'm of thread',
  meters: [
    ['spool', C.mustard],
    ['sun', C.sky],
    ['food', '#DE8A5E'],
  ], // thread left, daylight left, food
  stops: [
    ['1412', "The sultan's port"],
    ['1586', "Isa Khan's town"],
    ['1905', 'The cloth lane'],
    ['1978', 'The new highway'],
    ['2026', 'Home'],
    ['2071', 'The hundredth year'],
  ],
}
