import type { Pot } from './bhar'
export type Kind = Pot['kind']
export type Size = Pot['size']
export type Mix = Partial<Record<Size, number>>
export type Beej = { strength: number; line: number; bought?: boolean; broke?: boolean }
export type Batch = {
  kind: Kind
  litres: number
  beej: number
  cream: number
  topUp: boolean
  scorch: number
  thick: number
  soraEq: number
}
export type Day = {
  day: number
  month: number
  inMonth: number
  season: string
  ramadan: boolean
  eid: boolean
  weekend: boolean
  sky: string
  wet: number[]
  milk: { price: number; supply: number; potFactor?: number }
  pots: number
  on: { id: string; at: string | null; hour: number | null }[]
  heat: number
  temp: number
}
export type Order = {
  kind: Kind
  size: Size
  tied: boolean
  n: number
  by: number
  pay: number
  done?: boolean
}
export type Plan = {
  id: string
  slot: number
  type: string
  big: boolean
  district: string
  pitch: number | null
  route: number[]
  hours: [number, number]
  crowd?: number
  lend?: string
  name?: string
  sizes?: number[]
  travel?: number
  far?: string
  tip?: string | null
  order?: Order
  est: { take: number; pots: number }
  batch: { litres: number; kinds: Record<string, number>; mix: Mix }
}
export type Customer = {
  id: string
  at: number
  u: number
  who: string
  kind: Kind
  size: Size
  n: number
  tie: boolean
  ceiling: number
  patienceS: number
  unsure: boolean
  odd: number
}
export type Pose = { x: number; z: number; yaw: number }
export type Today = {
  sales: number
  tips: number
  spent: number
  pots: number
  walked: number
  lost: number
  waste: number
  hours: number
  order: number
  milk: number
  cha?: number
}
export type Run = {
  mode?: 'foot' | 'van' | 'shop'
  who: string
  season: string
  seed: string
  home: number
  homeDistrict: string
  day: number
  marks: number
  money: number
  account: number
  earned: number
  monthEarned: number
  streak: number
  own: string[]
  helper: boolean
  hired?: boolean
  lent?: string | null
  shoulders: number
  beej: Beej
  stock: Pot[]
  setting: { pots: Pot[]; why: string[]; warm: number; day: number } | null
  board: Record<Kind, number>
  name: Record<string, number>
  regulars: Record<string, number>
  recent: { districts: string[]; big: string[] }
  plan: Plan
  next: Plan | null
  hour: number
  pitch: number
  state: string
  pose: Pose
  safePose: Pose | null
  today: Today
  log: number[]
  stats: Record<string, number>
  over: { why: string; day: number } | null
}
export type Month = {
  due: number
  rent: number
  milk: number
  earned: number
  ok: boolean
  spare: number
  short: number
  home?: number
}
