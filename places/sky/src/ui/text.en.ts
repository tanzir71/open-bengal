import type { Event, Call } from '../dispatch/types'
// What the radio says. Short, calm, no codes a player has to learn. Bangla goes in text.bn.js with the same keys.
import { KIT, SEASONS, TWISTS } from '../tuning.js'
const mmss = (s: number) =>
  s === Infinity
    ? 'holding'
    : `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
const n = (k: number | undefined, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`
export const T = {
  time: mmss,
  season: (s: keyof typeof SEASONS) => SEASONS[s],
  twist: (t: keyof typeof TWISTS) => TWISTS[t].en,
  card: (c: { id: keyof typeof KIT }) => [KIT[c.id].en, KIT[c.id].line],
  call: {
    reinforce: (c: Call) => `Needs ${n(c.teams, 'team')}`,
    wounded: (c: Call) => `${n(c.people, 'wounded soldier')}`,
    pull_out: () => 'Leaving the post. Pick them up',
    ammo: () => 'Out of ammunition. Drop a crate',
    villagers: (c: Call) => `${n(c.people, 'villager')} to bring out`,
    crew_down: (c: Call) => `Helicopter down, ${c.people} aboard`,
    rooftops: (c: Call) => `${n(c.people, 'person', 'people')} on rooftops`,
    cut_off: () => 'Cut off. Three teams before dark',
    hostages: (c: Call) => `${n(c.people, 'hostage')} in the trees`,
    flood_night: (c: Call) => `Flood. ${n(c.people, 'person', 'people')} on an embankment`,
  },
  stage: {
    land: 'Land a team',
    hold: 'Hold while they go in',
    board: 'Wait for everyone',
    find: 'Look for the flare',
    lift: 'Hover and lift them',
    deliver: 'Take them home',
    drop: 'Fly over and drop',
  },
  radio: {
    contact: (e: Event, name: string) =>
      `${name} here. They are in the trees. We need ${n(Math.max(1, e.strength! - 1), 'team')}.`,
    held: (_e: Event, name: string) => `${name} here. They have gone. Thank you.`,
    lost: (_e: Event, name: string) => `${name} is leaving. Come and get us.`,
    walked: (_e: Event, name: string) => `${name} walked out. All safe.`,
    wounded: (e: Event, name: string) => `${name} here. ${n(e.n, 'wounded', 'wounded')}. Please hurry.`,
    wounded_by_road: (_e: Event, name: string) => `${name}: the wounded left by road.`,
    truck: (e: Event) => `Fuel truck in. ${e.litres} litres.`,
    promise_broken: (_e: Event, name: string) => `${name} here. You said you were coming.`,
    task: () => 'New call on the board.',
    task_lost: () => 'Too late for that one.',
    task_done: () => 'Everyone is out. Well flown.',
    day_over: () => 'That is the day. Come home.',
    tour_over: () => 'The line is broken. Come home.',
    low_fuel: () => 'Low fuel. Pick a pump now.',
    too_heavy: () => 'Too heavy. Leave a team or pump out fuel.',
  },
}
