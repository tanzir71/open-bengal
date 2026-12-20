// Kuakata. 10 real metres to a game metre, from the beach. Past home waters the sea is made up, so far trips leave the map.
import { adapter, dayAndTime, from, pocket } from '../../life/roles'
const here = from(90.1197, 21.8211, 1)
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => here(r.boat.x, r.boat.z),
  when: (r) => dayAndTime(r.t),
  lead: (r, who) => void (r.who = who === 'm' ? 'majhi' : 'majhi_woman'),
  now: (r) =>
    r.hold.length
      ? { text: 'Sell the catch before the ice melts', key: 'M' }
      : r.trip
        ? { text: 'Make the trip you promised', key: 'M' }
        : { text: 'Find the fish and put the net down', key: 'E' },
  progress: (r) => [r.earned, r.trips, r.stage, r.hold.length, r.money],
})
