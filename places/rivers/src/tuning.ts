// Gameplay constants and difficulty curves.
// Distances are game metres (1 game m = 10 real m). Show players real km: metres / 100.

/** Boats. top = speed while dodging, cruise = speed on clear open water, m/s. range = metres on a full tank. */
type Spec = {
  seats: number
  top: number
  cruise: number
  draughtM: number
  rangeM: number
  waveM: number
  unlock: number
  rent: number
  sea?: boolean
  cargoT?: number
}
const specs = {
  baich_boat: {
    seats: 1,
    top: 6,
    cruise: 6,
    draughtM: 0.3,
    rangeM: Infinity,
    waveM: 0.6,
    unlock: Infinity,
    rent: 0,
  },
  banana_raft: {
    seats: 1,
    top: 2.2,
    cruise: 2.2,
    draughtM: 0.15,
    rangeM: Infinity,
    waveM: 0.4,
    unlock: 0,
    rent: 0,
  },
  dingi: { seats: 3, top: 3.2, cruise: 3.2, draughtM: 0.2, rangeM: Infinity, waveM: 0.5, unlock: 0, rent: 0 },
  engine_nouka: {
    seats: 10,
    top: 7,
    cruise: 13,
    draughtM: 0.5,
    rangeM: 12000,
    waveM: 0.9,
    unlock: 0,
    rent: 0,
  },
  sampan: { seats: 6, top: 8, cruise: 11, draughtM: 0.4, rangeM: 11000, waveM: 1.0, unlock: 2, rent: 800 },
  speedboat: {
    seats: 8,
    top: 16,
    cruise: 34,
    draughtM: 0.5,
    rangeM: 14000,
    waveM: 1.2,
    unlock: 4,
    rent: 2200,
  },
  moon_boat: { seats: 8, top: 7, cruise: 12, draughtM: 0.4, rangeM: 10000, waveM: 2.0, unlock: 5, rent: 900 },
  sea_trawler: {
    seats: 16,
    top: 8,
    cruise: 14,
    draughtM: 1.4,
    rangeM: 22000,
    waveM: 4.2,
    unlock: 3,
    rent: 1800,
    sea: true,
  },
  haor_houseboat: {
    seats: 18,
    top: 5,
    cruise: 9,
    draughtM: 0.6,
    rangeM: 16000,
    waveM: 0.9,
    unlock: 8,
    rent: 1500,
  },
  bulkhead: {
    seats: 4,
    top: 5,
    cruise: 8,
    draughtM: 2.0,
    rangeM: 24000,
    waveM: 1.2,
    unlock: 12,
    rent: 2600,
    cargoT: 400,
  },
  k_type_ferry: {
    seats: 120,
    top: 6,
    cruise: 10,
    draughtM: 1.5,
    rangeM: 24000,
    waveM: 1.2,
    unlock: 18,
    rent: 4000,
    cargoT: 200,
  },
  passenger_launch: {
    seats: 400,
    top: 9,
    cruise: 15,
    draughtM: 1.4,
    rangeM: 30000,
    waveM: 2.0,
    unlock: 25,
    rent: 5200,
  },
  paddle_steamer: {
    seats: 300,
    top: 8,
    cruise: 13,
    draughtM: 1.6,
    rangeM: 30000,
    waveM: 1.6,
    unlock: 35,
    rent: 5600,
  },
}
export const BOATS: Record<keyof typeof specs, Spec> = specs
export const STARTER = 'engine_nouka'
export const SEA_LOAN = 'sea_trawler'

/** Water level against the mean, metres. Added to every depth in the map. */
export const SEASONS = {
  dry: { level: -0.3, rain: 0.05, wave: 0.7 },
  pre_monsoon: { level: 0.0, rain: 0.35, wave: 1.0 },
  monsoon: { level: 1.8, rain: 0.75, wave: 1.25 },
  cyclone: { level: 0.8, rain: 0.55, wave: 1.5 },
}
export const KEEL_CLEARANCE_M = 0.1

export const PACE = {
  averageOfCruise: 0.72, // obstacles, bends and slowing down eat the rest
  seaAverageOfCruise: 0.5, // head seas are slower
  dwellS: {
    board: 14,
    load: 16,
    deliver: 12,
    reach: 4,
    hold: 45,
    escape: 25,
    search: 110,
    alongside: 60,
    attach: 20,
    gates: 0,
  },
  maxJobS: 15 * 60,
  maxRescueS: 20 * 60,
  minLegM: 900,
}

export const HEAT = {
  // heat rises fast, then flattens. job 0: 1.0, job 10: 2.3, job 30: 3.1, job 100: 4.0, cap 4.6
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)),
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15], // calm, fair, bold
  maxModifiers: 3,
}

export const LIMITS = {
  // Soft caps: whatever the heat says, a human must be able to do it.
  shooters: 4,
  aimWarnS: 0.6,
  bulletMps: 26,
  waveShareOfBoat: 0.95,
  slackMin: 1.3,
  slackMax: 2.0,
  fuelReserve: 0.12,
  seaFuelReserve: 0.2,
  fuelCanM: 2500,
  maxCans: 2,
}

export const MEMORY = { stretches: 4, types: 2, sites: 6 } // what the generator avoids repeating
export const TRANSFER_MAX_FROM = 5200 // farther than this, the army ferry carries you to the staging ghat

export const SCORE = {
  perRealKm: 2,
  personHome: 50,
  nearMiss: [40, 100],
  streakStart: 1,
  streakCap: 3,
  streakJob: 0.1,
  streakNearMiss: 0.01,
  failPenalty: 0.3,
  boats: 3,
  jobPerMinute: 70,
  heatBonus: 0.22,
}
export const PAY = { perRealKm: 9, perPerson: 14, heatBonus: 0.25, rescuePerson: 260, round: 10 }

/** Firing back. Only possible while soldiers are aboard; the majhi never holds a gun. */
export const FIRE = {
  roundsPerSoldier: 30,
  burst: 3,
  shotGapS: 0.11,
  reloadS: 1.6,
  rangeM: 60,
  bulletMps: 40,
  spreadDeg: { steady: 2.5, fast: 7, hardTurn: 11 }, // a steady boat aims better
  assistDeg: 14, // keys and touch snap to the nearest shooter inside this cone
  suppress: { nearM: 2.5, perRound: 0.34, holdS: 3 }, // pinned shooters stop firing
  gangBoatHull: 100,
  gangBoatHit: 12, // at 0 the engine stalls, smoke, the crew give up. No explosions, no bodies
  lookoutGivesUpAfter: 3, // times pinned
  patrolBacksOffM: 40,
  patrolBacksOffS: 8,
  patrolPenalty: 0.2, // border patrols can be pinned, never sunk; they come back with one more boat and the job pays 20% less
  holdFireM: 3, // soldiers will not shoot if anyone else is within this far of the line
  scoreStalled: 80,
}
/** Autosave. */
export const SAVE = { everyS: 20, keepRuns: 50, version: 1 }
export const TITLE = 'Thirteen Rivers'
export const STEP_S = 1 / 60
export const CAMERA = {
  viewM: 70,
  channelM: 24,
  channelRatio: 0.4,
  channelProbeM: 55,
  cruiseM: 110,
  wideM: 160,
  leanM: 26,
  shadowPx: 2048,
  phoneShadowPx: 1024,
  followPerS: 3,
}
export const DRIVE = {
  clearM: 120,
  cruiseAfterS: 1.5,
  slipPerS: 2.5,
  slidePerS: 1.6,
  reverseRatio: 0.42,
  rowMps: 1.5,
  maxCurrentMps: 1.2,
  brakePerS: 6,
}
export const handling: Record<string, { turnDegS: number; accel90S: number }> = Object.fromEntries(
  Object.entries({
    banana_raft: [50, 1],
    dingi: [80, 1],
    engine_nouka: [70, 1.8],
    sampan: [75, 1.6],
    sea_trawler: [45, 3],
    speedboat: [95, 1.2],
    moon_boat: [60, 2],
    haor_houseboat: [35, 3],
    bulkhead: [18, 8],
    k_type_ferry: [25, 6],
    passenger_launch: [22, 6],
    paddle_steamer: [20, 7],
    baich_boat: [30, 4],
  }).map(([k, [turnDegS, accel90S]]) => [k, { turnDegS, accel90S }]),
)
export const drawScale: Record<string, number> = {
  passenger_launch: 1.35,
  paddle_steamer: 1.35,
  k_type_ferry: 1.35,
  bulkhead: 1.25,
  coastal_ship: 1.4,
}
export type BoatKey = keyof typeof BOATS
export const ARCADE = {
  spawnM: 220,
  dropM: 320,
  invulnerableS: 1,
  reactS: 3,
  closeM: 3,
  minPassMps: 3,
  hullScale: 0.8,
  cutS: 4,
  stemsM: 33,
  warningS: 5,
  trackM: 100,
  tagS: 1.3,
  trafficIntervalM: 152,
  launchMps: 6,
  smallMps: 2.6,
  crashLoss: 0.25,
  scrapeLoss: 0.035,
}
export const LIFE = {
  waterS: 900,
  foodS: 1440,
  dayS: 1440,
  startHour: 8,
  nightLaunchTk: 350,
  towTk: 120,
  moorM: 28,
  fillS: 1.6,
  boardS: 3,
  attachS: 5,
  loadS: 4,
  deliverS: 1,
  boardMps: 2,
  canTk: 90,
  pricesTk: { fuel: 240, water: 20, food: 120, hull: 600 },
  emptyFoodRatio: 0.8,
  emptyWaterRatio: 0.5,
  marketTk: [30, 40, 70],
}
export const COMBAT = {
  seenM: 150,
  fastMps: 3,
  hailS: 4,
  warningS: 10,
  aimAfterS: 5,
  freeM: 400,
  beamS: 3,
  beamRadiusM: 6,
  hitLoss: 0.065,
  duckS: 4,
  ammo: 60,
  campM: 135,
  jettyOffsetM: 12,
  holdM: 4,
  escapeM: 420,
  quietS: 5,
  enemyRangeM: 80,
  burstDelayS: 3,
  enemySpeedMps: 7,
  standoffM: 24,
  poolSize: 48,
  transferS: 3,
  graceS: 3,
}
export const SEA = {
  heightM: 2.2,
  intervalS: 7,
  foamS: 3,
  bigLoss: 0.18,
  mediumLoss: 0.08,
  bailPerS: 0.085,
  safeMps: 4,
  capsizeS: 2,
  heelDeg: 50,
  windMps: 1.2,
  searchM: 800,
  flareS: 14,
  alongsideMps: 2.8,
  lineS: 4,
  raftScale: 1.65,
  raftGapM: 130,
  visibleM: 44,
}
export const FLEET = {
  repairTk: 180,
  ferryTk: 250,
  gateGapM: 78,
  gateRadiusM: 10,
  racePaceMps: 4.7,
  raceLaneM: 9,
  beatS: 0.8,
  strokeS: 1.15,
  cycleS: 170,
  warningS: 20,
  squallS: 34,
  windMps: 2.3,
  shoreM: 13,
}
export const SEPARATION = {
  laneGapM: 2.5,
  followingS: 2.2,
  contactM: 0.04,
  releaseM: 1.2,
  crashRatio: 0.6,
  scrapeDeg: 30,
  slowMps: 0.8,
  turnRadS: 0.65,
  lookM: 16,
  bankSamples: 3,
  spawnClearM: 32,
}
export const AUDIO = {
  shot: 0.16,
  music: 0.29,
  fadeS: 1.45,
  engine: {
    gain: 0.11,
    durationS: 2.8,
    cooldownS: 15,
    attackS: 0.18,
    fadeS: 1.4,
    releaseS: 0.16,
    minThrottle: 0.1,
    baseRate: 0.66,
    ratePerMps: 0.018,
  },
}
export const DETAIL = { middleM: 58, farM: 98, middleGridM: 0.65, farGridM: 1.5 }
