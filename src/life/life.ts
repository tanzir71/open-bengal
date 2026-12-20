// One life, many roles. Pure data and pure functions: no page, no clock, no Three.js. Run by tests/stitch.mjs and the bot.
import { readRun, trim, writeRun, type Shelf } from './seam'
import { role, type RoleId } from './roles'

export interface Life {
  version: 1
  seed: string
  /** One person for the whole life, chosen at New life. Only the clothes change with the trade */
  who: 'm' | 'f'
  /** In your pocket while you are a traveller, or between roles */
  purse: { Tk: number; '₹': number }
  /** Who you are now. 'road' is yourself, on foot or aboard */
  role: RoleId | 'road'
  shelves: Partial<Record<RoleId, Shelf>>
  /** What each trade was lent to start with. It stays with the trade */
  float: Partial<Record<RoleId, number>>
  /** How many times you have arrived at each trade, and which kinds of road moment you have met */
  seen: Record<string, number>
  /** Yourself on the road. It waits, like every other role, while you are somebody else */
  road: {
    /** Clock minutes since the first midnight */
    t: number
    stop: string
    ride: { from: string; to: string; model: string; d: number; flow: number } | null
  }
}
export const newLife = (seed: string, who: 'm' | 'f' = 'm'): Life => ({
  version: 1,
  seed,
  who,
  purse: { Tk: 1500, '₹': 0 },
  role: 'road',
  shelves: {},
  float: {},
  seen: {},
  road: { t: 6 * 60 + 40, stop: 'mohakhali', ride: null },
})
export const shelf = (life: Life, id: RoleId) => (life.shelves[id] ??= {})

/** Called before a role's game opens. The purse goes into that game's own pocket, so its shops and prices just work.
 *  False means there is no run yet: let the game start one, then call this again. */
export function enter(life: Life, id: RoleId) {
  const s = shelf(life, id),
    run = readRun(s)
  if (!run) return false
  role(id).lead?.(run, life.who) // some of the games start as a man and some as a woman
  const m = role(id).money
  if (m) {
    life.float[id] ??= m.get(run)
    m.set(run, m.get(run) + life.purse[m.unit])
    life.purse[m.unit] = 0
  }
  writeRun(s, run)
  life.role = id
  return true
}

/** Called after the game has saved and its page is closed. What is above the float comes away with you. */
export function leave(life: Life) {
  const id = life.role
  if (id === 'road') return
  life.role = 'road'
  const s = shelf(life, id),
    run = readRun(s)
  if (!run) return void delete life.float[id] // that run ended there. The next visit starts a fresh one
  trim(s)
  const m = role(id).money
  if (!m) return
  const keep = Math.min(m.get(run), life.float[id] ?? 0)
  life.purse[m.unit] += m.get(run) - keep
  m.set(run, keep)
  writeRun(s, run)
}
