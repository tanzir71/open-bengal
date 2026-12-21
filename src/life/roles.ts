// The trades you can take up. Each is one finished game, untouched, seen through a few fields of its saved run.
// A trade is a folder in src/cousins: cousin.json says what and where it is, adapter.ts reads its run. Nothing else lists them.
// To add one, follow ADDING_A_GAME.md.
import type { Run } from './seam'

export type RoleId = string
/** cousin.json. Read by this page, by vite.config.ts and by the tools in handover/tools */
export interface Cousin {
  /** Lower case, one word. Also the folder name in places/ and public/places/ */
  id: RoleId
  order: number
  /** What the player does there */
  job: string
  place: string
  bn: string
  /** What to do there, for somebody who has never been. One line, 60 letters at most. Shown on arrival */
  goal: string
  /** The three keys that matter first: the key, and what it does */
  keys: string[][]
  /** From reference/ui/icons.js */
  icon: string
  /** Where its pin stands on the regional map: longitude, latitude. May be nudged so pins do not cover each other */
  pin: number[]
  /** Stops where you can take this trade up on foot, from public/world/stops.json */
  stops: string[]
  /** Buttons that start a first run in that game, pressed in order while the lift is shown */
  first: string[]
  /** The button on its pause card that goes back to play. The goal is shown while that button is */
  pause: string
  source: { folder: string; onOwnersPc: string; repo: string; commit: string; live: string }
  /** The first part of its storage keys: <saveKey>.run.a and .run.b */
  saveKey: string
  /** Where its models are, inside its public folder, when not in models/: "ctg-port/models" */
  models?: string
  /** Its own player models, by name. They are swapped for you, in that trade's clothes */
  person?: { m: string; f: string; grow?: number; dye?: Record<string, string> }
  /** gives: public/world is copied from this game. shares: its map chunks are not copied again */
  country?: string
}
/** adapter.ts */
export interface Adapter {
  /** Their own pocket inside the run, if money is used there */
  money?: { get(r: Run): number; set(r: Run, v: number): void; unit: 'Tk' | '₹' }
  /** Where they are on the country map, game metres */
  at(r: Run): [number, number]
  /** Their clock, for the trade card */
  when(r: Run): string
  /** What to do right now, from the run. key: the one key that starts it */
  now(r: Run): { text: string; key?: string }
  /** A few values that change whenever the player gets somewhere. If none has changed for a while, they may be lost */
  progress(r: Run): unknown[]
  /** Makes the run's own lead the person you are */
  lead?(r: Run, who: 'm' | 'f'): void
}
export type Role = Cousin & Adapter
export const adapter = (a: Adapter) => a

export const ROLES: Role[] = []
/** Called once at start by src/cousins/index.ts, or by a test that read the folders itself */
export function register(list: [Cousin, Adapter][]) {
  ROLES.length = 0
  for (const [c, a] of list) ROLES.push({ ...c, ...a })
  ROLES.sort((a, b) => a.order - b.order)
}
export const role = (id: RoleId) => {
  const r = ROLES.find((x) => x.id === id)
  if (!r) throw Error('No cousin called ' + id)
  return r
}

// ---- what adapters are written with
// Country map: 1 game metre = 10 real metres, x east, z south, from 87.6 E 26.6 N.
const K = 8 / 0.0007827533772802145,
  KZ = 8 / 0.0007194562909796304
export const country = (lon: number, lat: number): [number, number] => [(lon - 87.6) * K, (26.6 - lat) * KZ]
/** For a game with its own map: where its 0, 0 is, and how many country metres one of its metres is (real metres / 10) */
export const from = (lon: number, lat: number, scaleX: number, scaleZ = scaleX) => {
  const [x, z] = country(lon, lat)
  return (px: number, pz: number): [number, number] => [x + px * scaleX, z + pz * scaleZ]
}
export const pocket = (unit: 'Tk' | '₹', path: (r: Run) => Run, key: string | number) => ({
  unit,
  get: (r: Run) => path(r)[key] as number,
  set: (r: Run, v: number) => void (path(r)[key] = v),
})
/** Minutes since the first midnight, as the card shows them */
export const dayAndTime = (min: number) => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440
  return `Day ${Math.floor(min / 1440) + 1} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
