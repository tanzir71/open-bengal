import type { Job, Stage } from '../jobs/run'
// English strings for jobs. Keep strings here, not in the generator, so a Bangla reader can add text.bn.js with the same keys.
const km = (m: number) => Math.round(m / 100) + ' km'
const CARGO: Record<string, string> = {
  rice: 'rice',
  jute: 'jute bales',
  cement: 'cement',
  bricks: 'bricks',
  guava: 'guava',
  timber: 'timber',
  salt: 'salt',
  sand: 'sand',
  furniture: 'furniture',
  books: 'school books',
}
const STRANDED: Record<string, string> = {
  engine: 'engine dead',
  capsized: 'capsized',
  leaking: 'taking on water',
  rudder: 'rudder gone',
  cargo_ship: 'cargo ship sinking',
}
export const MODS: Record<string, string> = {
  night: 'Night',
  fog: 'Fog',
  squall: 'Squalls',
  strong_current: 'Strong current',
  hyacinth: 'Water hyacinth',
  heavy_traffic: 'Heavy traffic',
  net_season: 'Nets out',
  low_water: 'Low water',
  patrol_alert: 'Border patrol alert',
  split_hostages: 'Held in two camps',
  decoy_camp: 'One camp is empty',
  gang_boats: 'Gang boats out',
  wounded: 'Someone is hurt, sail gently',
  storm_rising: 'Storm rising',
  dark_soon: 'Dark soon',
  second_raft: 'Two rafts',
  short_fuel: 'No diesel on the way',
  rough_engine: 'Engine coughs',
}
export function jobTitle(j: Job) {
  const p = j.p
  switch (j.type) {
    case 'passengers':
      return `Passengers to ${p.to}`
    case 'cargo':
      return `${CARGO[String(p.cargo)][0].toUpperCase()}${CARGO[String(p.cargo)].slice(1)} to ${p.to}`
    case 'relief':
      return `Relief boat, ${p.stops} stops`
    case 'patient':
      return `${p.night ? 'Night patient' : 'Patient'} to ${p.to}`
    case 'fish_run':
      return `Fresh hilsa to ${p.to}`
    case 'tow':
      return `Tow a broken-down boat to ${p.to}`
    case 'race':
      return `Nouka baich at ${p.at}`
    case 'hostage_rescue':
      return `Bring back ${p.hostages} hostages, ${p.stretch}`
    case 'sea_rescue':
      return `${p.crew} crew stranded, ${p.where}`
    default:
      return j.type
  }
}
export function jobLine(j: Job) {
  const p = j.p,
    d = km(j.totalM)
  switch (j.type) {
    case 'passengers':
      return `${p.people} people, ${d}.`
    case 'cargo':
      return `${p.load}, ${d}. The boat sits lower and turns slower.`
    case 'relief':
      return `Rice, water and medicine, ${d} in all.`
    case 'patient':
      return `${p.people} aboard, ${d}. Rough handling costs time.`
    case 'fish_run':
      return `${d} before the ice melts.`
    case 'tow':
      return `${d}. Slow and heavy on the way back.`
    case 'race':
      return `${p.gates} gates against ${p.rivals} crews.`
    case 'hostage_rescue':
      return `Collect ${p.soldiers} soldiers at ${p.musters} ${Number(p.musters) > 1 ? 'ghats' : 'ghat'}, then ${d}. A river gang holds them.`
    case 'sea_rescue':
      return `${STRANDED[String(p.cause)]}, ${d} there and back, waves to ${Number(p.waveM).toFixed(1)} m.`
    default:
      return d
  }
}
export function stageText(s: Stage) {
  const p = s.p
  switch (s.kind) {
    case 'transfer':
      return `The ferry carries you and your boat to ${p.at}`
    case 'board':
      return p.who === 'soldiers'
        ? `Pick up ${p.n} soldiers at ${p.at}`
        : `Pick up ${p.n} ${p.n === 1 ? 'person' : 'people'} at ${p.at}`
    case 'load':
      return `Load at ${p.at}`
    case 'reach':
      return `Reach ${p.at}`
    case 'hold':
      return p.n ? `Hold within 4 m · ${p.n} to rescue` : 'Search the empty jetty'
    case 'escape':
      return 'Get 420 m clear of camp'
    case 'search':
      return 'Follow the flares'
    case 'alongside':
      return `Come alongside, ${p.n} crew`
    case 'attach':
      return 'Take the line'
    case 'gates':
      return `${p.n} gates`
    case 'deliver':
      return `Bring them in to ${p.at}`
    default:
      return s.kind
  }
}
