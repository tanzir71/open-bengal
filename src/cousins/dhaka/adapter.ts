// Make Way Dhaka. Its map is 2 real metres to a game metre.
import { adapter, dayAndTime, from, pocket } from '../../life/roles'
const here = from(90.33, 23.885, 0.20067, 0.2008)
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => here(r.pose.x, r.pose.z),
  when: (r) => dayAndTime(r.t),
  lead: (r, who) => void (r.driver = who === 'm' ? 'rahim' : 'rima'),
  now: (r) =>
    r.aboard.length
      ? { text: 'Get them to a hospital that can treat them', key: 'M' }
      : r.taken
        ? { text: 'Reach the caller before the clock runs out', key: 'R' }
        : { text: 'Open the calls and choose who to go to', key: 'Tab' },
  progress: (r) => [r.trips, r.taken, r.aboard.length, r.stats.calls],
})
