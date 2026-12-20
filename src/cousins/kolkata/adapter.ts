// Garam Tawa. 6 real metres to a game metre. Rupees, kept apart from taka.
import { adapter, from, pocket } from '../../life/roles'
const here = from(88.3515, 22.5645, 0.6)
export default adapter({
  money: pocket('₹', (r) => r.run, 'money'),
  at: (r) => here(r.run.pose?.x ?? 0, r.run.pose?.z ?? 0),
  when: (r) => 'Day ' + (r.run.day + 1),
  lead: (r, who) => void (r.run.who = who === 'm' ? 'vendor' : 'vendor_woman'),
  now: (r) =>
    r.screen === 'board'
      ? { text: 'Choose where to sell today' }
      : r.screen === 'market'
        ? { text: 'Buy what today will need, then go to your spot' }
        : r.open
          ? { text: 'Cook what they ask for, while it is hot', key: 'Space' }
          : { text: 'Push the cart to your spot and open it', key: 'E' },
  progress: (r) => [r.run.day, r.screen, r.open, r.run.stats.plates],
})
