// Every number the job loop uses. Change it here, never in the logic. Nothing here has been playtested.
// Time: 1 game minute = 1 real second, so a game day is 24 real minutes and the tide turns every 6 h 12 min of game time.

export const START = { money: 900, punches: 3, siteKey: 'gate', tickets: ['trailer'], hourOfDay: 7 }

export const CLOCK = {
  dayMin: 1440, // game minutes in a day
  tideMin: 745, // one tide, high water to high water: 12 h 25 min
  springDays: 14.77, // spring tide to spring tide
  meanM: 2.6,
  neapAmpM: 1.55,
  springAmpM: 2.05, // so low water is 0.5 to 1.0 m, high water 4.1 to 4.6 m, as the tide tables for Chittagong give
  sunrise: 6 * 60,
  sunset: 18 * 60,
  jobsPerSeason: 8,
}
export const SEASONS = ['winter', 'spring', 'monsoon', 'autumn']

/** Money home and the mess, every fourth day at 20:00. It grows a little each time. */
export const DUES = { everyDays: 4, hour: 20, rent: 1200, home: 1600, growth: 0.06 }

export const HEAT = {
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)), // 1.0, 2.3 by job 10, 3.1 by job 30, never over 4.6
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15], // calm, fair, bold
  maxTwists: 3,
}
/** Hard floors: whatever the heat says, a person can do it. */
export const LIMITS = {
  warnS: 3,
  slackMin: 1.3,
  slackMax: 2.0,
  maxJobS: 9 * 60,
  maxBigS: 14 * 60,
  minHighWaterLeadS: 150,
  maxRideM: 1800,
}
export const PACE = { bike: 6, foot: 1.6, run: 3.8, truck: 8, boat: 9, average: 0.75, dwellS: 20 }
export const MEMORY = { types: 2, sites: 5, areas: 2 }

/** What you need to be booked for a job. Trailer you have. The rest you buy at the training centre or earn in a try-out. */
export const TICKETS = {
  trailer: { price: 0, en: 'Trailer pass' },
  yard: { price: 4000, en: 'Yard crane ticket', minJobs: 3 },
  crane: { price: 7000, en: 'Crane ticket', minJobs: 6 },
  lighter: { price: 5000, en: 'Lighter helm ticket', minJobs: 5 },
}
/** Things to buy at the stall by Gate 1. Each step costs the next price and adds the next amount. */
export const TOOLS = {
  boots: {
    price: [450, 900],
    adds: [0.5, 1.0],
    en: 'Deck boots',
    does: 'Rain slows you on deck by half as much, then not at all',
  },
  gloves: { price: [300, 700], adds: [0.12, 0.25], en: 'Lashing gloves', does: 'Rods and locks open faster' },
  headlamp: {
    price: [600],
    adds: [1],
    en: 'Headlamp',
    does: 'Lash at night without waiting for the floodlight',
  },
  radio: {
    price: [800, 1600],
    adds: [1, 2],
    en: 'Radio',
    does: 'Hear the next signal early. Then the pilot station: bars on the chart',
  },
  bike: {
    price: [2500, 9000],
    adds: [1.35, 2.2],
    en: 'Faster wheels',
    does: 'A better bicycle, then a motorbike',
  },
}
/** Upkeep. Prices in taka. */
export const CARE = {
  tea: 10,
  teaEnergy: 0.12,
  meal: 80,
  mealEnergy: 0.45,
  sleepH: 6,
  energyMin: 14 * 60,
  tiredSlow: 0.3 /* everything this much slower at zero energy */,
  diesel: 110 /* a litre, only for the motorbike */,
}

export const SCORE = {
  perMinute: 70,
  heatBonus: 0.22,
  bigBonus: 0.5,
  perMove: 18,
  perTonne: 0.6,
  perPassenger: 12,
  near: [40, 100],
  streakCap: 3,
  streakJob: 0.1,
  streakNear: 0.01,
  failPenalty: 0.3,
}
export const PAY = { perMinute: 60, heatBonus: 0.22, bigBonus: 0.4, round: 10, lateFactor: 0.5, floor: 0.4 } // taka a real minute of the time a job should take
export const SAVE = { key: 'high-water', everyS: 20, keepRuns: 50, version: 1 }

// ---------------------------------------------------------------- the yard: stack.js
export const YARD = {
  bayM: 6.45,
  rowM: 2.74,
  tierM: 2.6,
  gantryMps: 3.5,
  trolleyMps: 2.4,
  hoistMps: 2.6,
  lockS: 1.2,
  gantryStartS: 1.0,
  rows: 6,
  bays: 6,
  tiers: 4,
  tiersFull: 5, // a job uses one 6-bay section of a block. 'Yard full' lets it stack five high
  fill: [0.7, 0.84],
  inboundEveryS: [36, 50],
  callEveryS: [40, 56],
  jobS: [300, 420],
  callNoiseH: 1.2, // trucks come up to 1.2 game hours early or late
  truckPatienceS: 150, // after this a waiting truck counts as late
  heavyOnLight: 2, // weight class gap that dents the box below
  reeferRows: 2,
  reeferWarmS: 240, // a reefer off power longer than this is a claim
  bands: [
    [0, 3, 'Next 3 h'],
    [3, 12, 'Today'],
    [12, 30, 'Tomorrow'],
    [30, 999, 'Later'],
  ],
}
// ---------------------------------------------------------------- the crane: hook.js
export const HOOK = {
  departS: 14,
  boxM: 2.6,
  deckPadM: 0.3,
  g: 9.81,
  trolleyMax: 3.0,
  trolleyAcc: 1.3,
  hoistMax: 2.2,
  ropeMin: 4,
  ropeMax: 34,
  damping: 0.11,
  landTolM: 0.35,
  landTolSignallerM: 0.7,
  landSwingM: 0.35,
  landSpeed: 0.75,
  knockSpeed: 1.5,
  cellClearM: 3.2,
  gantryX: { laneA: -6, laneB: -10.5, apron: -16, shipFrom: 4, shipTo: 30 },
  derrickX: { laneA: -5, laneB: -9, apron: -13, shipFrom: 3, shipTo: 18 },
  moveTargetS: 60, // seconds a move, box to trailer and back, at a good pace
  gust: { everyS: [25, 50], forceN: [0.6, 1.4], lastS: 6, warnS: 3 },
  windStopKph: 55,
}
// ---------------------------------------------------------------- the deck: lash.js
export const LASH = {
  walkMps: 1.4,
  rainSlow: 0.3,
  rodS: 2.4,
  lockS: 1.3,
  poleLockS: 1.8,
  gangRate: 0.8,
  gangSize: [3, 4],
  craneCycleS: 6, // the crane is quicker here than in life, so a deck takes five minutes, not an hour
  dangerWarnS: 3,
  stackGapM: 2.6,
  bayGapM: 7.2,
}
// ---------------------------------------------------------------- the lighter: lighter.js
export const LIGHTER = {
  crewTps: 2,
  travelS: 12,
  lightDraftM: 1.9,
  fullDraftM: 4.6,
  capacityT: [1200, 2600],
  grabs: [18, 24],
  grabEveryS: 8,
  clearanceM: 0.6, // a load is 18 to 24 grabs, about three minutes: far quicker than life
  listMaxDeg: 4.5,
  trimMaxDeg: 3.0,
  listPerT: 0.012,
  trimPerT: 0.006,
  swellDeg: [0.4, 2.2],
  spillShare: 0.4,
  cruiseMps: 9,
  slowMps: 5,
  aground: { liftS: 6 },
}
// ---------------------------------------------------------------- the storm: storm.js
export const STORM = {
  pickupS: 24,
  alert3To4S: [200, 260],
  landfallS: [480, 560],
  winShare: 0.75,
  perfectShare: 0.92,
  work: { stack: 26, crane: 14, lighter: 8, lines: 12, shed: 10 },
  weight: { stack: 2, crane: 5, lighter: 4, lines: 6, shed: 1 },
  crewRate: 0.55,
  crewSize: [2, 3],
  moveMps: 12, // in the port pickup
}
// ---------------------------------------------------------------- the sampan: cross.js lives in the game, numbers here
export const SAMPAN = { mps: 2.4, engineMps: 4.2, fare: 20, seats: 8, wakeWarnS: 3, tipShare: 0.25 }

export const MOVE = {
  stepS: 1 / 60,
  bikeSprintMps: 10,
  footViewM: 50,
  rideViewM: 70,
  craneViewM: 56,
  truckViewM: 90,
  waterViewM: 110,
  deckViewM: 34,
  gateWidthM: 16,
  cameraLeadM: 6,
  reachM: 14,
  eyeM: 1.15,
  refreshM: 32,
  tideStep: 0.04,
  accelerationPerS: 6,
}

export const ROADWORK = {
  tankL: 4,
  litreM: 4200,
  wetGrip: 0.625,
  floodMps: 3,
  spacingM: 80,
  warningM: 56,
  trafficMps: 5,
  stopS: 2,
  contactM: 2.3,
  closeM: 4.8,
  spawnM: 180,
  launchM: 12,
  berthM: 18,
  wakeEveryS: 34,
  wakeWarnS: 5,
  boardM: 22,
  reverseM: 0.5,
  gateS: 3,
}
export const SHIFT = {
  transferS: 8,
  truckTurnDegS: 45,
  emptyMps: 11,
  reverseMps: 4,
  truckPickupM: 15,
  loadS: 2,
  unloadS: 2,
  truckAccelS: 2,
  truckBrakeS: 0.65,
  trailerLengthM: 10,
  deckStepS: 0.18,
  hudS: 0.2,
}
