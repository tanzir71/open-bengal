// Thirteen Rivers. It sails the country map itself, so its metres are the country's metres.
import { adapter, pocket } from '../../life/roles'
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => [r.pose.x, r.pose.z],
  when: (r) => 'Day ' + (Math.floor(r.clockS / 1440) + 1),
  lead: (r, who) => void (r.majhi = who === 'm' ? 'majhi' : 'majhi_woman'),
  now: (r) => (r.job ? { text: 'Follow the chart to the next stop', key: 'M' } : { text: 'Moor at the ghat and take a job', key: 'E' }),
  progress: (r) => [r.jobIndex, r.stage, !!r.job, r.boat],
})
