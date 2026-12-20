// Every number the job loop uses. Change it here, never in the logic. The bot has played these; no person has.
export const START = { money: 500, day: 22, hour: 6, octane: 3, diesel: 6, wood: 2, food: 2, hull: 1 } // day 22 is the first half of November: lake high, sky clear, fishing open
export const CLOCK = { hourS: 60, nightS: 30, dawn: 5.5, dusk: 18, dark: 19, jomaHour: 6, yearDays: 24 } // an hour takes 60 seconds by day and 30 by night, so a day and a night take 19 minutes. A year is 24 days
export const RIDE = {
  // mps: game metres a second. use: litres for each 1,000 game metres (5 real km). seats: visitors or villagers
  cng: { en: 'CNG', mps: 13, cruise: 18, tank: 4, use: 0.45, fuel: 'octane' as const, seats: 3, loadKg: 120 },
  boat: {
    en: 'Engine boat',
    mps: 9,
    cruise: 14,
    tank: 9,
    use: 0.9,
    fuel: 'diesel' as const,
    seats: 6,
    loadKg: 900,
  },
  tour: {
    en: 'Tour boat',
    mps: 10,
    cruise: 15,
    tank: 14,
    use: 1.2,
    fuel: 'diesel' as const,
    seats: 12,
    loadKg: 700,
    price: 14000,
  },
  speed: {
    en: 'Speedboat',
    mps: 17,
    cruise: 24,
    tank: 14,
    use: 3.2,
    fuel: 'diesel' as const,
    seats: 5,
    loadKg: 150,
    price: 26000,
  },
}
export const FUEL = { octane: 165, diesel: 135, jar: 1.25, hand: 5 } // Tk a litre, the real pump prices of December 2026. jar: bottles in a bazar cost about this much more. hand: litres in a jerrycan
export const HEAT = {
  at: (n: number) => Math.min(4.2, 1 + 0.8 * Math.log(1 + n / 4)),
  breatherEvery: 5,
  breather: 0.6,
  offers: [0.6, 0.9, 1.15],
  maxTwists: 3,
}
export const JOMA = {
  at: (n: number) => Math.round(Math.min(9000, 700 * (1 + 0.14 * n)) / 10) * 10,
  marks: 3,
} // what the owner is paid every dawn. Three marks in the book and the keys go back
export const LIMITS = { slackMin: 1.35, slackMax: 2.1, maxJobS: 11 * 60, minLegM: 250, maxBigS: 16 * 60 }
export const PACE = { average: 0.85, boardS: 8, viewS: 16, loadS: 10 } // average: share of the speed halfway between mps and cruise that a person keeps up
export const MEMORY = { types: 2, sites: 5, areas: 3 }
export const PAY = {
  cng: 150,
  boat: 270,
  base: { cng: 50, boat: 90 },
  heatBonus: 0.18,
  round: 10,
  tip: 0.4,
  perView: 90,
  night: 1.5,
  bigBase: 420,
  perNight: 260,
}
export const FISH = { priceKg: 95, iceLoss: 0.08, warmLoss: 0.22, rui: 260, ruiKg: [2, 4] as const } // Tk a kilo for mixed small fish at the landing, and for a big rui, which only a perfect lift brings up. Loss is the share of value gone for every hour after sunrise
export const SHOP = {
  food: 80,
  meals: 2,
  wood: 40,
  maxWood: 4,
  ice: 60,
  can: 150,
  maxCans: 4,
  repair: 45,
  card: 120,
} // Tk. repair: for each tenth of the hull. card: paid once for a new postcard, at any bazar
export const HELP = { pushMps: 1.2, paddleMps: 2.1, litreTk: 220, towTk: [200, 400], gatherS: 6, askMin: 10 } // dry tank: push the CNG, paddle the boat, buy a litre from a driver who stops, or be towed. gatherS: seconds for a bundle of wood. askMin: what Ask around costs, in minutes of the day
export const COMFORT = { start: 0.8, brake: 0.05, turn: 0.035, bump: 0.14, calm: 0.006, honk: 0.02 }
export const SAVE = { key: 'rangamati', everyS: 20, keepRuns: 50, version: 1 }

export type Ride = keyof typeof RIDE
export const DRIVE = {
  hz: 60,
  turnDegS: { cng: 95, boat: 70, tour: 55, speed: 95 },
  riseS: { cng: 1.6, boat: 1.8, tour: 2.4, speed: 1.2 },
  brakeMps2: 6,
  wetBrakeMps2: 3.5,
  cruiseS: 1.5,
  clearM: 120,
  stopM: 24,
  stopMps: 1.4,
  offRoadMps: 4,
  edgeM: 12,
  halfRoadM: 4,
  shoreM: 1,
  kmPerM: 0.005,
  trafficSpacingM: 24,
  findM: 25,
  towM: 13,
  towFactor: 0.65,
  burnBatchM: 20,
}
export const WEATHER = {
  warningM: 112,
  herdStopM: 52,
  herdS: 72,
  warningS: 20,
  reactS: 3,
  floodPerS: 0.06,
  bailPerS: 0.09,
}
export const NIGHT = {
  atHour: 18,
  lastHour: 30,
  shoreM: 38,
  castM: 12,
  shoreCatchKg: 1,
  supperS: 30,
  fireH: 3,
  releaseS: 12,
}
export const VIEW = {
  tileM: 160,
  roadM: 38,
  boatM: 58,
  cruiseM: 80,
  campM: 29,
  netM: 36,
  facetM: 2,
  nearM: 36,
  midM: 65,
  farM: 115,
}
