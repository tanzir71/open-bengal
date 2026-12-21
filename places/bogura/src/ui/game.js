// Everything about this game that the kit needs.
import { C } from './pixel.js'
export const GAME = {
  name: 'Doi Pata',
  native: 'দই পাতা',
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map data: OpenStreetMap contributors',
  meters: [
    ['shoulder', C.mint],
    ['beej', C.paper],
  ], // your shoulders, and the strength of the beej
}
/** Taka sign. The pixel fonts do not have one, so it is drawn to match each type size. */
const T = {
  body: [8, 10, 2, ['##..', '..#.', '####', '..##', '..#.']],
  title: [12, 14, 2, ['##....', '..#...', '######', '..#..#', '..#..#', '..#.#.', '...#..']],
  head: [
    16,
    20,
    2,
    [
      '###.....',
      '...#....',
      '...#....',
      '########',
      '...#...#',
      '...#...#',
      '...#...#',
      '...#..#.',
      '....##..',
      '........',
    ],
  ],
}
export const tk = (size = 'title') => {
  const [w, h, u, g] = T[size]
  return `<svg data-name="Taka" aria-label="Tk" width="${w}" height="${h}" viewBox="0 0 ${w / u} ${h / u}" fill="currentColor" shape-rendering="crispEdges" style="display:block;flex:none"><path d="${g.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')}"/></svg>`
}
/** An amount of money: the sign and the number on one line. Bangladesh groups thousands like India: 1,24,500. */
export const money = (n, size = 'title', cls = '') =>
  `<span class="row ${cls}" data-name="Amount" style="gap:${{ body: 3, title: 4, head: 6 }[size]}px">${tk(size)}<span class="t-${size}">${typeof n === 'number' ? n.toLocaleString('en-IN') : n}</span></span>`
