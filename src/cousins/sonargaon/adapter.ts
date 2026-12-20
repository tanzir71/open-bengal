// Sonargaon. 2 real metres to a game metre. Coins of other years never leave their year: only the 2026 purse is yours outside.
import { adapter, from, pocket } from '../../life/roles'
const here = from(90.60425, 23.65585, 0.2)
export default adapter({
  money: pocket('Tk', (r) => r.purse, 4),
  at: (r) => here(r.thread?.x ?? 0, r.thread?.z ?? 0),
  when: (r) => [1412, 1586, 1905, 1978, 2026, 2071][r.era] + '',
  lead: (r, who) => void (r.who = who),
  now: (r) =>
    r.job
      ? { text: 'Finish the job, then follow the thread home', key: 'M' }
      : r.era === 4
        ? { text: 'Go to the loom and throw it to another year', key: 'E' }
        : { text: 'Earn this year’s coins and put them in land', key: 'J' },
  progress: (r) => [r.throws, r.era, r.jobIndex, r.stage, r.deeds.length, r.cart.length],
})
