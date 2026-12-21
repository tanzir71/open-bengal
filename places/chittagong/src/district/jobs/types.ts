import type { makeRng } from './rng'
import type { Point, Berth, Block } from '../world/types'
export interface Site extends Point {
  id: number
  key: string
  name: string
  kind: string
  board: number[]
  links: number[][]
  wlinks?: number[][]
  blocks: Block[]
  berths: Berth[]
  ghat: Point
  yard: any
  crossing: { m: number }
  pontoons: number[][]
  ships: Point[]
}
export interface Stage extends Point {
  kind: string
  site: number
  radiusM: number
  p: Record<string, any>
}
export interface Job {
  id: string
  type: string
  slot: number
  stages: Stage[]
  p: Record<string, any>
  heat: number
  season: string
  twists: string[]
  expectedS: number
  metres: number
  big: boolean
  tryout: string | null
  pay: number
  score: number
  timeLimitS: number | null
  highWater: { min: number; heightM: number } | null
  area?: string
  people: number
  moves: number
}
export interface Build {
  sites: Site[]
  ctx: Run
  rng: ReturnType<typeof makeRng>
  loose: boolean
  here: Site
  heat: number
  season: string
}
export interface Run {
  seed: string
  who: string
  season: string
  siteId: number
  storms: boolean
  jobIndex: number
  reroll: number
  punches: number
  money: number
  score: number
  streak: number
  bestStreak: number
  min: number
  phase: number
  tickets: string[]
  tools: { boots: number; gloves: number; headlamp: number; radio: number; bike: number }
  needs: { energy: number; fuel: number }
  dues: { next: number; paid: number; short: number }
  aboard: Record<string, number>
  recent: { types: string[]; sites: number[]; areas: string[] }
  job: Job | null
  stage: number
  stageProgress: number
  jobClockS: number
  sim: any
  logbook: { ship: string; berth: string; moves: number; day: number; seed: string }[]
  pose: any
  safePose: any
  stats: Record<string, number>
  over: { siteId: number; why: string } | null
}
