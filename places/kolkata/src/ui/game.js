// Everything about this game that the kit needs.
import { C } from './pixel.js'
export const GAME = {
  name: 'Garam Tawa',
  native: 'গরম তাওয়া',
  mark: { text: 'tanziro.com', href: 'https://tanziro.com' }, // on every screen, always
  credit: 'Map data: OpenStreetMap contributors',
  meters: [
    ['fuel', C.mustard],
    ['legs', C.mint],
  ], // gas in the cylinder, and your own legs
}
/** Rupee sign. The pixel fonts do not have one, so it is drawn to match each type size. */
const R = {
  body: [8, 10, 2, ['####', '..#.', '####', '.#..', '..##']],
  title: [12, 14, 2, ['######', '...#..', '######', '...#..', '..#...', '...#..', '....##']],
  head: [
    16,
    20,
    2,
    [
      '########',
      '########',
      '....##..',
      '########',
      '########',
      '....##..',
      '..###...',
      '..##....',
      '...###..',
      '.....##.',
    ],
  ],
}
export const rs = (size = 'title') => {
  const [w, h, u, g] = R[size]
  return `<svg data-name="Rupee" aria-label="Rs" width="${w}" height="${h}" viewBox="0 0 ${w / u} ${h / u}" fill="currentColor" shape-rendering="crispEdges" style="display:block;flex:none"><path d="${g.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')}"/></svg>`
}
/** An amount of money: the sign and the number on one line. */
export const money = (n, size = 'title', cls = '') =>
  `<span class="row ${cls}" data-name="Amount" style="gap:${{ body: 3, title: 4, head: 6 }[size]}px">${rs(size)}<span class="t-${size}">${typeof n === 'number' ? n.toLocaleString('en-IN') : n}</span></span>`
