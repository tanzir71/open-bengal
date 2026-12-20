// Two Leaves. Its map swells around its places, so this is right to within a few kilometres only.
import { adapter, from, pocket } from '../../life/roles'
const here = from(90.955, 25.262, 1)
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => here(r.pose.x, r.pose.z),
  when: (r) => r.stats.jobs + (r.stats.jobs === 1 ? ' job done' : ' jobs done'),
  lead: (r, who) => void (r.who = who === 'm' ? 'man' : 'woman'),
  now: (r) => (r.job ? { text: 'Follow the gold line to the next stop', key: 'T' } : { text: 'Open the jobs and choose one', key: 'J' }),
  progress: (r) => [r.jobIndex, r.stage, r.stageProgress, r.cards.length],
})
