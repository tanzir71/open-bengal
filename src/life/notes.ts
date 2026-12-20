// What the player is told about where they are and what to do. Pure. Three moments, one voice:
//   arriving   a lower third, every time the goal changes
//   reminding  one quiet line, only if they look lost (lost.ts decides)
//   paused     the same goal, for as long as the pause card is up
// The words for a trade come from its cousin.json and adapter.ts, so a new game brings its own.
import { role, type RoleId } from './roles'
import type { Run } from './seam'

export interface Note {
  kind: 'arrive' | 'remind' | 'pause'
  /** An icon from icons.ts */
  icon?: string
  bn?: string
  place?: string
  job?: string
  goal: string
  keys: string[][]
  primaryKey?: string
  /** Seconds on screen. 0 stays until it is taken away */
  stayS: number
}
export const NOTE = { firstS: 9, againS: 5, remindS: 6 }

/** visits: how many times they have been here before */
export function arriving(id: RoleId, run: Run | null, visits: number): Note {
  const c = role(id),
    about = { kind: 'arrive' as const, icon: c.icon, bn: c.bn, place: c.place, job: c.job }
  if (!visits || !run) return { ...about, goal: c.goal, keys: c.keys, stayS: NOTE.firstS }
  // Somebody who has been here needs to know where they were, not how it works
  const now = c.now(run)
  return { ...about, job: c.when(run), goal: now.text, keys: named(id, now.key), stayS: NOTE.againS }
}
/** nth: 1 says what, 2 and later also says which key */
export function reminding(id: RoleId, run: Run, nth: number): Note {
  const now = role(id).now(run)
  return { kind: 'remind', goal: now.text, keys: nth > 1 ? named(id, now.key) : [], stayS: NOTE.remindS }
}
export function paused(id: RoleId, run: Run | null): Note {
  const c = role(id)
  return {
    kind: 'pause',
    icon: c.icon,
    bn: c.bn,
    place: c.place,
    job: c.job,
    goal: run ? c.now(run).text : c.goal,
    keys: c.keys,
    stayS: 0,
  }
}
const named = (id: RoleId, key?: string) => (key ? [role(id).keys.find(([k]) => k === key) ?? [key, '']] : [])

/** The road has no cousin.json, so its words are here. Milestones 2 to 5 add to this list */
export const ROAD: Record<string, Pick<Note, 'icon' | 'job' | 'goal' | 'keys'>> = {
  call: {
    icon: 'bus',
    job: 'Pulling in',
    goal: 'Step down now or stay aboard for the next stop',
    keys: [
      ['E', 'Get down'],
      ['Z', 'Leave now'],
    ],
  },
  down: {
    icon: 'pin',
    job: 'Stop requested',
    goal: 'Get down at the next stop. Press E to stay aboard',
    keys: [['E', 'Stay aboard']],
  },
  board: {
    icon: 'ticket',
    job: 'Departures',
    goal: 'Choose a destination and buy a seat',
    keys: [
      ['1–5', 'Buy'],
      ['Esc', 'Walk'],
    ],
  },
  sleep: { icon: 'bed', job: 'Asleep', goal: 'Rest until your stop or wake up with Z', keys: [['Z', 'Wake up']] },
  coach: {
    icon: 'bus',
    job: 'Window seat',
    goal: 'Sleep to your stop, or see who sits down beside you',
    keys: [
      ['Z', 'Sleep'],
      ['E', 'Get down'],
      ['K', 'Map and trades'],
    ],
  },
  stop: {
    icon: 'pin',
    job: 'On foot',
    goal: 'Walk with WASD, find a ride or take a job',
    keys: [
      ['E', 'Departures'],
      ['J', 'Take a job'],
      ['T', 'Truck'],
      ['K', 'Map and trades'],
    ],
  },
  tea: {
    icon: 'tea',
    job: 'Tea break',
    goal: 'Eat or ask for work before the bus leaves',
    keys: [
      ['J', 'Take a job'],
      ['Z', 'Leave now'],
    ],
  },
  hawker: {
    icon: 'food',
    job: 'Hawker',
    goal: 'Buy an egg or water before the hawker gets down',
    keys: [
      ['1', 'Egg'],
      ['2', 'Water'],
    ],
  },
  seatmate: {
    icon: 'bag',
    job: 'An errand',
    goal: 'Carry a lunch box to the end of the line',
    keys: [
      ['Enter', 'Take it'],
      ['X', 'Pass'],
    ],
  },
  crossing: { icon: 'train', job: 'Level crossing', goal: 'Wait for the train to pass', keys: [] },
  puncture: { icon: 'tyre', job: 'Puncture', goal: 'Hold the lamp to help change the tyre', keys: [['E', 'Help']] },
  fog: { icon: 'fog', job: 'Mist', goal: 'Slow down and follow the edge of the road', keys: [] },
  cargo: {
    icon: 'bag',
    job: 'Delivery',
    goal: 'Check the destination and choose a ride for the load',
    keys: [['J', 'Your load']],
  },
  delivered: { icon: 'check', job: 'Delivered', goal: 'Check your pay or find another job', keys: [['J', 'Work']] },
  roadside: {
    icon: 'truck',
    job: 'On the shoulder',
    goal: 'Walk along the shoulder or climb back on',
    keys: [['E', 'Climb back on']],
  },
  sacks: { icon: 'bed', job: 'On the sacks', goal: 'Rest on the load until the next stop', keys: [['Z', 'Sleep']] },
  gap: {
    icon: 'truck',
    job: 'Passing',
    goal: 'Wave him past while the way is clear, or hold him back',
    keys: [
      ['A', 'Hold'],
      ['D', 'Go'],
    ],
  },
  rain: { icon: 'rain', job: 'Rain', goal: 'Pull the sheet over the load', keys: [['R', 'Cover']] },
  shift: { icon: 'bag', job: 'Loose load', goal: 'Tighten the ropes before the load spills', keys: [['R', 'Tighten']] },
  helper: {
    icon: 'truck',
    job: 'Truck helper',
    goal: 'Call the gaps and keep the load tied',
    keys: [
      ['A', 'Hold him'],
      ['D', 'Wave him past'],
      ['R', 'Ropes'],
    ],
  },
  driver: {
    icon: 'truck',
    job: 'Truck driver',
    goal: 'Bring the load in whole. Your helper calls the gaps',
    keys: [
      ['W A S D', 'Drive'],
      ['Space', 'Brake'],
      ['H', 'Horn'],
    ],
  },
  ghat: {
    icon: 'ship',
    job: 'River crossing',
    goal: 'Take the ferry with your ride or go ashore',
    keys: [['E', 'Board']],
  },
  walk: { icon: 'passport', job: 'Border', goal: 'Follow the lane to the coach on the other side', keys: [] },
  padma: {
    icon: 'ship',
    job: 'Padma Bridge',
    goal: 'Look down at the launches below the bridge',
    keys: [['C', 'Look round']],
  },
  ferry: {
    icon: 'ship',
    job: 'On the ferry',
    goal: 'Stretch your legs. The bus leaves when the ramp drops',
    keys: [
      ['W A S D', 'Walk'],
      ['Z', 'Rest'],
      ['C', 'Look round'],
    ],
  },
  border: {
    icon: 'passport',
    job: 'On foot',
    goal: 'Show the passport, change money, walk across',
    keys: [
      ['E', 'Change money'],
      ['Enter', 'Cross'],
      ['K', 'Map and trades'],
    ],
  },
}
