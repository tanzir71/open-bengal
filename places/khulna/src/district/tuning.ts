// Every number the game rules use. Change it here, never in the logic. Nothing here has been playtested by a person.
// Time: one game minute is one real second, so a game day is 24 real minutes and a game hour is one real minute.
export const START = { money: 800, lives: 3, home: 'sahas', ducks: 8, hens: 6 }
export const CLOCK = {
  startMin: 6 * 60,
  daysPerSeason: 6,
  week: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  sun: { winter: [400, 1040], spring: [355, 1100], monsoon: [320, 1125], autumn: [345, 1060] }, // sunrise and sunset, minutes after midnight, Khulna
  sleepFrom: 21 * 60,
  wakeAt: 'sunrise',
}
export const YEAR = { order: ['winter', 'spring', 'monsoon', 'autumn'] } // the same four names every game-stack region uses
export const HEAT = {
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)), // 1.0, 2.3 by job 10, 3.1 by job 30
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15],
  maxTwists: 3,
}
/** Hard floors. Whatever the heat says, a person must be able to do it. */
export const LIMITS = {
  slackMin: 1.3,
  slackMax: 2.0,
  warnS: 3,
  maxJobS: 12 * 60,
  maxDriveM: 2200,
  minLegM: 400,
  crewMax: 8,
}
/** Average metres per second with stops and turns. van: pedal van, motor: a nosimon once you own one. */
export const PACE = { van: 5.2, motor: 9, walk: 2.4, boat: 3.4, dwellS: 12, transferS: 10 }
export const MEMORY = { types: 2, sites: 5, areas: 3 }
export const SCORE = {
  perMinute: 70,
  heatBonus: 0.22,
  near: [40, 100],
  streakCap: 3,
  streakJob: 0.1,
  streakNear: 0.01,
  failPenalty: 0.3,
  card: 500,
  perFirefly: 6,
  perSack: 4,
  perKg: 10,
  perPiece: 3,
}
export const PAY = { perMinute: 55, heatBonus: 0.25, round: 10, bigX: 1.5 }

/** Prices in taka at a haat. Per kg unless unit says piece or litre. From Dumuria, Chuknagar and Khulna market reports 2024 to 2026; see research. */
export const PRICE: Record<string, number> = {
  haatDay: 1.15,
  clean: 1.2, // haat day lifts prices; unsprayed produce pays more where a buyer asks for it
  lal_shak: 30,
  dherosh: 40,
  begun: 40,
  tomato: 60,
  lau: 40,
  kumra: 50,
  shosha: 45,
  korola: 40,
  puishak: 30,
  mula: 15,
  shim: 30,
  egg_duck: 15,
  egg_hen: 16,
  duck: 450,
  hen: 400,
  duckling: 55,
  chick: 40,
  rui: 300,
  tilapia: 180,
  koi: 350,
  shing: 450,
  golda: 900,
  pona: 2,
  pl: 3, // pona: one carp fingerling, pl: one golda post-larva
  dab: 70,
  narkel: 60,
  gur: 350,
  rosh: 120,
  kura: 40,
  khoil: 55,
  bish: 40,
} // bish: enough pesticide for one bed   // kura: rice bran, khoil: oil cake, bish: one pack of pesticide

/** Crops. days: game days from sowing to the first pick. window: days a pick stays tender, after that it is overgrown and pays a third.
 *  picks: how many times a bed gives. per: what one pick gives. salt: what the plant takes before it suffers (0 to 1). macha: grows on a trellis */
export const CROPS: Record<
  string,
  {
    seasons: string[]
    days: number
    window: number
    picks: number
    per: number
    unit: string
    salt: number
    macha?: boolean
  }
> = {
  lal_shak: {
    seasons: ['winter', 'spring', 'autumn'],
    days: 3,
    window: 1.5,
    picks: 1,
    per: 4,
    unit: 'kg',
    salt: 0.5,
  },
  dherosh: { seasons: ['spring', 'monsoon'], days: 4, window: 1, picks: 4, per: 1.2, unit: 'kg', salt: 0.4 },
  begun: { seasons: ['winter', 'autumn'], days: 5, window: 1.5, picks: 4, per: 1.5, unit: 'kg', salt: 0.35 },
  tomato: { seasons: ['winter'], days: 6, window: 1, picks: 3, per: 2.5, unit: 'kg', salt: 0.4 },
  lau: {
    seasons: ['spring', 'monsoon', 'autumn'],
    days: 6,
    window: 1,
    picks: 4,
    per: 2,
    unit: 'piece',
    salt: 0.3,
    macha: true,
  },
  kumra: { seasons: ['spring'], days: 7, window: 3, picks: 1, per: 3, unit: 'piece', salt: 0.55 },
  shosha: {
    seasons: ['spring', 'monsoon'],
    days: 4,
    window: 0.8,
    picks: 3,
    per: 1.5,
    unit: 'kg',
    salt: 0.35,
  },
  korola: { seasons: ['monsoon'], days: 5, window: 1, picks: 4, per: 1, unit: 'kg', salt: 0.35, macha: true },
  puishak: { seasons: ['monsoon'], days: 3, window: 2, picks: 3, per: 2, unit: 'kg', salt: 0.45 },
  mula: { seasons: ['winter', 'autumn'], days: 4, window: 2, picks: 1, per: 6, unit: 'kg', salt: 0.5 },
  shim: { seasons: ['winter'], days: 5, window: 1, picks: 4, per: 1, unit: 'kg', salt: 0.35, macha: true },
}
export const SEED = { price: 20, overgrownPays: 0.33 }
/** The beds. water and salt run 0 to 1. need: water a bed drinks a day. rain: monsoon days fill every bed and wash salt away. */
export const BED = {
  need: { winter: 0.45, spring: 0.9, monsoon: 0, autumn: 0.3 },
  dryStops: 0.2,
  dryDaysKill: 1.5,
  kolshiL: 15,
  perKolshi: 0.5,
  saltCanal: { winter: 0.05, spring: 0.16, monsoon: 0, autumn: 0.03 },
  saltPond: 0.08,
  rainWash: 0.3,
  overSaltKill: 0.3,
  weeds: 0.12,
  weedSlow: 0.5,
  snailHeal: 0.6,
  snail: { winter: 0.04, spring: 0.18, monsoon: 0.45, autumn: 0.22 },
  protect: { jonaki: 0.85, ducks: 0.6, spray: 1 },
  trample: 0.3,
  sprayDays: 3,
}
/** Fireflies on your own land, by patch. Adults tonight = peak x season x health x size. Larvae from released fireflies guard the nearest beds for days. */
export const FIREFLY = {
  season: { winter: 0.08, spring: 0.55, monsoon: 1, autumn: 0.45 },
  peakPerM2: 0.1,
  healthStart: 0.45,
  releaseHealth: 1 / 200,
  sprayHits: 0.3,
  sprayM: 20,
  lightM: 15,
  lightCuts: 0.5,
  larvaPerFirefly: 1 / 6,
  larvaDecay: 0.06,
  bedM: 12,
  fromDusk: 20,
  peakAfter: 90,
  lastsMin: 270,
}
/** The night walk. Seconds are real seconds. */
export const NIGHT = {
  maxHomeLit: 12,
  spillWarningS: 4,
  reachM: 1.3,
  sweepS: 0.3,
  perSweep: 3,
  litCatch: 0.8,
  afterglowS: 0.35,
  afterCatch: 0.5,
  calmMs: 1.3,
  spookM: 4,
  darkS: 5,
  lampM: 7,
  jar: 16,
  tiredS: 90,
  slipS: 150,
  releaseM: 3,
  cardStillS: 3,
  cardM: 10,
  cardFlashes: 12,
  sessionS: 300,
}
export const PATTERNS = {
  single: [[0, 0.45]],
  double: [
    [0, 0.22],
    [0.42, 0.22],
  ],
  triple: [
    [0, 0.16],
    [0.3, 0.16],
    [0.6, 0.16],
  ],
  slow: [[0, 1.1]],
  flicker: [
    [0, 0.08],
    [0.15, 0.08],
    [0.3, 0.08],
    [0.45, 0.08],
  ],
  wave: [[0, 0.5]],
  ember: [[0, 3]],
  tree: [[0, 0.3]],
}
/** Ducks and hens. Rates are per bird per game day. */
export const FOWL = {
  duckEggs: 0.48,
  henEggs: 0.35,
  jackal: 0.12,
  civet: 0.25,
  kitePerHour: 0.05,
  shooM: 25,
  broodAfter: 8,
  hatchDays: 3,
  chicks: 8,
  layAge: 12,
  feedKgDay: 0.12,
  hungryEggs: 0.5,
}
/** The pond. Growth is per game day. Oxygen crashes at dawn after hot nights when the pond is full of fish. */
export const POND = {
  grow: { winter: 0.02, spring: 0.05, monsoon: 0.07, autumn: 0.05 },
  feedGrow: 0.6,
  gasp: 0.15,
  gaspKg: 120,
  gaspMin: 120,
  gaspLoss: 0.1,
  dry: { winter: 0.002, spring: 0.006, monsoon: -0.2, autumn: 0.001 },
  lowLevel: 0.25,
  perKolshi: 0.0006,
  keepKg: 0.5,
  poisonDays: 3,
}
export const FISH: Record<string, { kg: number[]; share: number }> = {
  rui: { kg: [0.05, 2], share: 0.35 },
  tilapia: { kg: [0.02, 0.4], share: 0.3 },
  koi: { kg: [0.01, 0.15], share: 0.2 },
  shing: { kg: [0.01, 0.12], share: 0.15 },
}
/** Palms. A coconut month is two game days. Ages are in days. */
export const PALM = {
  newEvery: 2,
  dab: [14, 17],
  narkel: [22, 25],
  falls: 26,
  heightM: [9, 14],
  dates: { lPerHour: 0.4, soursPerHour: 0.25, litresPerKgGur: 8, boilMin: 120 },
}
/** The skills. climb: the trunk sways, grip on the lean. cast: release the net near the top of the swing. herd: walk slowly in front. */
export const SKILL = {
  climb: {
    swayS: 1.6,
    windowS: 0.28,
    upM: 0.45,
    slipM: 0.6,
    lowerS: 3,
    dropS: 0.5,
    crackHard: 0.35,
    crackSoft: 0.05,
  },
  cast: {
    visibleS: 1.2,
    swingHz: 1.2,
    best: 0.82,
    spread: 2.2,
    minOpen: 0.25,
    netR: [3, 3.6, 4.2],
    reachM: [3, 8],
  },
  herd: { followM: 6, loseM: 10, walkMs: 1.6, scatterS: 4, jackalAfterDusk: 30 },
}
/** The bandh. Tide in metres above the field. A sack closes 0.1 square metres of the breach. */
export const BANDH = {
  crestM: 3.4,
  tide: [1.6, 3.0],
  springTide: 0.35,
  area: [8, 14],
  depthM: 2,
  sack: 0.1,
  fillS: 2.5,
  placeS: 1,
  carryMs: 1.2,
  chainMs: 1.5,
  crewFillS: 9,
  flowK: 0.55,
  erodeK: 0.012,
  polderM3: 3400,
  win: 0.7,
  good: 0.9,
  ducks: 8,
  fryS: 6,
  holdS: [210, 300],
}
/** The seine net. */
export const BER = {
  slackM: [1, 6],
  paceMs: 1.2,
  jumpPerS: 0.006,
  liftS: 2,
  keepKg: 0.5,
  sortS: 40,
  sweepS: [100, 160],
}
/** Needs run from 1 to 0. */
export const CARE = {
  energyMin: 16 * 60,
  low: 0.2,
  meal: 60,
  mealEnergy: 1,
  cha: 15,
  chaEnergy: 0.25,
  eatEnergy: { egg_duck: 0.08, egg_hen: 0.08, fish: 0.3, veg: 0.12 },
  vanHits: 8,
  repair: 250,
  dieselPer100M: 1.4,
  busPer100M: 1,
}
export const TOOLS = {
  // bought once, in any order. Three steps each
  jar: { adds: [10, 20, 30], unit: 'fireflies', price: [300, 900, 2200] },
  bhar: { adds: [1, 2, 3], unit: 'kolshi a trip', price: [400, 1200, 3000] },
  pitcher: { adds: [0.25, 0.4, 0.5], unit: 'less water', price: [600, 1800, 4200] },
  net: { adds: [1, 2, 3], unit: 'net size', price: [900, 2400, 5600] },
  lamp: { adds: [1, 2, 3], unit: 'red shade', price: [250, 700, 1600] },
  van: { adds: [1, 2, 3], unit: 'motor van', price: [8000, 16000, 32000] },
  tank: { adds: [400, 800, 1600], unit: 'litres of rain', price: [1500, 3500, 7000] },
}
export const SAVE = { key: 'khulna', everyS: 20, keepRuns: 50, version: 1 }

export const WALK = {
  herdScale: 0.8,
  doorM: 6,
  walkMs: 1.6,
  runMs: 3.2,
  creepMs: 1,
  swimMs: 1,
  bankM: 10,
  stepM: 0.5,
  slopeDeg: 35,
  turnRadS: 2 * Math.PI,
  accelS: 0.3,
  reachM: 3.4,
}
export const VIEW = {
  fadeS: 3,
  homeM: 36,
  nightM: 32,
  riverM: 64,
  townM: 60,
  roadM: 38,
  fastM: 50,
  workM: 26,
  climbM: 24,
  seineM: 44,
  bedM: 30,
  moveM: 24,
  shadowPx: 2048,
  phoneShadowPx: 1024,
}
export const CYCLE = { dayMin: 1440, stepS: 1 / 60, weatherS: 20 }
export const RIDE = { pedalMs: 6.5, motorMs: 11, trafficM: 145, boatMs: 3.4, hireTk: 40, fuelTk: 120 }
