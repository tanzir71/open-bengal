import type { Job, Stage } from '../jobs/run'
// Every word the jobs show. A Bangla file with the same keys can follow once a reader from Khulna has checked it.
const N: Record<string, string> = {
  lal_shak: 'red amaranth',
  dherosh: 'okra',
  begun: 'brinjal',
  tomato: 'tomatoes',
  lau: 'bottle gourds',
  kumra: 'pumpkins',
  shosha: 'cucumbers',
  korola: 'bitter gourd',
  puishak: 'puishak',
  mula: 'radish',
  shim: 'beans',
  egg_duck: 'duck eggs',
  egg_hen: 'hen eggs',
  dab: 'green coconuts',
  narkel: 'ripe coconuts',
  gur: 'patali gur',
  rui: 'rui',
  tilapia: 'tilapia',
  koi: 'koi',
  shing: 'shing',
  golda: 'golda',
}
export const goodsName = (k: string) => N[k] || k
const item = (i: { k: string; n: number; unit: string }) =>
  i.unit === 'kg' ? `${i.n} kg ${goodsName(i.k)}` : `${i.n} ${goodsName(i.k)}`
const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1))
export const TITLE: Record<string, string> = {
  haat: 'To the haat',
  van: 'Van load',
  dab: 'Coconuts',
  pond: 'Cast the net',
  hash: 'Ducks home',
  jonaki: 'Fireflies tonight',
  gachhi: 'Date palm sap',
  bandh: 'The bandh is broken',
  ber: 'Pull the seine',
}
export const TWIST: Record<string, string> = {
  haatday: 'Haat day',
  clean: 'Wants it unsprayed',
  rain: 'Rain',
  heat: 'Hot sun',
  fog: 'Fog',
  puncture: 'Weak tyre',
  traffic: 'Busy road',
  wind: 'Wind',
  wasps: 'Wasps in the crown',
  tall: 'Tall palms',
  hyacinth: 'Hyacinth',
  gasping: 'Fish at the surface',
  jumpers: 'Big rui',
  deep: 'Soft deep mud',
  jackal: 'A jackal about',
  dog: 'A dog that barks',
  road: 'Across the main road',
  moon: 'Full moon',
  bulb: 'A bright bulb nearby',
  cold: 'Cold night',
  springtide: 'Spring tide',
  night: 'At night',
  current: 'Strong current',
  second: 'A second crack',
}
export const jobTitle = (j: Job) => TITLE[j.type]
/** One line under the title. */
export function jobLine(j: Job) {
  const p = j.p
  switch (j.type) {
    case 'haat':
      return `${list(p.items.map(item))} for ${p.buyer} at ${p.at}`
    case 'van':
      return `${p.kg} kg of ${p.what} to ${p.to}`
    case 'dab':
      return `${p.dab} dab${p.narkel ? ` and ${p.narkel} narkel` : ''} from ${p.palms} palms at ${p.at}`
    case 'pond':
      return `${p.kg} kg from a pond at ${p.at}. Small ones go back`
    case 'hash':
      return `${p.n} ducks from the beel to their pen at ${p.at} before dark`
    case 'jonaki':
      return `${p.n} fireflies to a farmer's beds at ${p.at}`
    case 'gachhi':
      return `Pots on ${p.palms} date palms at ${p.at}, down before the sun`
    case 'bandh':
      return `Hold the breach at ${p.at} with ${p.crew} neighbours till the tide turns`
    case 'ber':
      return `${p.kg} kg with a crew of ${p.crew} at ${p.at}`
    default:
      return p.at
  }
}
/** What to do now: the job strip. */
export function stageText(s: Stage) {
  const p = s.p || {}
  switch (s.kind) {
    case 'drive':
      return `Ride the van to ${p.at}`
    case 'transfer':
      return `Bus to ${p.at}`
    case 'gather':
      return p.short
        ? `Harvest and load ${list(p.items.map(item))}`
        : `Load ${list(p.items.map(item))} on the van`
    case 'sell':
      return `Sell at ${p.at} haat`
    case 'load':
      return `Load ${p.kg} kg of ${p.what}`
    case 'unload':
      return `Unload at ${p.at}`
    case 'climb':
      return `Climb. ${p.dab} dab${p.narkel ? `, ${p.narkel} narkel` : ''}`
    case 'cast':
      return `Cast the net. ${p.kg} kg`
    case 'herd':
      return `Walk ${p.n} ducks home, slowly`
    case 'jonaki':
      return `Carry ${p.n} fireflies to the beds`
    case 'pots':
      return `Hang a pot on ${p.palms.length} palms`
    case 'sleep':
      return 'Sleep. The sap runs all night'
    case 'collect':
      return 'Take the pots down before the sun'
    case 'boil':
      return 'Boil the sap into gur'
    case 'board':
      return `Meet ${p.n} neighbours`
    case 'hold':
      return 'Sacks into the breach'
    case 'sweep':
      return 'Pull the net. Slow and even'
    case 'sort':
      return 'Keep the big ones. Small ones back'
    case 'deliver':
      return p.who === 'crew' ? 'Thank the crew' : `Hand over at ${p.at}`
    default:
      return p.at
  }
}
export const CHORE: Record<string, (c: { k: string; n?: number }) => string> = {
  eggs: (c) => `${c.n} eggs to collect`,
  harvest: (c) => `${c.n} beds ready`,
  water: (c) => `${c.n} beds dry`,
  aerate: () => 'Fish gasping. Beat the water',
  ducksOut: () => 'Let the ducks out',
  ducksIn: () => 'Call the ducks in',
  coop: () => 'Shut the coop',
  pots: (c) => `${c.n} pots of sap waiting`,
}
export const choreText = (c: { k: string; n?: number }) => CHORE[c.k](c)
