// Copied from reference/ui/game.js, unchanged.
// Everything about one game that the kit needs. Change this file, not parts.js.
import { C } from './pixel.js';
export const GAME = {
  name: 'Open Bengal', native: 'মুক্ত বাংলা',
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' },
  credit: 'Map data © OpenStreetMap contributors. Water: EC JRC/Google. Ground: ESA WorldCover',
  unit: 'km/h',
  meters: [['food', '#EA8552'], ['water', C.sky], ['bed', C.mint]],
};

