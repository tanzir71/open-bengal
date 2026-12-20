import { hire } from './shop'
import { act, cartRoom, type Run } from '../jobs/run'
import { ERAS, GOODS, TRADE } from '../tuning'
import { button, card } from './screens'
import { short } from '../jobs/money'
const sprites: Record<string, string> = {
  muslin: 'muslin_bolt',
  porcelain: 'porcelain_bowl',
  lamp: 'brass_lamp',
  horse: 'clay_horse',
  needles: 'needles',
  specs: 'spectacles',
  chilli: 'chilli_seed',
  lantern: 'solar_lantern',
}
export function market(r: Run) {
  const e = ERAS[r.era]
  return card(
    'Market · ' + e.year,
    `<p>${short(r.purse[r.era])} ${e.coin} · ${cartRoom(r)} spaces left</p>
 <p class="teal">Buy here</p>
 ${Object.entries(GOODS)
   .filter(([, g]) => g.buy[r.era])
   .map(([k, g]) => {
     const cost = g.buy[r.era]
     return `<div class="row sp"><img class="px" src="img/g_${sprites[k]}.png" alt="">${g.name}${button('good:' + k, short(cost), 'ink', cost > r.purse[r.era] || cartRoom(r) < g.w)}</div>`
   })
   .join('')}
 <p class="teal">Your cart · Sell here</p>
 ${
   r.cart
     .map((item, i) => {
       const value = act.priceOf(r, item)
       return `<div class="row sp">${GOODS[item.good].name}${item.old ? ' · Old' : ''} ${button('trade:' + i, value ? 'Sell · ' + short(value) : 'No buyer', 'ink', !value)}</div>`
     })
     .join('') || 'Empty'
 }
 <p>Each sale lowers the next offer. Selling goods from the future stirs the menders.</p>
 <div class="row g8">${hire(r) + button('play', 'Back', 'mustard')}${button('tea', 'Tea · ' + short(Math.round(e.day / 10)))}</div>`,
  )
}
export function chest(r: Run, id: number) {
  const c = r.chests.find((q) => q.plot === id && q.era <= r.era)
  if (!c) return button('bury', 'Bury cart goods', 'ink', !r.cart.length)
  const old = ERAS[r.era].year - ERAS[c.era].year >= TRADE.oldAfter
  return `<div class="col g4"><p>Buried in ${ERAS[c.era].year} · ${old ? 'Old' : 'Fresh'}</p>${c.goods.map((k) => `<span>${GOODS[k].name} · Fresh ${short(GOODS[k].fresh[r.era])} · Old ${short(GOODS[k].old[r.era])}</span>`).join('')}${button('dig', 'Dig up')}</div>`
}
