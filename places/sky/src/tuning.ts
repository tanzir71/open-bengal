// Every number a designer may change. Units are in the names: S seconds of play, M game metres, L litres, Kg kilograms.
// 1 game metre = 10 real metres. Show players real kilometres: game metres / 100.

export const DAY = { lengthS: 360, overtimeS: 90, duskAt: 0.7, darkAt: 0.82, clockFrom: 5.5, clockTo: 20.5 } // 05:30 to 20:30 in 6 minutes

/** Helicopters are invented and named after birds. Lift is the point: soldiers and fuel share it. */
export const HELIS = {
  doel: {
    en: 'Doel',
    bn: 'দোয়েল',
    bird: 'Magpie-robin',
    seats: 5,
    tankL: 500,
    liftKg: 800,
    burnLps: 2.9,
    highMps: 165,
    lowMps: 92,
    hull: 70,
    padM: 12,
    fromDay: 2,
    line: 'Small and quick. One team, sips fuel',
  },
  chil: {
    en: 'Chil',
    bn: 'চিল',
    bird: 'Kite',
    seats: 10,
    tankL: 900,
    liftKg: 1400,
    burnLps: 4.8,
    highMps: 150,
    lowMps: 84,
    hull: 100,
    padM: 16,
    fromDay: 1,
    line: 'The one you start with. Two teams',
  },
  machhranga: {
    en: 'Machhranga',
    bn: 'মাছরাঙা',
    bird: 'Kingfisher',
    seats: 10,
    tankL: 1000,
    liftKg: 1450,
    burnLps: 5.1,
    highMps: 142,
    lowMps: 80,
    hull: 100,
    padM: 16,
    floats: true,
    winch: true,
    fromDay: 4,
    line: 'Floats and a winch. Lands on water',
  },
  dhonesh: {
    en: 'Dhonesh',
    bn: 'ধনেশ',
    bird: 'Hornbill',
    seats: 15,
    tankL: 1300,
    liftKg: 2100,
    burnLps: 7.0,
    highMps: 138,
    lowMps: 78,
    hull: 130,
    padM: 20,
    fromDay: 6,
    line: 'Three teams, if you leave some fuel behind',
  },
  modontak: {
    en: 'Modontak',
    bn: 'মদনটাক',
    bird: 'Adjutant stork',
    seats: 25,
    tankL: 2000,
    liftKg: 3550,
    burnLps: 11.4,
    highMps: 124,
    lowMps: 70,
    hull: 170,
    padM: 26,
    fromDay: 8,
    line: 'Five teams and a terrible thirst',
  },
}
export const STARTER = 'chil'

export const LOAD = {
  personKg: 100,
  teamSize: 5,
  fuelKgPerL: 0.8,
  crateKg: 200,
  drumL: 200,
  drumKg: 190,
  woundedSeats: 1,
}
export const LIFT = { hills: 0.92, hotAfternoon: 0.95, hotFrom: 0.4, hotTo: 0.68 } // share of liftKg left
export const BURN = { empty: 0.82, full: 1.12, hover: 1.3, high: 0.9, idle: 0.35 } // times burnLps
export const FLY = {
  lowNearPostM: 450,
  climbS: 2,
  approachS: 4,
  shownKmhPerMps: 1.6,
  boardS: 3.0,
  unboardS: 2.2,
  woundedS: 4.0,
  refuelLps: 45,
  dropS: 2,
  squallSpeed: 0.75,
  fogSpeed: 0.8,
  stationMps: 20,
} // boardS and unboardS are per team
export const RESERVE = 0.15 // "low fuel" line on the gauge. Below it the radio says so

export const FUEL = {
  // litres at the start of a day, before heat and season
  baseL: 380,
  truckL: 240,
  trucksAt: [0.3, 0.62],
  campL: 60,
  pointL: 280,
  overnight: 0.75,
  droughtPerHeat: 0.5,
  lateTruck: 0.22,
  fieldS: 45,
  fieldL: 150, // ran dry: you settle in a field and wait for a boat or a van with drums
}
export const CAMP = { teams: 3, baseTeams: 3, restS: 80 }

export const POST = {
  garrison: 1,
  holdStart: 100,
  recoverPerS: 1.6,
  pushS: 16, // enough teams for pushS seconds and the attackers leave
  fallS: [360, 200],
  tiredAfterS: 170,
  tiredWorth: 0.5,
  noAmmoWorth: 0.5,
  woundedAfterS: 60,
  woundedN: [1, 3],
  woundedClockS: 180,
  leaveS: 70,
}
export const PROMISE = { drain: 0.65, slack: 1.35, brokenDrain: 1.2, max: 1, bonus: 120 } // "On my way": the post digs in, but you are now expected

/** A door gun that keeps their heads down is worth one team at that post for a while. Pinning needs aimS seconds on target. */
export const GUN = { worth: 1, aimS: 3, pinnedS: 14, rangeM: 140, burst: 4, everyS: 0.22, spreadDeg: [3, 10] }

export const HEAT = { fullDay: 24, breather: 5, breatherEase: 0.65 }
export const CONTACTS = {
  perDay: [4, 11],
  strength: [1.7, 3.6],
  firstAtS: 14,
  lastAt: 0.86,
  pair: [0.1, 0.45],
} // pair: chance that two posts call at once
export const TASKS = { perDay: [0.6, 1.8], everyBigDays: 3 }
export const MARKS = 3 // posts or helicopters you may lose before the line breaks
export const FRONT_DAYS = 3 // then the fighting moves somewhere else

export const SCORE = {
  held: 260,
  teamLanded: 40,
  wounded: 130,
  person: 70,
  crate: 90,
  drum: 60,
  relief: 70,
  postAtDusk: 150,
  perRealKm: 2,
  streakUp: 0.1,
  streakCap: 4,
  streakEmpty: 0.1,
  closePass: [20, 160],
}

/** One card after every day. n: how many times it can be taken. */
export const KIT = {
  aux_tank: { en: 'Long tank', line: '+25% fuel tank', n: 2 },
  bowser: { en: 'Extra bowser', line: '+260 L at base every day', n: 3 },
  field_pump: { en: 'Field pump', line: 'A camp near the line gets 360 L a day', n: 2 },
  blades: { en: 'New blades', line: '+10% lift', n: 2 },
  fast_crew: { en: 'Drilled crew', line: 'Loading and unloading 35% faster', n: 1 },
  medic: { en: 'Medic aboard', line: '+60 s for every wounded soldier', n: 1 },
  radio: { en: 'Second radio', line: 'Two promises at once', n: 1 },
  armour: { en: 'Floor plates', line: '+35% hull', n: 2 },
  reserves: { en: 'Reserves', line: '+1 team at every camp', n: 2 },
  winch: { en: 'Winch', line: 'Lift people where you cannot land', n: 1 },
  lamp: { en: 'Landing lamp', line: 'Night landings as quick as day', n: 1 },
  sandbags: { en: 'Sandbags', line: 'Posts last 15% longer', n: 2 },
}

/** Days get one or two of these. cost: heat needed. */
export const TWISTS = {
  fog_dawn: { en: 'Fog until nine', seasons: ['winter'], cost: 0 },
  squall: { en: "Nor'wester crossing", seasons: ['summer'], cost: 0.1 },
  rain: { en: 'Rain all day', seasons: ['monsoon'], cost: 0 },
  heat: { en: 'Hot, thin air', seasons: ['summer'], cost: 0 },
  low_cloud: {
    en: 'Cloud on the hills',
    seasons: ['monsoon'],
    cost: 0.2,
    kinds: ['hills', 'tea', 'foothill'],
  },
  kites: { en: 'Kite day', seasons: ['winter'], cost: 0 },
  trucks_late: { en: 'Road cut, fuel trucks late', seasons: ['monsoon', 'autumn', 'summer'], cost: 0.15 },
  dry_pump: { en: 'One fuel point is dry', seasons: ['winter', 'summer', 'autumn', 'monsoon'], cost: 0.2 },
  quiet_radio: {
    en: 'Bad radio · approximate times',
    seasons: ['winter', 'summer', 'autumn', 'monsoon'],
    cost: 0.35,
  },
  long_night: { en: 'Dark an hour early', seasons: ['winter', 'autumn'], cost: 0.25 },
  birds: { en: 'Geese on the move', seasons: ['winter'], cost: 0.1 },
}
export const SEASONS = { winter: 'Winter', summer: 'Summer', monsoon: 'Monsoon', autumn: 'Autumn' }

/** What may never get harder than this, whatever the day. The bot test checks them. */
export const LIMITS = {
  fallS: 125,
  strength: 5,
  openContacts: 5,
  warnS: 0.7,
  hazardSeenS: 3.0,
  guns: 3,
  reachS: 32,
} // reachS: every post has a camp or the base at most this far away in a Chil
export const SAVE = { version: 1, everyS: 5, keepRuns: 50 }
export const MEMORY = { fronts: 6, tasks: 3 }

// ---------- flying. Not used by the bot test, and not playtested: start here
export const MOTION = {
  highUpM: 34,
  lowUpM: 14,
  accelS: 1.4,
  brakeS: 1.1,
  turnDegPerS: 130,
  bankDeg: 22,
  pitchDeg: 10,
  creepMps: 20,
  landUnderMps: 6,
  landUnderSlopeM: 6,
  settleS: 0.8,
} // Up: metres over the ground below
export const VIEW = { highM: 150, lowM: 120, siteM: 76, easeS: 0.8, aheadShare: 0.64 } // view height of the camera. aheadShare: how much of the frame lies in front of you
export const DANGER = {
  wireHull: 0.45,
  treeHull: 0.25,
  hardLandingHull: 0.12,
  shotHull: 0.06,
  birdHull: 0.08,
  kiteS: 3,
  gustMps: 22,
  safeS: 1.2,
  closeM: 4,
} // shares of the hull. safeS: no second knock for this long
export const STEP_S = 1 / 60
export const MAP = { turnM: 110, ringM: 16, clearM: 32, zoomM: 64, brakeM: 70, queueMs: 2, chunkM: 2048 }
export type Bird = keyof typeof HELIS
export type Season = keyof typeof SEASONS
export const HAZARD = {
  warningM: 550,
  spacingM: 70,
  groupRadiusM: 5,
  exclusionM: 120,
  shotEveryS: 2.6,
  hitM: 5,
  wireTopM: 25,
  mastTopM: 23,
  chimneyTopM: 16,
  nestM: 82,
  aimM: 16,
  recoverS: 2,
  resumeM: 200,
  passMps: 44,
  treeM: 9,
}
export const RESCUE = {
  reachM: 18,
  holdM: 65,
  winchS: 4,
  hoverS: 7,
  slingDrag: 0.75,
  boatSpeedMps: 4.5,
  clearM: 26,
}
export const WEATHER = {
  fogUntil: 0.23,
  kiteFrom: 0.46,
  gustPeriodS: 4.2,
  cloudAboveM: 12,
  squallWarnS: 20,
  dawnUntil: 0.12,
  nightSettleS: 3,
}
export const AUDIO = {
  rotorHz: { doel: 27, chil: 22, machhranga: 20, dhonesh: 17, modontak: 15 },
  rotorGain: 0.085,
  scoreGain: 0.095,
  rainGain: 0.09,
  marketGain: 0.075,
  shotGain: 0.06,
  azanGain: 0.055,
  crossfadeS: 1.6,
}
export const NAV = { sampleM: 12, marginM: 72, turnM: 70, brakeM: 100 }
export const LAND = { neighbourM: 12, structureM: 4, treeM: 2 }
export const PAD = { deadZone: 0.16, aimConeDeg: 28 }
