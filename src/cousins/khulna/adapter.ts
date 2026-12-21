// Jonaki. Built as a district with a small host of its own, and that host is what runs here.
// The saved body is { host: { min, season, money, needs }, district }. district.safePose is already longitude and latitude.
import { adapter, country, dayAndTime, pocket } from '../../life/roles'
// From places/khulna/src/district/ui/text.en.ts stageText, without the goods names. Copied, because that file does not pass this project's strict checks
const STAGE: Record<string, (p: Record<string, string>) => string> = {
  drive: (p) => `Ride the van to ${p.at}`,
  transfer: (p) => `Bus to ${p.at}`,
  gather: () => 'Harvest and load the van',
  sell: (p) => `Sell at ${p.at} haat`,
  load: (p) => `Load ${p.kg} kg of ${p.what}`,
  unload: (p) => `Unload at ${p.at}`,
  climb: () => 'Climb the palms for coconuts',
  cast: (p) => `Cast the net. ${p.kg} kg`,
  herd: () => 'Walk the ducks home, slowly',
  jonaki: () => 'Carry the fireflies to the beds',
  pots: () => 'Hang a pot on each palm',
  sleep: () => 'Sleep. The sap runs all night',
  collect: () => 'Take the pots down before the sun',
  boil: () => 'Boil the sap into gur',
  board: () => 'Meet the neighbours',
  hold: () => 'Sacks into the breach',
  sweep: () => 'Pull the net. Slow and even',
  sort: () => 'Keep the big ones. Small ones back',
  deliver: (p) => (p.who === 'crew' ? 'Thank the crew' : `Hand over at ${p.at}`),
}
export default adapter({
  // The host's wallet. district.run.money reads it through a getter and is not saved
  money: pocket('Tk', (r) => r.host, 'money'),
  at: (r) => (r.district?.safePose ? country(r.district.safePose.lon, r.district.safePose.lat) : country(89.46, 22.73)),
  when: (r) => dayAndTime(r.host.min),
  // The district loads farmer_ + who
  lead: (r, who) => void (r.district.who = r.district.run.who = who === 'm' ? 'man' : 'woman'),
  now: (r) => {
    const run = r.district.run,
      s = run.job?.stages[run.stage]
    return s && STAGE[s.kind] ? { text: STAGE[s.kind](s.p || {}), key: 'E' } : { text: 'Tend the farm, or press J for a job', key: 'J' }
  },
  progress: (r) => [r.district.run.jobIndex, r.district.run.stage, r.district.run.stats.jobs, r.host.money],
})
