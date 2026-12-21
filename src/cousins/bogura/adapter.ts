// Doi Pata. 6 real metres to a game metre, from Satmatha. Taka. The saved body is { run, screen, ... }.
import { adapter, from, pocket } from '../../life/roles'
const here = from(89.373, 24.8481, 0.6)
// run.state is the moment of the day. Doi Pata keeps these four names for Open Bengal
const NOW: Record<string, { text: string; key: string }> = {
  evening: { text: 'Choose tomorrow at the tea stall', key: '1' },
  night: { text: 'Boil the milk down and add the beej', key: 'Space' },
  dawn: { text: 'Lift the domes and load the bhar', key: 'Enter' },
}
export default adapter({
  money: pocket('Tk', (r) => r.run, 'money'),
  // pose is null at night and on far jobs: they stand at Satmatha
  at: (r) => here(r.run.pose?.x ?? 0, r.run.pose?.z ?? 0),
  when: (r) => 'Day ' + (r.run.day + 1),
  lead: (r, who) => void (r.run.who = who),
  now: (r) =>
    NOW[r.run.state] ??
    (r.run.plan?.order ? { text: 'Count out the order before its hour', key: 'Enter' } : { text: 'Walk your round and set down where people are', key: 'E' }),
  progress: (r) => [r.run.day, r.run.state, r.run.stats.pots, r.run.money],
})
