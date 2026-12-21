// High Water. Built as a district with a small host of its own, and that host is what runs here.
// The saved body is the host's: { min, phase, money, needs, port }. port.safePose is already longitude and latitude.
// One game minute is one real second, and day 1 starts at 07:00.
import { adapter, country, dayAndTime, pocket } from '../../life/roles'
// From places/chittagong/src/district/ui/text.en.ts STAGE, shortened. Copied, because that file does not pass this project's strict checks
const STAGE: Record<string, (p: Record<string, string>) => string> = {
  go: (p) => (p.berth ? `Go to ${p.berth}` : p.block ? `Go to block ${p.block}` : `Go to ${p.at}`),
  board: () => 'Meet the people for this job',
  lash: () => 'Open the deck ahead of the crane',
  haul: (p) => `Under the crane, then block ${p.block}`,
  cross: () => 'Take passengers across',
  gate: () => 'Stop at the gate',
  drive: (p) => `Drive to ${p.at}`,
  reverse: (p) => `Back it into slot ${p.slot}`,
  stack: (p) => (p.rail ? 'Load the wagons in order' : 'Work the block'),
  hook: (p) => `${p.n} moves with the crane`,
  transfer: (p) => `Get across to ${p.at}`,
  load: (p) => `Load ${p.cargo} evenly`,
  bar: () => 'Over the bars to Patenga',
  unload: () => 'Tie up at the pontoon',
  sail: () => 'Let her go on the high water',
  storm: () => 'Secure what you can before the cyclone',
}
export default adapter({
  // The host's wallet. port.run.money follows it on every step
  money: pocket('Tk', (r) => r, 'money'),
  at: (r) => (r.port?.safePose ? country(r.port.safePose.lon, r.port.safePose.lat) : country(91.806, 22.303)),
  when: (r) => dayAndTime(r.min + 7 * 60),
  // run.who for the run, player.who for the model the district loads
  lead: (r, who) => {
    r.port.run.who = who === 'm' ? 'man' : 'woman'
    if (r.port.player) r.port.player.who = who === 'm' ? 'docker' : 'docker_woman'
  },
  now: (r) => {
    const run = r.port.run,
      s = run.job?.stages[run.stage]
    return s && STAGE[s.kind] ? { text: STAGE[s.kind](s.p || {}), key: 'E' } : { text: 'Book a shift at the board', key: 'J' }
  },
  progress: (r) => [r.port.run.jobIndex, r.port.run.stage, r.port.run.stats.jobs, r.money],
})
