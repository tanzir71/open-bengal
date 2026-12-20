// Every number the game loop uses. Change it here, never in the logic. The bot test has run these; no person has played them.
// Money never crosses time. Each stop has its own coins and its own purse.

/** The six stops on the loom. base: an empty plot. day: what one fair job pays. */
export const ERAS = [
  { year: 1412, title: "The sultan's port", coin: 'tanka', base: 90, day: 16, opens: 5 },
  { year: 1586, title: "Isa Khan's town", coin: 'rupiya', base: 150, day: 24, opens: 2 },
  { year: 1905, title: 'The cloth lane', coin: 'rupee', base: 1000, day: 110, opens: 0 },
  { year: 1978, title: 'The new highway', coin: 'taka', base: 45000, day: 2400, opens: 3 },
  { year: 2026, title: 'Home', coin: 'taka', base: 2600000, day: 7000, opens: 0 },
  { year: 2071, title: 'The hundredth year', coin: 'taka', base: 30000000, day: 60000, opens: 0 },
] // opens: how many dues must be paid before this stop unlocks
export const HOME = 4,
  FUTURE = 5
/** Years the land books were rewritten. A deed needs one paper for each book it has to pass. */
export const BOOKS = [1582, 1912, 1956]
/** The Meghna takes unprotected bank plots from this year on. */
export const RIVER_TAKES = 1988

export const START = { purse: [0, 0, 60, 0, 24000, 0], lives: 3, spoolM: 1100, era: HOME }
export const DAY = { seconds: 360, foodFrom: 1, foodPerS: 1 / 420 }
/** greed: every plot you hold makes the next seller ask more. reach and near: how far a change spreads, and how strongly. */
export const LAND = {
  rent: 0.005,
  rentCap: 8,
  paper: 0.2,
  pull: 0.35,
  greed: 0.13,
  area: 0.12,
  disputed: 0.3,
  forSale: 0.62,
  askLo: 0.9,
  askHi: 1.2,
  sellBack: 0.85,
  reach: 260,
  near: 0.6,
}
/** What the house on Panam lane costs you. Every sixth throw. */
export const DUES = { every: 6, first: 80000, grow: 1.75, steep: 8, then: 0.1 }
export const duesAt = (n: number) =>
  Math.round(
    (DUES.first * DUES.grow ** Math.min(n, DUES.steep) * (1 + DUES.then * Math.max(0, n - DUES.steep))) /
      1000,
  ) * 1000

/** Things you can do to a plot. cost: share of that stop's base price. pull: what it does to the years after. tau: years to take hold. */
export const CAUSES: Record<
  string,
  {
    name: string
    cost: number
    pull: Record<string, number>
    tau: number
    holds?: number
    water?: number
    thread?: number
  }
> = {
  ghat: { name: 'Landing steps', cost: 0.5, pull: { trade: 1.7 }, tau: 40, water: 100 },
  dighi: { name: 'Tank', cost: 0.35, pull: { green: 1.2, craft: 0.5 }, tau: 30 },
  banyan: { name: 'Banyan', cost: 0.1, pull: { green: 0.7, trade: 1.3 }, tau: 170 },
  looms: { name: 'Loom sheds', cost: 0.55, pull: { craft: 1.9 }, tau: 50 },
  haat: { name: 'Market ground', cost: 0.5, pull: { trade: 1.9 }, tau: 60 },
  school: { name: 'School', cost: 0.6, pull: { learn: 2.0 }, tau: 60 },
  road: { name: 'Brick road', cost: 0.4, pull: { works: 1.0, trade: 0.7 }, tau: 20 },
  cotton: { name: 'Karpas field', cost: 0.15, pull: { craft: 0.8, green: 0.3 }, tau: 12, thread: 150 },
  bandh: { name: 'Embankment', cost: 0.3, pull: { green: 0.3 }, tau: 15, holds: 50 },
}
/** Causes that sit well together, named after real jamdani patterns. need: all within reach of each other. */
export const MOTIFS: Record<
  string,
  { name: string; means: string; need: string[]; pull: Record<string, number>; line: string }
> = {
  panna: {
    name: 'Panna hajar',
    means: 'a thousand emeralds',
    need: ['looms', 'cotton', 'dighi'],
    pull: { craft: 2.2 },
    line: 'A weavers’ quarter',
  },
  jalar: {
    name: 'Jalar',
    means: 'a net over everything',
    need: ['ghat', 'haat'],
    pull: { trade: 2.0 },
    line: 'A river market',
  },
  tersa: {
    name: 'Tersa',
    means: 'diagonal lines',
    need: ['road', 'haat'],
    pull: { trade: 1.0, works: 0.8 },
    line: 'A crossroads town',
  },
  kalka: {
    name: 'Kalka',
    means: 'the mango',
    need: ['banyan', 'school'],
    pull: { learn: 1.8 },
    line: 'A school under a tree',
  },
  butidar: {
    name: 'Butidar',
    means: 'small flowers',
    need: ['cotton', 'banyan'],
    pull: { green: 1.2, craft: 0.4 },
    line: 'A garden ward',
  },
  mayur: {
    name: 'Mayur pyanch',
    means: 'the peacock’s twist',
    need: ['dighi', 'school', 'looms'],
    pull: { learn: 1.0, craft: 1.2 },
    line: 'A craft college',
  },
}
/** What the place did without you: area -> pull at each stop. */
export const BASELINE: Record<string, Record<string, number[]>> = {
  panam: { trade: [0.2, 0.7, 2.4, 0.3, 0.7, 0.8], craft: [0.6, 0.8, 0.4, 0.1, 0.2, 0.2] },
  goaldi: { learn: [0.3, 1.1, 0.3, 0.2, 0.4, 0.4], craft: [0.5, 0.6, 0.2, 0.2, 0.2, 0.2] },
  lake: { green: [0.4, 0.4, 0.9, 1.2, 1.1, 1.0], trade: [0.2, 0.2, 0.5, 0.1, 0.4, 0.4] },
  mogra: { trade: [0.9, 0.6, 0.3, 1.1, 1.6, 1.4], works: [0, 0, 0.1, 0.9, 1.5, 1.6] },
  ghat: { trade: [1.7, 1.4, 1.0, 0.5, 0.5, 0.4], works: [0, 0, 0, 0.2, 1.0, 1.1] },
  krishna: { learn: [0.1, 0.1, 0.3, 0.6, 1.0, 1.0], green: [0.5, 0.5, 0.4, 0.3, 0.2, 0.2] },
}
export const FIRST_PRICE: Record<string, number> = {
  panam: 1.15,
  goaldi: 0.9,
  lake: 1,
  mogra: 1.1,
  ghat: 1,
  krishna: 0.85,
}

/** buy / fresh / old: price at each stop, 0 = nobody there wants it. fresh: carried on the loom. old: dug up from your own ground at least 60 years later. stir: how much it bends time. */
export const GOODS: Record<
  string,
  { name: string; w: number; buy: number[]; fresh: number[]; old: number[]; stir: number }
> = {
  muslin: {
    name: 'Muslin',
    w: 1,
    buy: [10, 14, 90, 0, 0, 0],
    fresh: [0, 0, 170, 2600, 18000, 130000],
    old: [0, 0, 300, 9000, 180000, 1500000],
    stir: 0,
  },
  porcelain: {
    name: 'Porcelain bowl',
    w: 1,
    buy: [12, 0, 0, 0, 0, 0],
    fresh: [0, 42, 150, 2000, 9000, 70000],
    old: [0, 0, 320, 12000, 240000, 2000000],
    stir: 0,
  },
  lamp: {
    name: 'Brass lamp',
    w: 2,
    buy: [0, 8, 40, 0, 0, 0],
    fresh: [0, 0, 0, 1800, 7000, 50000],
    old: [0, 0, 0, 5000, 70000, 640000],
    stir: 0,
  },
  horse: {
    name: 'Clay horse',
    w: 1,
    buy: [2, 3, 12, 200, 0, 0],
    fresh: [0, 0, 0, 0, 1500, 14000],
    old: [0, 0, 0, 900, 42000, 480000],
    stir: 0,
  },
  needles: {
    name: 'Steel needles',
    w: 1,
    buy: [0, 0, 0, 60, 400, 0],
    fresh: [22, 26, 16, 0, 0, 0],
    old: [0, 0, 0, 0, 0, 0],
    stir: 0.4,
  },
  specs: {
    name: 'Spectacles',
    w: 1,
    buy: [0, 0, 0, 300, 1500, 0],
    fresh: [60, 70, 80, 0, 0, 0],
    old: [0, 0, 0, 0, 0, 0],
    stir: 0.8,
  },
  chilli: {
    name: 'Chilli seed',
    w: 1,
    buy: [0, 5, 10, 100, 300, 0],
    fresh: [34, 0, 0, 0, 0, 0],
    old: [0, 0, 0, 0, 0, 0],
    stir: 0.4,
  },
  lantern: {
    name: 'Solar lantern',
    w: 2,
    buy: [0, 0, 0, 0, 1200, 4000],
    fresh: [150, 160, 420, 6000, 0, 0],
    old: [0, 0, 0, 0, 0, 0],
    stir: 2,
  },
}
export const TRADE = { cart: 4, glut: 0.82, chest: 4, oldAfter: 60 } // glut: each one sold lowers the next price that day

/** The menders. stir 0 to 5 knots. */
export const STIR = {
  max: 5,
  calmPerThrow: 0.6,
  cause: 0.8,
  buy: 0.2,
  menders: (s: number) => Math.max(0, Math.min(4, Math.floor(s) - 1)),
  walk: 2.6,
  cutS: 4,
  warnS: 3,
}

/** Bought at the hundredth year, with the hundredth year's money. */
export const LOOM = {
  spool: {
    name: 'Longer spool',
    steps: [1100, 1600, 2200, 2900],
    cost: [150000, 900000, 6000000],
    unit: 'm of thread',
  },
  cart: { name: 'Bigger cart', steps: [4, 6, 9, 12], cost: [120000, 700000, 5000000], unit: 'loads' },
  wax: { name: 'Waxed thread', steps: [4, 6, 8, 11], cost: [200000, 1200000, 8000000], unit: 's to cut' },
  bell: {
    name: 'Mender’s bell',
    steps: [0, 40, 70, 110],
    cost: [180000, 1000000, 6000000],
    unit: 'm of warning',
  },
}

/** Moving. turn in degrees a second. off: share of speed kept on a field. food: how much faster you get hungry. */
export const MOVE = {
  foot: { mps: 6, turn: 720, off: 0.95, food: 1 },
  run: { mps: 9, turn: 540, off: 0.9, food: 3 },
  hand_cart: { mps: 9, turn: 200, off: 0.65, food: 1.5 },
}
/** Hired for the day with that stop's money. cost in days' pay. loads are added to the cart's. */
export const RIDES = {
  bullock_cart: { eras: [0, 1], mps: 7, loads: 6, cost: 0.3 },
  horse_cart: { eras: [2], mps: 12, loads: 2, cost: 0.5 },
  rickshaw: { eras: [3], mps: 11, loads: 2, cost: 0.4 },
  easy_bike: { eras: [4], mps: 14, loads: 4, cost: 0.5 },
  glide_pod: { eras: [5], mps: 16, loads: 4, cost: 0.5 },
}
/** The thread on the ground. */
export const THREAD = {
  pointM: 2,
  windInM: 3,
  gapM: 9,
  knotS: 2,
  driveOffM: 4,
  awayM: 40,
  awayS: 20,
  graceS: 60,
}
/** The oath. Needs a witness aboard. */
export const SWEAR = { reachStillM: 14, reachMovingM: 7, holdS: 6, restS: 20 }

// ---------- jobs
export const HEAT = {
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)),
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15],
  maxTwists: 3,
}
/** Hard floors. Whatever the heat says, a person must be able to do it. */
export const LIMITS = { slackMin: 1.35, slackMax: 2.0, warnS: 3, maxJobS: 300, minLegM: 25, gavelS: 45 }
export const PACE = { mps: 9, average: 0.75, dwellS: 8 } // with the hand cart on a road: the slow case the timers are built on
export const MEMORY = { types: 2, sites: 6, areas: 3 }
export const SCORE = {
  perMinute: 70,
  heatBonus: 0.22,
  perPerson: 50,
  plot: 400,
  motif: 1000,
  dues: 500,
  near: [40, 100],
  streakCap: 3,
  streakJob: 0.1,
  streakNear: 0.01,
  failPenalty: 0.3,
}
export const PAY = { perKm: 1.1, floor: 0.45, heatBonus: 0.2 } // in days' pay
export const SAVE = { key: 'tana-poren', everyS: 20, keepRuns: 50, version: 1 }

export const STREET = {
  brake: 0.8,
  accel: 1.2,
  drag: 0.04,
  knock: 4,
  walkers: 14,
  traffic: 4,
  omit: 125,
  spawn: 90,
  follow: 64,
  market: 14,
  close: 1.5,
  cartReach: 5,
}

export const handling: Record<string, { turn: number; off: number }> = {
  bullock_cart: { turn: 90, off: 0.9 },
  horse_cart: { turn: 150, off: 0.5 },
  rickshaw: { turn: 260, off: 0.4 },
  easy_bike: { turn: 200, off: 0.5 },
  glide_pod: { turn: 180, off: 0.8 },
}
export const HIGHWAY = { speed: 17, normal: 5, rush: 4, warning: 3, range: 105 }
