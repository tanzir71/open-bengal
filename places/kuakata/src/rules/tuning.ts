// Every number the rules use. Change it here, never in the logic. Nothing here has been playtested by a person.
// Units are real ones wherever the player sees them: litres, kilograms, taka, kilometres, hours.

/** One scale for everything, so a player can plan in their head: 1 game metre = 10 real metres, 1 real second = 1 game minute. A boat at 15 m/s shows 9 km/h, and 36 km at 9 km/h really takes 4 hours on the clock. */
export const SCALE = { realMPerM: 10, minPerS: 1, kmhPerMps: 0.6 }
export const DAY = 1440 // game minutes in a day, 24 minutes of play

export const START = {
  day: 0,
  minute: 330,
  money: 3000,
  dadon: 45000,
  boats: 3,
  diesel: 20,
  ice: 20,
  strength: 1,
  hull: 1,
}
export const BOAT = {
  row: 2,
  dodge: 9,
  cruise: 15,
  tankL: 40,
  canL: 10,
  cans: 2,
  holdKg: 240,
  literPerKm: 0.32,
  cruiseBurn: 1.15,
  lampLperH: 0.35,
  waveOkM: 1.1,
}
export const NEEDS = {
  strengthPerH: 0.032,
  strengthHaul: 0.05,
  strengthBail: 0.015,
  strengthRowPerH: 0.1,
  meal: 0.35,
  iceMeltPerH: 0.9,
  iceNeedPerKg: 0.12,
  hullWearPerKm: 0.0006,
}

/** What can be bought, and what each step costs. Each one changes what you can do, not only a number. */
export const GEAR = {
  net: {
    name: 'Net',
    steps: [
      { t: 'Old drift net, 90 m', m: 90, tk: 0 },
      { t: 'Drift net, 140 m', m: 140, tk: 14000 },
      { t: 'Long drift net, 200 m', m: 200, tk: 38000 },
      { t: 'Two nets, 2 x 200 m', m: 320, tk: 95000 },
    ],
  },
  lamp: {
    name: 'Lamp',
    steps: [
      { t: 'Hurricane lamp, 18 m', r: 18, pull: 1, tk: 0 },
      { t: 'Pressure lamp, 26 m', r: 26, pull: 1.5, tk: 6500 },
      { t: 'Solar LED bar, 36 m', r: 36, pull: 2.1, tk: 24000 },
    ],
  },
  engine: {
    name: 'Engine',
    steps: [
      { t: '16 hp diesel, hand crank', v: 1, flood: 1, tk: 0 },
      { t: '24 hp with a splash box', v: 1.12, flood: 0.5, tk: 42000 },
      { t: '32 hp, sealed', v: 1.25, flood: 0.2, tk: 110000 },
    ],
  },
  hull: {
    name: 'Hull',
    steps: [
      { t: 'Patched planks', guard: 1, tk: 0 },
      { t: 'New ribs and tar', guard: 0.75, tk: 28000 },
      { t: 'Garjan planks, raised bow', guard: 0.55, tk: 85000 },
    ],
  },
  hold: {
    name: 'Ice box',
    steps: [
      { t: 'Open hold, jute cover', melt: 1, kg: 240, tk: 0 },
      { t: 'Cork box', melt: 0.55, kg: 320, tk: 12000 },
      { t: 'Foam box', melt: 0.3, kg: 420, tk: 36000 },
    ],
  },
  radio: {
    name: 'Radio',
    steps: [
      { t: 'None. Read the sky', lead: 0, tk: 0 },
      { t: 'Transistor radio', lead: 1, tk: 2200 },
      { t: 'VHF set', lead: 1, call: 1, tk: 30000 },
    ],
  },
  camp: {
    name: 'Camp kit',
    steps: [
      { t: 'Tarpaulin and rope', rest: 0.8, tk: 0 },
      { t: 'Tarpaulin, stove, mosquito net', rest: 1, tk: 4800 },
    ],
  },
}
export const PRICES = {
  dieselTk: 135,
  keroseneTk: 155,
  icePerKg: 4,
  mealTk: 120,
  hullPer1pct: 90,
  towShare: 0.2,
  newBoat: 30000,
}

/** A year is 24 days, two to a month. Closed days are the real ones, rounded to half months. */
export const YEAR = { days: 24, start: { winter: 22, spring: 4, monsoon: 12, autumn: 19 } } // 0 = early January. So 22 = early December, 4 = early March, 12 = early July, 19 = late October
export const TIDE = { periodMin: 745, neapM: 0.7, springM: 1.25, shoreShift: 8, barShift: 24 }
export const MOON = { days: 8 } // full to full. Springs come every four days
export const STORM = {
  // chance a day brings one, how strong, how long in hours, and how much warning in hours
  winter: { p: 0.08, level: [1, 1], hours: [2, 4], lead: [5, 8] },
  spring: { p: 0.45, level: [1, 2], hours: [1, 3], lead: [3, 5] }, // kalbaishakhi: late afternoon, short, sharp
  monsoon: { p: 0.38, level: [1, 3], hours: [8, 20], lead: [6, 11] },
  autumn: { p: 0.26, level: [2, 4], hours: [10, 22], lead: [9, 15] },
  signal: [0, 0, 3, 4, 7],
  windKmh: [14, 38, 48, 60, 84],
  waveM: [0.35, 1.0, 1.6, 2.4, 3.4],
  maxLevelByDay: (d: number) => (d < 2 ? 1 : d < 6 ? 2 : d < 14 ? 3 : 4),
  restDays: 1,
}
export const SEA = {
  calm: { winter: 0.22, spring: 0.4, monsoon: 0.75, autumn: 0.5 },
  surfM: 46,
  offshoreGain: 0.35,
}
export const FISH = {
  cell: 260,
  windowMin: 373,
  perCell: 0.34,
  offshoreGain: 0.45,
  restDays: 3,
  kgBase: 62,
  soakMin: 60,
  soakFullMin: 180,
  lampFullMin: 70,
  netMRef: 140,
  spoilH: { iced: 60, bare: 9 },
}
export const MARKET = {
  swing: 0.22,
  glutPer100kg: 0.16,
  glutDays: 1.5,
  stormGain: 0.45,
  commission: 0.05,
  dadonCut: 0.12,
  dadonShare: 0.25,
  bids: 3,
}
export const HEAT = {
  at: (n: number) => Math.min(4.2, 1 + 0.8 * Math.log(1 + n / 4)),
  offers: [0.6, 0.95, 1.3],
  breatherEvery: 5,
  breather: 0.65,
  maxTwists: 2,
}
/** Hard floors. Whatever the heat says, a person must be able to do it. */
export const LIMITS = {
  slackMin: 1.35,
  slackMax: 2.1,
  maxTripKm: 150,
  minLegKm: 3,
  shelterKm: 27,
  stormLeadMinH: 3,
  rescueMaxH: 20,
  warnS: 3,
}
export const MEMORY = { types: 2, places: 5 }
export const PAY = { perKm: 34, perHour: 120, heatBonus: 0.22, round: 10, orderPremium: [1.18, 1.5] }
export const CAMP = { tideMarginM: 0.35, woodKg: 8, restPerH: 0.11, lateH: 20, wakeH: 5 }
export const SAVE = { key: 'kuakata', everyS: 20, keepRuns: 50, version: 1 }
export const MOTION = {
  reverse: 3,
  turn: [25, 65, 30],
  straight: 1.5,
  clear: 120,
  slip: 2.2,
  loadedSlip: 1.6,
  thrust: 1.8,
  coast: 4,
  draught: 0.5,
  fullDraught: 0.8,
  ground: 0.01,
}
export type Season = keyof typeof YEAR.start
export const NET = { gap: 1.9, pullS: 15, period: 4, strain: 0.34, release: 0.24 }
export const ROUGH = {
  interval: 7,
  jitter: 3,
  bail: 0.08,
  hand: 0.04,
  slam: 0.02,
  quarter: 0.06,
  beam: 0.14,
  surfPeriod: 38,
  breakS: 4,
  launch: 0.8,
  ignore: 0.25,
  flood: 0.1,
}
export const SAIL = {
  reach: 6,
  run: 4,
  trim: 15,
  noGo: 60,
  tear: 45,
  dry: 40,
  drift: 0.02,
  lampWait: 70,
  stakeWait: 745,
}
export const TRAFFIC = {
  radius: 175,
  lane: 245,
  spacing: 310,
  speed: 5,
  crash: 0.2,
  scrape: 0.03,
  clearance: 52,
}
export const WALK = { speed: 3.8, radius: 26, turn: 2.9, mend: 20, repair: 0.2, wood: 8 }
export const WORK = {
  load: 2,
  mooring: 85,
  search: 30,
  towSpeed: 0.6,
  towTurn: 0.65,
  smooth: 1.15,
  melt: 0.65,
}
