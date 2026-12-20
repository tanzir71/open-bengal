// The words on an offer. One short title, one line. Keep them this short: the card does not grow.
import type { Job } from '../jobs/types'
const km = (j: Job) => `${j.km < 10 ? j.km.toFixed(1) : Math.round(j.km)} km`,
  n: Record<number, string> = {
    1: 'One visitor',
    2: 'Two visitors',
    3: 'Three visitors',
    4: 'Four visitors',
    5: 'Five visitors',
    6: 'Six visitors',
  }
const T: Record<string, (j: Job, p: Job['p']) => [string, string]> = {
  fare: (j, p) => [`${p.who[0].toUpperCase() + p.who.slice(1)} to ${p.to}`, km(j)],
  shared: (j, p) => [`Shared ride to ${p.to}`, `${km(j)}, ${p.stops} stops, ${j.people} seats`],
  ferry: (j, p) => [`${p.n} people to ${p.to}`, p.stranded ? `${km(j)}. The launch is not running` : km(j)],
  cargo: (j, p) => [`${p.what[0].toUpperCase() + p.what.slice(1)} to ${p.to}`, `${p.kg} kg, ${km(j)}`],
  tour: (j, p) => [
    p.spots.length > 1 ? `${n[p.n]}, ${p.spots.length} places` : `Visitors to ${p.spots[0]}`,
    p.spots.length > 1 ? `${km(j)}. ${p.spots[0]} first` : `${j.people} people, ${km(j)} there and back`,
  ],
  clinic: (j, p) => [`Patient to ${p.to}`, `${km(j)}. Fast, but no bumps`],
  fuelrun: (j, p) => [`${p.cans} cans to ${p.to}`, `${km(j)}. Opens fuel there for 3 days`],
  tow: (j, p) => [`Boat adrift near ${p.at}`, `${p.n} aboard, no diesel. Find it, tow it`],
  fry: (j, p) => [`Baby fish to ${p.at}`, `${km(j)}. Keep the tanks cool`],
  haul: (j, p) => [`Night net at ${p.at}`, `${p.kg} kg before dawn. Half is yours`],
  overnight: (j, p) => [`Night camp at ${p.at}`, `${n[p.n]}, ${km(j)}. Fire, food, sunrise`],
}
export const offerText = (j: Job) => {
  const [title, line] = T[j.type](j, j.p)
  return { title, line }
}
export const TWIST: Record<string, string> = {
  fog: 'Fog',
  squall: 'Squall coming',
  mudslip: 'Mud on the road',
  elephants: 'Elephants about',
  hyacinth: 'Water hyacinth',
  shoals: 'Shoals',
  nets: 'Nets out',
  market: 'Market day',
  carsick: 'One gets carsick',
  nofuel: 'No diesel on the way',
}
export const STAGE: Record<string, string> = {
  board: 'Pick up',
  load: 'Load',
  reach: 'Stop at',
  view: 'Photos at',
  swap: 'Change at',
  fish: 'Fish at',
  camp: 'Camp at',
  find: 'Look near',
  tow: 'Tow from',
  release: 'Let go at',
  deliver: 'Take to',
}
