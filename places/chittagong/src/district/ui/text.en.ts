// Every line of job text. The game reads only this; text.bn.js follows once a reader from Chittagong has checked it.
const T = { gcb: 'GCB', cct: 'CCT', nct: 'NCT' }
export const TITLE: Record<string, (j: any) => string> = {
  lash: (j: any) => `Lash at ${j.p.berth}`,
  haul: (j: any) => `Haul from ${j.p.berth}`,
  sampan: (j: any) => `Sampan at ${j.stages[0].p.at}`,
  deliver: (j: any) => `Box to ${j.p.to}`,
  stack: (j: any) => `Yard crane, block ${j.p.block}`,
  rail: () => 'Load the Dhaka train',
  hook: (j: any) => `Crane at ${j.p.berth}`,
  lighter: (j: any) => `Lighter, ${j.p.cargo}`,
  turnround: (j: any) => `Turn round ${j.p.ship}`,
  signal: () => 'Secure the port for a cyclone',
}
export const LINE: Record<string, (j: any) => string> = {
  lash: (j: any) => `${j.p.ship}. Open the deck ahead of the crane`,
  haul: (j: any) => `${j.p.n} boxes to block ${j.p.block}`,
  sampan: (j: any) => `${j.p.trips} crossings, up to ${j.p.pax} aboard`,
  deliver: (j: any) => `${j.p.km} km by road. Reverse it in`,
  stack: () => 'Trailers in, trucks out. Dig as little as you can',
  rail: (j: any) => `${j.p.wagons} wagons. The train will not wait`,
  hook: (j: any) => `${j.p.n} moves with ${j.p.rig}`,
  lighter: (j: any) => `From ${j.p.from}. Home over the bars`,
  turnround: (j: any) => `In from ${j.p.from}. ${j.p.n} moves, then she sails`,
  signal: (j: any) => `${j.p.crew} of the dock crew with you`,
}
export const STAGE: Record<string, (j: any) => string> = {
  go: (s: any) =>
    s.p.berth ? `Go to ${s.p.berth}` : s.p.block ? `Go to block ${s.p.block}` : `Go to ${s.p.at}`,
  board: (s: any) =>
    ({
      gang: 'Meet the lashing gang',
      crew: 'Meet the dock crew',
      clerk: 'Pick up the tally clerk',
      sareng: 'Pick up the sareng',
    })[s.p.who as 'gang'] || 'Meet them',
  lash: (s: any) => (s.p.first ? 'Open the first bays' : 'Open the deck'),
  haul: (s: any) => `Under the crane, then block ${s.p.block}`,
  cross: (s: any) => `Take passengers across · ${s.p.trips} crossings`,
  gate: () => 'Stop at the gate',
  drive: (s: any) => `Drive to ${s.p.at}`,
  reverse: (s: any) => `Back it into slot ${s.p.slot}`,
  stack: (s: any) => (s.p.rail ? 'Load the wagons in order' : 'Work the block'),
  hook: (s: any) => `${s.p.n} moves`,
  transfer: (s: any) =>
    s.p.cut === 'bus' ? `The port bus to ${s.p.at}` : s.p.cut === 'tempo' ? `A tempo to ${s.p.at}` : s.p.cut,
  load: (s: any) => `Load ${s.p.cargo} evenly`,
  bar: () => 'Over the bars to Patenga',
  unload: () => 'Tie up at the pontoon',
  sail: () => 'Let her go on the high water',
  storm: (s: any) => `Signal ${s.p.signal}. Secure what you can`,
}
export const SLOT = ['Calm', 'Fair', 'Bold']
export const TWIST = {
  night: 'At night',
  rain: 'Rain',
  wind: 'Gusty wind',
  fog: 'Fog on the river',
  full: 'Yard full, five high',
  reefer: 'Reefers',
  hold: 'Customs holds',
  waterlog: 'Water on the road at high tide',
  checkpoint: 'Slow gate',
  rush: 'Early cut-off',
  short: 'Gang one short',
  springtide: 'Spring tide',
  wake: 'Lighters passing close',
}
