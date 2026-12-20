import type { Dish } from './kitchen'
export type Amounts = Record<string, number>
export type Plan = {
  slot: number
  type: string
  district: string
  pitch: number
  hours: number[]
  big: boolean
  id?: string
  est?: { take: number; plates: number }
  order?: { dish: Dish; n: number; by: number; pay: number; done?: boolean }
  crowd?: number
  tip?: string | null
  lend?: string
}
export type Day = {
  day: number
  month: number
  inMonth: number
  season: string
  weekend: boolean
  sky: string
  wet: number[]
  market: Amounts
  on: { id: string; at: string | null; hour: number | null }[]
  heat: number
}
export type Person = {
  id: string
  at: number
  u: number
  who: string
  dish: Dish
  n: number
  chicken: boolean
  ceiling: number
  patienceS: number
  pays: string
  odd: number
}
export type Pose = { x: number; z: number; yaw: number }
export type Start = { seed: string; season: string; home: number; homeDistrict: string; who?: string }
export interface Run extends Start {
  who: string
  day: number
  marks: number
  money: number
  earned: number
  monthEarned: number
  best: number
  streak: number
  own: string[]
  helper: boolean
  lent?: boolean
  legs: number
  gas: number
  stock: Amounts
  board: Record<Dish, number>
  name: Amounts
  regulars: Amounts
  recent: { districts: string[]; big: string[] }
  plan: Plan | null
  hour: number | null
  pitch: number
  openState: string
  pose: Pose | null
  safePose: Pose | null
  today: Amounts | null
  log: number[]
  stats: {
    days: number
    plates: number
    perfect: number
    burnt: number
    walked: number
    metres: number
    months: number
    bestDay: number
    bestStreak: number
    orders: number
  }
  over: null | { day: number; why: string }
}
export type Shift = Run & { plan: Plan; hour: number; today: Amounts }
