// Rangamati. 5 real metres to a game metre.
import { adapter, dayAndTime, from, pocket } from '../../life/roles'
const here = from(92.025, 22.998, 0.49773, 0.50201)
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => here(r.pose.x, r.pose.z),
  when: (r) => dayAndTime((r.day - r.startDay) * 1440 + r.hour * 60),
  lead: (r, who) => void (r.who = who === 'm' ? 'driver' : 'driver_woman'),
  now: (r) => (r.job ? { text: 'Follow the gold line to the next stop', key: 'M' } : { text: 'Stop at a jetty and take a job', key: 'E' }),
  progress: (r) => [r.jobIndex, r.stage, r.earned, r.siteId],
})
