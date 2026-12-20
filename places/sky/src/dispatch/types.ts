import type { Bird, Season, TWISTS, KIT } from '../tuning'
import type { Point, Front } from '../world/world'
export type { Front, Point }
export type Twist = keyof typeof TWISTS
export type Kit = keyof typeof KIT
export type Card = { type: 'heli'; id: Bird } | { type: 'kit'; id: Kit; en: string; line: string }
export type TourOptions = {
  seed: string
  season: Season
  front: string
  guns?: 'on' | 'smoke'
  pilot?: string
}
export type Tour = Required<TourOptions> & {
  start?: string
  day: number
  daysHere: number
  recentFronts: string[]
  lastBig: string | null
  heli: Bird
  kit: Kit[]
  marks: number
  score: number
  streak: number
  bestStreak: number
  leftFuel: Record<string, Record<string, number>>
  parkAt: string | null
  stats: {
    days: number
    held: number
    lost: number
    landed: number
    home: number
    wounded: number
    tasks: number
    kept: number
    wrecks: number
    close: number
    metres: number
  }
  track: number[][]
  over: { front: string; day: number; why: string } | null
}
export type Contact = { t: number; post: string; strength: number; fallS: number }
export type Job = {
  id: string
  kind: string
  t: number
  post: string
  worth: number
  deadlineS: number
  at?: Point
  searchM?: number
  people?: number
  big?: boolean
  strength?: number
  stages: {
    verb: string
    site?: string
    teams?: number
    s?: number
    people?: number
    crates?: number
    to?: string
  }[]
}
export type Task = Job & {
  stage: number
  doneN: number
  holdS: number
  leftS: number
  teams?: number
  aboard?: number
  home?: number
  won?: boolean
}
export type Post = {
  id: string
  teams: { onS: number }[]
  hold: number
  contact: null | { strength: number; fallS: number; pushS: number; forS: number; pinnedS?: number }
  ammoLow: boolean
  wounded: number
  woundedS: number
  lost: boolean
  leaving: number
  hurtS: number
  hurtDone?: boolean
  walked?: number
  broken?: boolean
}
export type Cabin = Point & {
  at: string
  fuelL: number
  hull: number
  teams: number
  tired: number
  wounded: number
  people: number
  crates: number
  drums: number
  loaded: boolean
}
export type Day = {
  plan: ReturnType<typeof import('./plan').planDay>
  t: number
  over: boolean
  posts: Post[]
  camps: Record<string, { ready: number; resting: number[] }>
  fuel: Record<string, number>
  tasks: Task[]
  done: Task[]
  promises: { post: string; leftS: number }[]
  queue: { contacts: Contact[]; tasks: Job[]; trucks: { t: number; litres: number }[] }
  heli: Cabin
  stats: {
    landed: number
    held: number
    lost: number
    home: number
    wounded: number
    litres: number
    metres: number
    legs: number
    empty: number
    broken: number
    kept: number
  }
}
export type Event = {
  kind: string
  post?: string
  strength?: number
  litres?: number
  n?: number
  task?: string
  type?: string
  pts?: number
  marks?: number
}
export type Location = Point & { kind: string; en: string; id: string }
export type Call = {
  kind: string
  site: string
  en: string
  leftS: number
  flyS: number
  litresOut: number
  km: number
  late: boolean
  worth: number
  teams?: number
  hold?: number
  people?: number
  big?: boolean
  stage?: number
}
