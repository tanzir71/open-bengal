export type XY = { x: number; z: number }
export type Site = XY & {
  id: number
  name: string
  kind: string
  area: string
  bank: boolean
  ry: number
  water: number
  links: [number, number][]
}
export type Deed = { plot: number; era: number; paper: number; paid: number; soldAt?: number }
export type Cause = { plot: number; kind: string; era: number; town?: boolean }
export type History = { seed: string; clocks: number[]; deeds: Deed[]; causes: Cause[] }
export type Plot = {
  id: number
  use: string
  level: number
  sum: number
  P: Record<string, number>
  price: number
  state: string
  deed: Deed | null
  causes: { kind: string; age: number }[]
  motif: string | null
}
