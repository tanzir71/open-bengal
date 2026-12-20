import { LOOM, ERAS, RIDES } from '../tuning'
import { type Run } from '../jobs/run'
import { button, card } from './screens'
import { short } from '../jobs/money'
import { vehicles } from '../sim/street'
export function workshop(r: Run) {
  return card(
    'Loom parts · 2071',
    `<p>The hundredth year · ${short(r.purse[5])} taka</p>
 ${(Object.keys(LOOM) as (keyof typeof LOOM)[])
   .map((k) => {
     const part = LOOM[k],
       i = r.parts[k],
       cost = part.cost[i]
     return `<div class="row sp"><span class="col"><span class="t-title">${part.name}</span>${part.steps[i]} ${part.unit} ${cost ? '→ ' + part.steps[i + 1] : ''}</span>${button('improve:' + k, cost ? short(cost) : 'Fitted', 'ink', !cost || cost > r.purse[5])}</div>`
   })
   .join('')}${button('play', 'Back', 'mustard')}`,
  )
}
export const rideName = (r: Run) => vehicles[r.era] as keyof typeof RIDES
export const fare = (r: Run) => Math.round(RIDES[rideName(r)].cost * ERAS[r.era].day)
export const hire = (r: Run) =>
  button(
    'hire',
    'Hire ' + rideName(r).replace('_', ' ') + ' · ' + short(fare(r)),
    'ink',
    r.purse[r.era] < fare(r),
  )
