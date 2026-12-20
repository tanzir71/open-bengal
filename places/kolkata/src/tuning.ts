export const T = {
  stepSeconds: 1 / 60,
  maxFrameSeconds: 0.25,
  pushMps: 3.2,
  leanMps: 4.4,
  reverseMps: 1.5,
  accelerateSeconds: 0.8,
  brakeSeconds: 0.5,
  turnDegSec: 110,
  leanDegSec: 70,
  kerbSeconds: 0.4,
  kerbFactor: 0.5,
  tiredFactor: 0.6,
  floodFactor: 0.6,
  tiredLegs: 30,
  wheelsFactor: 1.5,
  radiusM: 0.6,
  halfAxisM: 0.6,
  pitchRangeM: 4,
  chalkRangeM: 25,
  homeId: 8,
  startId: 28,
  pushViewM: 30,
  stallViewM: 16,
  bigViewM: 25,
  leanM: 10,
  easeSeconds: 0.32,
  vehicles: 20,
  lateVehicles: 10,
  trafficRadiusM: 120,
  walkers: 60,
  crowds: 120,
  tramMps: 5,
  tramIntervalSeconds: 90,
  tramApproachM: 55,
  lateHour: 21,
  warnSeconds: 4,
  laneMinM: 1.9,
  laneMaxM: 6.5,
  pathMinM: 3.3,
  pathMaxM: 7.4,
  crowdMps: 1.6,
}
// Every number the economy uses. Change it here, never in the logic. Balanced with a bot, never played by a person.
// Money is in rupees. Prices were set beside real ones from 2026, see handover/research/notes.md.
export const DAY = { hourS: 45, perMonth: 8, usual: [16, 21], earliest: 6, latest: 25, packS: 14, openS: 8 } // one game hour is 45 s. A month is eight days you play, two a week
export const START = { money: 1800, marks: 3, name: 1.8, elsewhere: 1.0, legs: 100 }
export const GOAL = {
  base: 6400,
  climb: 1.12,
  knee: 2.4,
  keep: 900,
  at: (m: number) => Math.round((GOAL.base * (1 + GOAL.climb * Math.log(1 + m / GOAL.knee))) / 100) * 100,
} // what a month must bring in: spot rent, cart instalment, money home. Climbs, then flattens
export const STOCK: Record<string, { cost: number; keeps: number }> = {
  // cost each at the morning market, share that is still good next day
  dough: { cost: 5, keeps: 0 },
  eggs: { cost: 8, keeps: 0.9 },
  noodles: { cost: 9, keeps: 0.2 },
  pav: { cost: 8, keeps: 0.2 },
  veg: { cost: 7, keeps: 0.45 },
  chicken: { cost: 20, keeps: 0 },
}
export const SHOP = { markup: 1.6, trotS: 40, swing: [0.85, 1.25] as const } // buying more in the middle of a day
export const DISH = {
  roll: { price: 40, uses: { dough: 1, eggs: 1, veg: 0.5 }, gas: 0.55, work: 1.0, plate: false },
  chow: { price: 50, uses: { noodles: 1, eggs: 0.5, veg: 1 }, gas: 0.95, work: 1.05, plate: true },
  bhaji: { price: 70, uses: { pav: 1, veg: 2 }, gas: 0.5, work: 0.9, plate: true },
  chicken: { price: 35, uses: { chicken: 1 } }, // added to a roll or a chowmein
}
export const GAS = { refill: 790, idlePerHour: 1.1 } // a small 5 kg commercial cylinder is 100 units
export const BOARD = [0.8, 0.9, 1, 1.15, 1.3, 1.5] // the price board: chalk marks, per dish
export const PRICE = {
  floor: 0.95,
  spread: 0.45,
  reasonCap: 0.5,
  cheapPull: 0.55,
  gougeFrom: 1.2,
  gougeName: 0.05,
  regularOk: 1.1,
}
export const REASON: Record<string, number> = {
  rain: 0.3,
  late: 0.25,
  early: 0.15,
  dark: 0.3,
  event: 0.22,
  alone: 0.2,
  lastFew: 0.12,
} // why people accept a higher price. They add up, to a cap
export const NAME = {
  max: 5,
  perfect: 0.012,
  good: 0.004,
  poor: -0.03,
  walked: -0.012,
  away: 0.97,
  pull: (n: number) => 0.66 + 0.145 * n,
}
export const LEGS = {
  hour: 4.5,
  metre: 0.075,
  cha: 14,
  chaCost: 10,
  chaMax: 3,
  overtime: 4,
  rest: 100,
  tired: 30,
}
export const MOVE = { mps: 3.2, van: { base: 60, per100m: 14, mps: 11 } }
export const CAPACITY = { perHour: 11.5, secondBurner: 3, helper: 2.6, bigTawa: 1.6, tired: 0.78 } // what a person can cook in an hour. Used by the bot and by the estimates on the cards
export const TIP = { share: 0.07, streakStep: 0.05, streakCap: 3, streakDrop: 0.5 }
export const UPGRADES: Record<string, { cost: number; does: string }> = {
  tarp: { cost: 700, does: 'Keeps the rain off. People shelter under it and buy' },
  lamp: { cost: 600, does: 'Bright light. Crowds find you after dark and in a power cut' },
  wheels: { cost: 1300, does: 'Good wheels. Push half as fast again, and it tires you half as much' },
  burner: { cost: 2200, does: 'Second burner. The wok no longer takes space on the tawa' },
  tawa: { cost: 1700, does: 'Wide tawa. Eight places in place of six' },
  icebox: { cost: 1000, does: 'Leftovers keep. Half the waste' },
  stools: { cost: 500, does: 'Four stools. Families stop, pav bhaji sells' },
  qr: { cost: 350, does: 'Payment speaker. Nobody needs change' },
}
export const HELPER = { wage: 260, callS: 18, callPull: 0.35 }
export const LIMITS = { perfectS: 0.34, windowS: 0.9, patienceS: [26, 60], rateMax: 30, warnS: 20 } // hard floors, whatever the day brings
export const MEMORY = { types: 2, districts: 3, big: 4 }
export const HEAT = { at: (n: number) => Math.min(4.2, 1 + 0.7 * Math.log(1 + n / 5)), breatherEvery: 5 } // n is the day number, from 0
export const SAVE = { key: 'garam-tawa', everyS: 20, keepRuns: 50, version: 1 }
// Fifteen districts. crowd: customers an hour who would stop at a stall with a fair name, for morning 6-11, noon 11-15, afternoon 15-18, evening 18-21, late 21-25.
// taste: roll, chowmein, pav bhaji. purse: how high a price they accept. stalls: others selling food nearby. who: the people you see
export const DISTRICT: Record<
  string,
  { crowd: number[]; taste: number[]; purse: number; stalls: number; who: string[] }
> = {
  shyambazar: {
    crowd: [5, 5, 6, 10, 3],
    taste: [0.45, 0.35, 0.2],
    purse: 0.97,
    stalls: 2,
    who: ['uncle', 'aunty', 'student_boy', 'shopper'],
  },
  hatibagan: {
    crowd: [3, 5, 8, 12, 3],
    taste: [0.4, 0.35, 0.25],
    purse: 1,
    stalls: 2,
    who: ['aunty', 'shopper', 'student_girl', 'uncle'],
  },
  college: {
    crowd: [4, 11, 13, 6, 1],
    taste: [0.4, 0.5, 0.1],
    purse: 0.9,
    stalls: 2,
    who: ['student_boy', 'student_girl', 'uncle', 'office_man'],
  },
  burrabazar: {
    crowd: [7, 13, 8, 3, 0],
    taste: [0.25, 0.2, 0.55],
    purse: 1,
    stalls: 2,
    who: ['puller', 'office_man', 'uncle', 'taxi_driver'],
  },
  howrah: {
    crowd: [10, 8, 8, 10, 5],
    taste: [0.5, 0.3, 0.2],
    purse: 1,
    stalls: 3,
    who: ['office_man', 'puller', 'aunty', 'taxi_driver'],
  },
  sealdah: {
    crowd: [9, 8, 8, 11, 5],
    taste: [0.5, 0.35, 0.15],
    purse: 0.95,
    stalls: 3,
    who: ['office_man', 'office_woman', 'puller', 'student_boy'],
  },
  bbdbagh: {
    crowd: [4, 17, 6, 1, 0],
    taste: [0.5, 0.35, 0.15],
    purse: 1.05,
    stalls: 3,
    who: ['office_man', 'office_woman', 'taxi_driver', 'uncle'],
  },
  esplanade: {
    crowd: [3, 9, 12, 13, 5],
    taste: [0.5, 0.3, 0.2],
    purse: 1.05,
    stalls: 3,
    who: ['shopper', 'student_girl', 'office_man', 'football_fan'],
  },
  maidan: {
    crowd: [3, 3, 8, 7, 1],
    taste: [0.35, 0.25, 0.4],
    purse: 1.05,
    stalls: 1,
    who: ['football_fan', 'student_boy', 'aunty', 'student_girl'],
  },
  princep: {
    crowd: [1, 2, 9, 12, 3],
    taste: [0.3, 0.25, 0.45],
    purse: 1.15,
    stalls: 1,
    who: ['student_girl', 'student_boy', 'shopper', 'aunty'],
  },
  park: {
    crowd: [1, 6, 6, 11, 13],
    taste: [0.6, 0.25, 0.15],
    purse: 1.25,
    stalls: 2,
    who: ['office_woman', 'student_boy', 'taxi_driver', 'shopper'],
  },
  camac: {
    crowd: [2, 12, 8, 9, 2],
    taste: [0.3, 0.2, 0.5],
    purse: 1.2,
    stalls: 3,
    who: ['office_woman', 'shopper', 'office_man', 'student_girl'],
  },
  hazra: {
    crowd: [5, 7, 8, 9, 3],
    taste: [0.45, 0.35, 0.2],
    purse: 1,
    stalls: 2,
    who: ['student_boy', 'aunty', 'office_man', 'uncle'],
  },
  gariahat: {
    crowd: [3, 7, 12, 13, 2],
    taste: [0.35, 0.3, 0.35],
    purse: 1.1,
    stalls: 3,
    who: ['aunty', 'shopper', 'office_woman', 'student_girl'],
  },
  lakes: {
    crowd: [5, 3, 8, 9, 1],
    taste: [0.3, 0.3, 0.4],
    purse: 1.1,
    stalls: 1,
    who: ['uncle', 'student_girl', 'aunty', 'football_fan'],
  },
}
export const BLOCKS = [
  [6, 11],
  [11, 15],
  [15, 18],
  [18, 21],
  [21, 25],
]
export const blockOf = (h: number) => BLOCKS.findIndex(([a, b]) => h >= a && h < b)
export const SEASON: Record<
  string,
  { crowd: number[]; spoil: number; legs: number; sky: Record<string, number> }
> = {
  // one a month, in this order, starting where the player chose
  summer: { crowd: [1.1, 0.6, 0.9, 1.2, 1.1], sky: { clear: 5, hot: 4, storm: 3 }, spoil: 0.75, legs: 1.25 },
  monsoon: { crowd: [0.95, 0.95, 1, 1, 0.8], sky: { clear: 3, drizzle: 3, rain: 5 }, spoil: 0.9, legs: 1.05 },
  puja: { crowd: [0.9, 0.9, 1.1, 1.45, 2.6], sky: { clear: 8, drizzle: 2 }, spoil: 1, legs: 1 },
  winter: { crowd: [0.85, 1.1, 1.2, 1.15, 0.7], sky: { clear: 8, fog: 3 }, spoil: 1.1, legs: 0.9 },
}
export const SEASONS = ['summer', 'monsoon', 'puja', 'winter']
export const STEPS = {
  roll: [
    { ready: 2.3, hold: 1.5, act: 'flip', say: 'Paratha down' },
    { ready: 1.9, hold: 1.3, act: 'flip', say: 'Egg side' },
    { ready: 0.8, hold: 2.2, act: 'roll', say: 'Fill and roll' },
  ],
  chow: [
    { ready: 1.9, hold: 1.2, act: 'toss', say: 'Noodles in' },
    { ready: 1.6, hold: 1.1, act: 'toss', say: 'Vegetables' },
    { ready: 1.6, hold: 1.1, act: 'toss', say: 'Sauce' },
  ],
  bhaji: [
    { ready: 1.7, hold: 1.5, act: 'mash', say: 'Potato in' },
    { ready: 1.5, hold: 1.4, act: 'mash', say: 'Mash' },
    { ready: 1.5, hold: 1.4, act: 'mash', say: 'Butter' },
    { ready: 1.5, hold: 1.4, act: 'mash', say: 'Spice' },
  ],
}
export const YIELD = { roll: 1, chow: 2, bhaji: 6 },
  SIZE = { roll: 1, chow: 3, bhaji: 2 } // plates made, places taken on the tawa
export const FLAME = {
  low: { speed: 0.7, gas: 0.75 },
  mid: { speed: 1, gas: 1 },
  high: { speed: 1.35, gas: 1.6 },
}
export const BURN = 1.3,
  POT = { keepS: 80, rescueS: 14 },
  SHELF = { cool: 18, stale: 34, gone: 50 }
export const weather = {
  insideM: 1.2,
  lineM: 2.67,
  creepM: 0.4,
  platesPerStep: 30,
  gustMinS: 40,
  windWarnS: 3.2,
  recoverS: 6,
  tidyS: 20,
  changeS: 3,
  actionS: 2,
}
export const traffic = {
  minWarningS: 3,
  carStopS: 2,
  busStopS: 3,
  eggsLost: 2,
  closeGapM: 12,
  laneWidthM: 3.4,
  holeSlowS: 1,
  holeRangeM: 22,
  holeGridM: 36,
  holeRadiusM: 0.86,
}
