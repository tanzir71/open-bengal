import type { Place, Id, Point } from '../world'
import type { Body } from '../sim/motion'
import type { Ride, RIDE } from '../tuning'
export type By = 'road' | 'water'
export type Fuel = 'diesel' | 'octane'
export type Site = Place & {
  area: string
  camp: boolean
  short?: string
  key: string
  land: Point
  x: number
  z: number
  gate: string
  step: number
  roadTo?: [number, number][]
  water?: Record<string, [number, number][]>
}
export type Stage = {
  kind: string
  site: Id
  by: By
  x: number
  z: number
  radiusM: number
  p: Record<string, any>
}
export type Draft = {
  stages: Stage[]
  metres: Partial<Record<By, number>>
  by: By
  p: Record<string, any>
  people?: number
  area?: string
  kg?: number
  timed?: boolean
  tight?: boolean
  views?: number
  extra?: number
  guide?: boolean
  catchKg?: number
  flat?: number
  night?: number
}
export interface Job extends Omit<Draft, 'night' | 'people'> {
  type: string
  slot: number
  id: string
  pay: number
  people: number
  night: boolean
  km: number
  timeLimitS: number | null
  expectedS: number
  twists: string[]
  litres: Record<string, number>
  heat: number
  totalM: number
}
export type Setup = { seed: string; who?: string; siteId: Id; day?: number }
export interface Run extends Required<Setup> {
  startDay: number
  hour: number
  level: number
  jobIndex: number
  reroll: number
  money: number
  earned: number
  marks: number
  paidDays: number
  owns: Record<By, Ride>
  parked: Record<By, Id>
  fuel: Record<Fuel, number>
  cans: number
  wood: number
  food: number
  fish: number
  rui: number
  ice: boolean
  hull: number
  rest: number
  aboard: { people: number; guide: boolean; fisher: boolean }
  comfort: number
  recent: { types: string[]; sites: Id[]; areas: string[] }
  job: Job | null
  stage: number
  jobClockS: number
  cards: Record<string, number>
  unsold: number
  told: Id[]
  sold: Record<Id, number>
  found?: string[]
  heat?: number
  flood?: number
  unsafe?: boolean
  guestMood?: number
  lastCamp?: Id
  camp?: import('../sim/night').Camp
  cast?: ReturnType<typeof import('./fishing').newCast>
  casts?: number
  dusk?: number
  jobKg?: number
  gatherS?: number
  catchShare?: number
  nightReport?: string
  bought?: Record<string, number>
  reserve?: Record<Fuel, number>
  unbilled?: Record<By, number>
  heard?: string
  waitS?: number
  pose: Body | null
  safePose: Body | null
  stats: {
    jobs: number
    late: number
    people: number
    metres: number
    kg: number
    nights: number
    dry: number
  }
  over: null | { siteId: Id; day: number }
  last?: { due: number; paid: boolean }
}
export type Ctx = Run & {
  has: Record<By, boolean>
  ride: Record<By, (typeof RIDE)[Ride]>
  areaOf?: (id: Id) => string
}
export type Atlas = ReturnType<typeof import('./atlas').makeAtlas>
export type Rng = ReturnType<typeof import('./rng').makeRng>
