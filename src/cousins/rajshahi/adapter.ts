// Madhumas. Its map swells around its 21 places, so its own lens turns a position back into longitude and latitude.
import { adapter, country, pocket } from '../../life/roles'
import { lens } from '../../../places/rajshahi/src/jobs/lens'
const DATES = ['10 Feb', '24 Feb', '12 Mar', '5 Apr', '22 Apr', '8 May', '15 May', '22 May', '25 May', '30 May', '10 Jun', '15 Jun', '24 Jun', '5 Jul', '15 Jul', '10 Sep']
export default adapter({
  money: pocket('Tk', (r) => r, 'money'),
  // No pose before the first step: stand them at the pin, Rajshahi
  at: (r) => {
    const p = r.pose ?? r.safePose
    const [lon, lat] = p ? lens.toLonLat(p.x, p.z) : [88.6, 24.37]
    return country(lon, lat)
  },
  when: (r) => `Season ${r.season} · ${DATES[r.day] ?? 'Day ' + (r.day + 1)}`,
  lead: (r, who) => void (r.who = who === 'm' ? 'man' : 'woman'),
  now: (r) =>
    r.job
      ? { text: 'Follow the gold line to the next stop', key: 'M' }
      : { text: 'Your trees are the first card on the board', key: 'E' },
  progress: (r) => [r.jobIndex, r.stage, r.stageProgress, r.day, r.stats.kgSold],
})
