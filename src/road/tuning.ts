// From reference/journey/tuning.js, TypeScript port with the same rules.
// Every number of the road. Units in the names. One real second is one minute on the clock, so every time and distance shown is true.
export const CLOCK = { minPerS: 1, dayMin: 1440, startMin: 6 * 60 }
export const SAVE = { key: 'open-bengal', everyS: 15, keepRuns: 50, version: 1 }
/** kmh is the average over a leg. stops: where it halts. tk: fare for a kilometre. every: minutes between two of them, day and night. */
export const RIDES = {
  local: {
    en: 'Local bus',
    model: ['bus_green', 'bus_blue'],
    kmh: 40,
    tk: 2.4,
    least: 10,
    every: [12, 60],
    maxKm: 110,
    bag: 2,
    stops: 'all',
    hours: [5, 23],
  },
  coach: {
    en: 'Chair coach',
    model: ['bus_red', 'bus'],
    kmh: 54,
    tk: 2.9,
    least: 60,
    every: [35, 70],
    maxKm: 900,
    bag: 4,
    stops: 'towns',
    hours: [0, 24],
  },
  truck: {
    en: 'Truck',
    model: ['truck'],
    kmh: 42,
    tk: 0.9,
    least: 30,
    every: [40, 18],
    maxKm: 600,
    bag: 60,
    stops: 'asked',
    hours: [0, 24],
  },
}
export const FERRY = { a: 'paturia', b: 'daulatdia', km: 3, waitMin: 25, crossMin: 30, tk: 40 }
export const BORDER = { a: 'benapole', b: 'petrapole', open: [6, 18], minutes: 55, tkPerRupee: 1.42 }
/** Trucks may be inside Dhaka only at night. A game rule: see open-gaps.md */
export const TRUCK_BAN = { stops: ['gabtoli', 'sayedabad', 'mohakhali', 'abdullahpur'], from: 6, to: 22 }
export const RIDE = {
  cruiseMps: 90,
  slowMps: 26,
  easeS: 2.5,
  foodStopEveryKm: 130,
  foodStopMin: 20,
  hornMin: [15, 18, 20],
  lookBackS: 3,
}
/** What can happen on a leg: chance for each 100 km, and how it is met. Nothing here ends a journey. */
export const EVENTS = {
  hawker: { per100: 1.6, rides: ['local', 'coach'], secs: 6 },
  seatmate: { per100: 0.7, rides: ['coach', 'local'], secs: 10 },
  crossing: { per100: 0.35, rides: ['local', 'coach', 'truck'], secs: 9 },
  puncture: { per100: 0.18, rides: ['local', 'coach', 'truck'], secs: 14 },
  fog: { per100: 0.5, rides: ['local', 'coach', 'truck'], secs: 20, season: 'winter', night: true },
  rain: { per100: 0.7, rides: ['truck'], secs: 12, season: 'monsoon' },
  shift: { per100: 1.1, rides: ['truck'], secs: 5 },
  gap: { per100: 2.6, rides: ['truck'], secs: 4 },
}
export const TRUST = { wheelAt: 3, perTrip: 1, perGoodCall: 0.08, perSpill: -0.5 }
export const PAY = {
  tkPerKm: { hand: 1.6, roof: 2.6, load: 7.5 },
  base: { hand: 60, roof: 140, load: 600 },
  late: 0.5,
  fresh: 1.35,
  heat: [1, 1.9],
}
export const LIMITS = {
  slackMin: 1.35,
  calmKm: [20, 110],
  fairKm: [70, 280],
  boldKm: [220, 900],
  anyKm: [8, 340],
  recent: 5,
}

// Host controls and scene distances, in game metres, seconds and clock minutes.
export const TRAVEL = {
  walkMps: 5.4,
  runMps: 8,
  walkRangeM: 100,
  yardRadiusM: 43,
  clearRadiusM: 36,
  blockSetbackM: 18,
  treeSetbackM: 9,
  blockScale: 0.82,
  blockShare: 0.42,
  canopyShare: 0.45,
  teaPlotScale: 0.63,
  teaPlotShare: 0.67,
  phoneShoreSamples: 81,
  phoneTintSamples: 32,
  standM: 48,
  shopSetbackM: 11,
  sleepRate: 12,
  sleepMin: 180,
  boardWaitMin: 60,
  changeMin: 8,
  boardRows: 5,
  needsMin: [960, 720, 1180],
  foodTk: 60,
  waterTk: 20,
  mealTk: 260,
  tiredRate: 0.58,
  dawnHour: 5,
  morningHour: 8,
  duskHour: 17,
  nightHour: 19,
  fogHour: 6,
  stopViewM: 40,
  busViewM: 62,
  lookM: 16,
  minStepS: 1 / 60,
  noticeS: 7,
  pullOverM: 1.4,
  lightLengthM: 22,
  lightWidthM: 7,
}

export const DRIVE = {
  waitMin: 40,
  brakeMps2: 54,
  accelMps2: 21,
  coastMps2: 4,
  gripPerS: 6,
  lateralMps: 4.2,
  shoulderM: 1.1,
  turnMps: 95,
  gapShare: 0.68,
  brakeLoss: 0.1,
  shiftLoss: 0.28,
  damageShare: 0.12,
  delayMin: 3,
  loosenPerS: 0.001,
  clearanceM: 24,
}

export const WORK = { bestCount: 5, errandExtraMin: 90, errandTk: 80, eggTk: 15, lampMin: 3, trainMps: 12 }

export const CROSS = {
  changeTk: 1000,
  laneM: 9,
  doorOffsetM: 2,
  spacingM: 20,
  spanM: 50,
  reachM: 4,
  deckM: 14,
  deckWidthM: 3.8,
  walkMin: 5,
  viewM: 78,
  bridgeM: 400,
  deckScale: 1.45,
}
