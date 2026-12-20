// Postcards. Each place has a few moments worth a picture, and some come once a year. Pure.
import { season } from './calendar.js'
import type { Site } from './types'
type Moment = { hour: number; sky: string; moon: number; camping?: boolean }
const is: Record<string, (c: Moment & { S: ReturnType<typeof season> }) => boolean> = {
  dawn: (c) => c.hour >= 5 && c.hour < 7.5,
  day: (c) => c.hour >= 7.5 && c.hour < 16.5,
  dusk: (c) => c.hour >= 16.5 && c.hour < 19,
  night: (c) => c.hour >= 19 || c.hour < 5,
  fog: (c) => c.sky === 'fog' && c.hour < 9,
  rain: (c) => c.sky === 'rain',
  flood: (c) => c.S.falls === 1,
  under: (c) => c.S.bridgeUnder,
  low: (c) => c.S.level < 0.12,
  full: (c) => c.S.level > 0.9,
  newMoon: (c) => c.moon < 0.15,
}
/** By place key, then by kind of spot. [name, when]. `when` joins moments with +. Order matters: the rarest first. */
export const CARDS: Record<string, [string, string][]> = {
  shuvolong_fall: [
    ['Shuvolong in flood', 'flood+day'],
    ['Shuvolong after rain', 'rain'],
    ['The dry cliff', 'low'],
  ],
  hanging_bridge: [
    ['Bridge under water', 'under'],
    ['Bridge in fog', 'fog'],
    ['Bridge at dusk', 'dusk'],
  ],
  berannye: [
    ['Berannye in fog', 'fog'],
    ['Lamps on the deck', 'night'],
    ['Berannye jetty', 'day'],
  ],
  bargee: [
    ['Bargee lamps', 'dusk'],
    ['First light at Bargee', 'dawn'],
  ],
  love_point: [
    ['Lake on both sides', 'full+day'],
    ['Love Point at dusk', 'dusk'],
  ],
  phuromon: [
    ['Phuromon above cloud', 'fog'],
    ['The whole lake', 'day'],
  ],
  kattali: [
    ['Lamp boats', 'newMoon+night'],
    ['Kattali at dawn', 'dawn'],
  ],
  fishery_ghat: [['Fish at dawn', 'dawn']],
  rajban_vihara: [['Gold over the water', 'dawn']],
  barkal: [['The gorge', 'day']],
  shuvolong_bazar: [['The old river', 'low']],
  fall: [
    ['in flood', 'flood'],
    ['after rain', 'rain'],
  ],
  valley: [
    ['in fog', 'fog'],
    ['at dusk', 'dusk'],
  ],
  camp: [
    ['fire', 'night'],
    ['sunrise', 'dawn'],
  ],
}
/** The best card for this place and moment, or null. c: { hour, sky, moon }. Places past the map use the list for their kind, with their own name in front. */
export function cardFor(p: Site, day: number, c: Moment) {
  const C = { ...c, S: season(day) },
    own = CARDS[p.key],
    l = own || CARDS[p.spot] || (c.camping ? CARDS.camp : null)
  if (!l) return null
  const hit = l.find(([, w]) => w.split('+').every((k) => is[k](C)))
  return hit
    ? {
        name: own ? hit[0] : `${p.short || p.en} ${hit[0]}`,
        when: hit[1],
        once: /under|low|newMoon/.test(hit[1]),
      }
    : null
}
