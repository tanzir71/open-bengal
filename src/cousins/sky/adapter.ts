// Pokkhiraj. It flies over the country map itself. Fuel and crew are paid for, so there is no pocket here,
// and the game has one pilot only, so the clothes alone make that pilot you.
import { adapter } from '../../life/roles'
export default adapter({
  at: (r) => [r.f.x, r.f.z],
  when: (r) => 'Day ' + r.T.day,
  now: (r) => (r.D.promises?.length ? { text: 'Keep your word: get a team there in time', key: 'M' } : { text: 'Choose a call and load for it', key: '1-5' }),
  progress: (r) => [r.T.day, r.T.score, r.D.done.length, r.D.promises?.length ?? 0, r.f.landed],
  lead: (r, who) => void (r.T.pilot = who === 'm' ? 'man' : 'woman'),
})
