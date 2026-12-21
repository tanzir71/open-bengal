// From reference/missions/tuning.js
// Every number the jobs, the orchard and the market use. Change it here, never in the logic. Nothing here has been playtested by a person.
// Taka, kilograms and game seconds unless the name says otherwise. One game hour is 30 s. Prices come from 2024 to 2026 reports: see handover/research/notes.md.
export const START = { money: 9000, marks: 3, dues: 100000, duesGrow: 1.12 } // dues fall due at the end of each season: loan, family, lease
export const CLOCK = { hourS: 30, dayStart: 5, dayEnd: 21, nightEnd: 26, nightHourS: 20 }
/** The homes you can choose. Trees are [variety, count]. Old blocks hold 24 trees, young blocks 80. */
export const HOMES = {
  puthia: {
    place: 'puthia',
    haat: 'baneshwar',
    old: [
      ['gopalbhog', 8],
      ['khirsapat', 10],
      ['lakshmanbhog', 6],
    ],
    young: [],
    note: 'Early and busy. The season opens first and prices fall fast.',
  },
  shibganj: {
    place: 'shibganj',
    haat: 'kansat',
    old: [
      ['khirsapat', 8],
      ['langra', 8],
      ['fazli', 8],
    ],
    young: [],
    note: 'A long season at the biggest haat. The late fruit pays.',
  },
  porsha: {
    place: 'porsha',
    haat: 'sapahar',
    old: [
      ['guti', 18],
      ['fazli', 3],
      ['ashwina', 3],
    ],
    young: [
      ['amrapali', 60],
      ['bari4', 20],
    ],
    note: 'Young rows on the Barind, bags and the 52 kg maund.',
  },
}
/** Varieties. from: first legal day on the calendar (index into DAYS). price: Tk a maund of 40 kg on the first day. kg: a tree's crop in a normal year. ripeD: days from picked to soft. */
export const VARIETY = {
  guti: { en: 'Guti', bn: 'গুটি', from: 6, price: 900, kgOld: 110, kgYoung: 0, ripeD: 2, gi: false },
  gopalbhog: {
    en: 'Gopalbhog',
    bn: 'গোপালভোগ',
    from: 7,
    price: 2100,
    kgOld: 100,
    kgYoung: 0,
    ripeD: 3,
    gi: true,
  },
  lakshmanbhog: {
    en: 'Lakshmanbhog',
    bn: 'লক্ষণভোগ',
    from: 8,
    price: 1100,
    kgOld: 130,
    kgYoung: 0,
    ripeD: 4,
    gi: false,
  },
  khirsapat: {
    en: 'Khirsapat',
    bn: 'ক্ষীরশাপাত',
    from: 9,
    price: 2300,
    kgOld: 110,
    kgYoung: 0,
    ripeD: 4,
    gi: true,
  },
  langra: { en: 'Langra', bn: 'ল্যাংড়া', from: 10, price: 2000, kgOld: 110, kgYoung: 0, ripeD: 3, gi: true },
  banana: { en: 'Banana', bn: 'ব্যানানা', from: 10, price: 3200, kgOld: 0, kgYoung: 12, ripeD: 5, gi: false },
  amrapali: {
    en: 'Amrapali',
    bn: 'আম্রপালি',
    from: 11,
    price: 2400,
    kgOld: 60,
    kgYoung: 12,
    ripeD: 5,
    gi: false,
  },
  fazli: { en: 'Fazli', bn: 'ফজলি', from: 11, price: 1600, kgOld: 160, kgYoung: 0, ripeD: 6, gi: true },
  bari4: { en: 'BARI-4', bn: 'বারি-৪', from: 13, price: 4500, kgOld: 0, kgYoung: 12, ripeD: 6, gi: false },
  ashwina: { en: 'Ashwina', bn: 'আশ্বিনা', from: 14, price: 2600, kgOld: 170, kgYoung: 0, ripeD: 7, gi: true },
  gourmoti: {
    en: 'Gourmoti',
    bn: 'গৌরমতি',
    from: 14,
    price: 5500,
    kgOld: 0,
    kgYoung: 10,
    ripeD: 6,
    gi: false,
  },
  katimon: { en: 'Katimon', bn: 'কাটিমন', from: 15, price: 6500, kgOld: 0, kgYoung: 10, ripeD: 6, gi: false },
}
/** The sixteen days you play in a season, on the real calendar of the Rajshahi district administration. phase sets the river level and what the trees do. */
export const DAYS = [
  { date: '10 Feb', bn: '২৭ মাঘ', phase: 'bloom', tree: 'bud' },
  { date: '24 Feb', bn: '১১ ফাল্গুন', phase: 'bloom', tree: 'bloom' },
  { date: '12 Mar', bn: '২৮ ফাল্গুন', phase: 'set', tree: 'pea' },
  { date: '5 Apr', bn: '২২ চৈত্র', phase: 'set', tree: 'marble' },
  { date: '22 Apr', bn: '৯ বৈশাখ', phase: 'set', tree: 'egg' },
  { date: '8 May', bn: '২৫ বৈশাখ', phase: 'set', tree: 'full' },
  { date: '15 May', bn: '১ জ্যৈষ্ঠ', phase: 'harvest' },
  { date: '22 May', bn: '৮ জ্যৈষ্ঠ', phase: 'harvest' },
  { date: '25 May', bn: '১১ জ্যৈষ্ঠ', phase: 'harvest' },
  { date: '30 May', bn: '১৬ জ্যৈষ্ঠ', phase: 'harvest' },
  { date: '10 Jun', bn: '২৭ জ্যৈষ্ঠ', phase: 'harvest' },
  { date: '15 Jun', bn: '১ আষাঢ়', phase: 'harvest' },
  { date: '24 Jun', bn: '১০ আষাঢ়', phase: 'harvest' },
  { date: '5 Jul', bn: '২১ আষাঢ়', phase: 'harvest' },
  { date: '15 Jul', bn: '৩১ আষাঢ়', phase: 'late' },
  { date: '10 Sep', bn: '২৬ ভাদ্র', phase: 'late' },
]
/** What a year can be. Drawn from the seed at the start of each season. */
export const YEARS = {
  normal: { w: 4, yield: 1, price: 1, storms: 1, heat: 1, en: 'An ordinary year' },
  bumper: {
    w: 2,
    yield: 1.3,
    price: 0.72,
    storms: 0.8,
    heat: 0.8,
    en: 'A bumper year: heavy trees, cheap fruit',
  },
  heat: {
    w: 2,
    yield: 0.8,
    price: 1.35,
    storms: 0.8,
    heat: 1.8,
    en: 'A hot year: fruit drops, prices climb',
  },
  storm: { w: 2, yield: 0.95, price: 1.1, storms: 1.9, heat: 1, en: "A stormy year: nor'westers most weeks" },
}
/** The orchard. Drop is the share of the crop a tree loses on one day without the care that day asks for. */
export const ORCHARD = {
  hopper: {
    risk: [0, 0.45, 0.25],
    dropUnsprayed: 0.28,
    dropTrapped: 0.12,
    sprayInBloom: 0.1,
    sprayCost: 120,
    trapCost: 60,
  }, // per tree. Spraying in full bloom kills the bees: a tenth of the set
  heat: { dropDry: 0.16, waterS: 3, dieselPerTree: 0.35, moistureDays: 2 }, // a watered basin holds for two played days
  storm: { dropOld: 0.14, dropYoung: 0.08, bagSaves: 0.7, hailSpot: 0.35, warnH: 3 }, // a bag keeps 70% of the fruit it holds and all of its skin
  bag: { cost: 4.5, labour: 5, perTree: [90, 26], perS: 1.6, bagged: 1.7 }, // taka each, bags a tree takes (old, young), bags a second. Bagged fruit sells for 1.7 times
  fallen: { perKg: 14, rotH: 20 }, // storm drop sells to the pulp and aamshotto makers
  thief: { night: [0.25, 0.45, 0.6], takeKg: 40, warnS: 3, dogWarnS: 8, lampM: 9, blockM: 2.5 }, // chance of a visit by night in harvest, by how ripe the block is
}
/** Picking with the kota. The branch sways; pull when it rests. The good moment never shrinks below the floor. */
export const KOTA = {
  reachM: 4.8,
  swayS: [1.4, 2.4],
  restS: 0.55,
  restMinS: 0.4,
  perfectShare: 0.5,
  netCap: 4,
  emptyS: 1.8,
  fruitKg: 0.25,
  crewMul: 3,
  ropes: 3,
  ropeFillS: 9,
  ropeWaitS: 4,
  dropBruise: 0.85,
  sheetSaves: 0.9,
}
/** Fruit after picking. Sap drains for 20 game minutes stem-down; packed sooner, the skin stains. */
export const FRUIT = {
  sapS: 10,
  gradeA: 0.45,
  gradeB: 0.45,
  gradeC: 0.1,
  kgA: 0.22,
  bruiseToC: 0.6,
  heatRipenMul: 1.5,
  jhuriKg: 100,
  crateKg: 25,
  jhuriBruise: 0.03,
}
export const GRADE = { A: 1.2, B: 1, C: 0.3, soft: 0.7 }
/** The haats. mon: kg an aratdar counts as a maund, low to high. The kg desk counts 40 and takes Tk 1.5 a kg, but buys slower and a little cheaper. */
export const HAAT = {
  baneshwar: { mon: [44, 49], mood: 1, arots: 10 },
  kansat: { mon: [46, 56], mood: 1.04, arots: 10 },
  sapahar: { mon: [48, 52], mood: 0.96, arots: 10 },
  rohanpur: { mon: [45, 50], mood: 0.98, arots: 10 },
  rajshahi: { mon: [42, 46], mood: 1.06, arots: 10 },
  chapai: { mon: [44, 50], mood: 1, arots: 10 },
  desk: { mon: 40, fee: 1.5, price: 0.9, queueS: 25 },
  hour: [
    [5, 0.96],
    [7, 1.06],
    [10, 1.02],
    [13, 0.94],
    [16, 0.88],
    [19, 0.8],
  ], // Dhaka trucks come in the morning, unsold fruit piles up by evening
  push: { chance: 0.4, perName: 0.08, glut: 0.15, kg: 2, price: 50, coolS: 20 }, // a push asks for 2 kg less or Tk 50 more. Fail and he waves you off for 20 game minutes
  holiday: { price: 0.75 }, // Eid week: buyers are away
}
/** The season curve of a variety's price, by played days since it opened. */
export const CURVE = [1.2, 1.0, 0.88, 0.8, 0.78, 0.8, 0.86, 0.95, 1.05]
export const COURIER = {
  feeKg: 12,
  payKg: [95, 140],
  boxKg: 12,
  cutoffH: 18,
  ordersMax: 4,
  phoneMul: 2,
  lateRefund: 0.5,
  softRefund: 0.7,
}
export const TRAIN = {
  fareKg: { rohanpur: 1.47, nachole: 1.47, amnura: 1.43, chapai: 1.47, rajshahi: 1.43 },
  leave: { rohanpur: 16, nachole: 16.5, amnura: 17, chapai: 17.5, rajshahi: 18.5 },
  porterKg: 0.5,
  dhaka: 1.3,
}
export const RETAIL = { mul: 1.55, kgPerHour: 30, soft: 1.1 }
export const EXPORT = { perKg: [140, 180], minG: 200, needBag: true, rejectSpot: true }
/** Jobs. */
export const HEAT = {
  at: (n: number) => Math.min(4.6, 1 + 0.85 * Math.log(1 + n / 2.8)),
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15],
  maxTwists: 2,
}
export const LIMITS = {
  slackMin: 1.3,
  slackMax: 2.0,
  warnS: 3,
  maxJobS: 8 * 60,
  maxDriveM: 3200,
  minLegM: 250,
  maxTrees: 24,
  maxKg: 5000,
}
/** Average metres per second, with stops and turns. The van cruises at 16 m/s on a clear main road. */
export const PACE = {
  van: 11,
  walk: 2.8,
  dwellS: 10,
  transferS: 10,
  treeS: 22,
  crewTreeS: 8,
  bagTreeS: 30,
  sprayTreeS: 6,
}
export const MEMORY = { types: 2, sites: 5, areas: 2 }
export const SCORE = {
  perMinute: 60,
  heatBonus: 0.22,
  perKg: 1,
  streakCap: 3,
  streakJob: 0.1,
  failPenalty: 0.3,
}
export const PAY = { perMinute: 55, heatBonus: 0.25, perKg: 2.5, perTree: 120, round: 10 }
export const CARE = {
  dieselL: 8,
  mPerL: 1600,
  dieselTk: 115,
  strengthS: 16 * 60,
  tea: 15,
  teaStrength: 0.2,
  meal: 120,
  crewWage: 700,
  guard: 400,
  dog: 1500,
}
export const GEAR = {
  sprayer: { name: 'Power sprayer', price: 6500 },
  pump: { name: 'Pump and hose', price: 14000 },
  crates: { name: '20 crates', price: 4000 },
  phone: { name: 'A phone for orders', price: 5500 },
  van: { name: 'Motor van', price: 95000, kg: 900, topMs: 16 },
  pickup: { name: 'Pickup', price: 420000, kg: 1500, topMs: 18 },
  cycle: { name: 'Cycle van', kg: 450, topMs: 11 }, // shown km/h is m/s x 3.6
}
export const SAVE = { key: 'madhumas', everyS: 20, keepRuns: 50, version: 1 }
export const FRAMING = { goal: 0.78 }
export const MOVE = {
  stepS: 1 / 60,
  walkMs: 3.2,
  runMs: 4.8,
  accelMs2: 16,
  treeFactor: 0.8,
  mudFactor: 0.7,
  fullFactor: 0.75,
  trunkM: 0.65,
}
export const VIEW = {
  walkM: 28,
  kotaM: 17,
  roadM: 44,
  watchM: 40,
  patchM: 54,
  rebuildM: 27,
  shadowPx: 2048,
  phonePx: 1024,
  leanS: 0.3,
}
export const HAND = { batchKg: 6.25, easyS: 0.7, points: 10, tipM: 4, toastS: 1.5, delayS: 0.26 }
export const DRIVE = {
  brakeMps2: 8,
  coastMps2: 4,
  offFactor: 0.4,
  reverseMps: 4,
  knocks: 8,
  knockMs: 4,
  turnDegS: [90, 80, 70],
  accelS: [3, 2.6, 3],
  repairS: 15,
  repairTk: 350,
  serviceM: 20,
  reachM: 5,
  haatM: 72,
  trafficMs: 6,
  passM: 1.5,
  hitM: 1.6,
  passPoints: 40,
  jamS: 42,
  jamM: 250,
  warningS: 3,
}

export const SEASON = { restStrength: 0.5, rowTk: 8000, rowTrees: 10, basinS: 9 }
export const WORK = { treeM: 5, kgS: 30, boxS: 3, gatherKgS: 6, flatS: 20, strengthS: CARE.strengthS }
export const WEATHER = {
  fadeS: 20,
  stormS: 38,
  warnS: 90,
  watchHours: 5,
  sackS: 20,
  whistleM: 20,
  approachMs: 2,
  leaveMs: 1.6,
  gapM: 10,
  intervalS: 8,
  visits: 4,
  rainDrops: 420,
  fruitKgS: 6,
  crewCatch: 0.4,
}
export const DEAL = {
  sprayGapD: 45,
  treeCountS: 1.2,
  leaseShare: 0.35,
  bloomMin: 6,
  bloomMax: 14,
  leaseTreeKg: 9,
  bidSteps: [0.28, 0.36, 0.45],
  weighKgS: 40,
  porterMul: 2,
  boxS: 2,
  deadlinePenalty: 0.5,
}
export const AUDIO = { scheduleMs: 80, fadeS: 0.66 }
export const QUALITY = {
  intervalS: 1.5,
  slowFrameS: 1 / 38,
  fastFrameS: 1 / 58,
  minRatio: 0.55,
  step: 0.15,
  lowRatio: 0.72,
  shadowIntervalS: 1 / 20,
  refreshM: 0.45,
}
export const ROAD_RULES = {
  warningM: 100,
  townM: 400,
  trafficM: 600,
  removeM: 800,
  shiftS: 45,
  repairL: 1,
  buildingM: 1.7,
  cratesBruise: 0.005,
  basketBruise: 0.02,
  vanTax: 0.2,
  carryTax: 0.1,
}
