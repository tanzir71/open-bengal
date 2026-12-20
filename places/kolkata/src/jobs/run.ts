import type { Run, Shift, Day, Plan, Start } from './types'
import type { Dish, Quality } from './kitchen'
// One run: days in, rupees out, until three months fall short. Plain data and small changes, so it can be saved at any moment.
import { monthOf } from './generator'
import {
  BOARD,
  DAY,
  DISH,
  GAS,
  GOAL,
  HELPER,
  LEGS,
  MEMORY,
  MOVE,
  NAME,
  SHOP,
  START,
  STOCK,
  TIP,
  UPGRADES,
} from '../tuning'
/** home: the pitch that is yours. homeDistrict: where it is. Regulars know you there, so your name starts higher. */
export const newRun = ({ seed, season, home, homeDistrict, who = 'vendor' }: Start): Run => ({
  seed,
  season,
  home,
  homeDistrict,
  who,
  day: 0,
  marks: START.marks,
  money: START.money,
  earned: 0,
  monthEarned: 0,
  best: 0,
  streak: 1,
  own: [],
  helper: false,
  legs: START.legs,
  gas: 100,
  stock: { dough: 0, eggs: 0, noodles: 0, pav: 0, veg: 0, chicken: 0 },
  board: { roll: 2, chow: 2, bhaji: 2 },
  name: { [homeDistrict]: START.name },
  regulars: {},
  recent: { districts: [], big: [] },
  plan: null,
  hour: null,
  pitch: home,
  openState: 'home',
  pose: null,
  safePose: null,
  today: null,
  log: [],
  stats: {
    days: 0,
    plates: 0,
    perfect: 0,
    burnt: 0,
    walked: 0,
    metres: 0,
    months: 0,
    bestDay: 0,
    bestStreak: 1,
    orders: 0,
  },
  over: null,
})
export const goal = (run: Run) => GOAL.at(monthOf(run.day)),
  daysLeft = (run: Run) => DAY.perMonth - (run.day % DAY.perMonth)
const blank = () => ({
  sales: 0,
  tips: 0,
  spent: 0,
  plates: 0,
  walked: 0,
  burnt: 0,
  waste: 0,
  hours: 0,
  order: 0,
  sent: 0,
  cha: 0,
})
const push = (list: string[], v: string, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n),
  nameOf = (run: Run, id: string) => run.name[id] ?? START.elsewhere
const setName = (run: Run, id: string, v: number) => {
  run.name[id] = +Math.min(NAME.max, Math.max(0, v)).toFixed(3)
}
export const canMake = (run: Run, dish: Dish, chicken = false) =>
  run.gas > 0 && (!chicken || run.stock.chicken >= 1) && portions(run, dish) > 0
/** How many more plates of a dish the stock allows. */
export function portions(run: Run, dish: Dish) {
  const uses: Record<string, number> = DISH[dish].uses
  let plates = Infinity
  for (const id in uses) plates = Math.min(plates, run.stock[id] / uses[id])
  return Math.floor(plates + 1e-6)
}

export const act = {
  begin(run: Run, plan: Plan) {
    run.plan = plan
    run.pitch = plan.pitch
    run.hour = plan.hours[0]
    run.helper = run.helper || plan.lend === 'helper'
    run.lent = plan.lend === 'helper'
    run.today = blank()
    run.openState = 'market'
  },
  /** Buy at the morning market, or at a shop in the middle of the day for more. Returns what was paid, or 0 if it cannot be afforded. */
  buy(run: Shift, day: Day, item: string, n: number, shop = false) {
    const cost = Math.ceil(STOCK[item].cost * day.market[item] * (shop ? SHOP.markup : 1) * n)
    if (cost > run.money || n <= 0) return 0
    run.money -= cost
    run.today.spent += cost
    run.stock[item] += n
    if (shop) run.today.sent += 1
    return cost
  },
  refill(run: Shift) {
    const c = Math.ceil((GAS.refill * (100 - run.gas)) / 100)
    if (c > run.money) return 0
    run.money -= c
    run.today.spent += c
    run.gas = 100
    return c
  },
  /** Walking with the cart. van: pay to be carried. Returns seconds it takes. */
  move(run: Shift, pitch: number, metres: number, van = false): number {
    const w = run.own.includes('wheels')
    run.stats.metres += metres
    run.pitch = pitch
    if (van) {
      const c = MOVE.van.base + Math.round((metres / 100) * MOVE.van.per100m)
      if (c > run.money) return act.move(run, pitch, metres)
      run.money -= c
      run.today.spent += c
      return metres / MOVE.van.mps + 6
    }
    run.legs = Math.max(0, run.legs - metres * LEGS.metre * (w ? 0.5 : 1))
    return metres / (MOVE.mps * (w ? 1.5 : 1))
  },
  /** Crossing between moving traffic without braking. Keeps the streak warm while you are not cooking. */
  gap(run: Run) {
    run.streak = Math.min(TIP.streakCap, +(run.streak + TIP.streakStep).toFixed(2))
    return run.streak
  },
  chalk(run: Run, dish: Dish, step: number) {
    run.board[dish] = Math.min(BOARD.length - 1, Math.max(0, run.board[dish] + step))
    return BOARD[run.board[dish]]
  },
  /** One plate leaves the stall. quality: perfect, good, poor. Returns rupees in. */
  serve(
    run: Shift,
    district: string,
    dish: Dish,
    quality: Quality,
    { chicken = false, regular = false, order = false } = {},
  ) {
    for (const [i, q] of Object.entries({ ...DISH[dish].uses, ...(chicken ? DISH.chicken.uses : {}) }))
      run.stock[i] = Math.max(0, +(run.stock[i] - q).toFixed(2))
    run.gas = Math.max(0, +(run.gas - DISH[dish].gas).toFixed(2))
    run.today.plates += 1
    run.stats.plates += 1
    if (order) {
      run.today.order += 1
      return 0
    }
    const price = Math.round(
      (DISH[dish].price + (chicken ? DISH.chicken.price : 0)) *
        BOARD[run.board[dish]] *
        (quality === 'poor' ? 0.75 : 1),
    )
    let tip = 0
    if (quality === 'perfect') {
      tip = Math.round(price * TIP.share * run.streak)
      run.streak = Math.min(TIP.streakCap, +(run.streak + TIP.streakStep).toFixed(2))
      run.stats.perfect += 1
      run.stats.bestStreak = Math.max(run.stats.bestStreak, run.streak)
    } else if (quality === 'poor') run.streak = Math.max(1, +(run.streak - TIP.streakDrop).toFixed(2))
    run.money += price + tip
    run.today.sales += price
    run.today.tips += tip
    setName(run, district, nameOf(run, district) + NAME[quality] * (regular ? 1.5 : 1))
    return price + tip
  },
  burnt(run: Shift, dish: Dish) {
    for (const [i, q] of Object.entries(DISH[dish].uses))
      run.stock[i] = Math.max(0, +(run.stock[i] - q).toFixed(2))
    run.today.burnt += 1
    run.stats.burnt += 1
    run.streak = 1
  },
  walked(run: Shift, district: string, why = 'wait') {
    run.today.walked += 1
    run.stats.walked += 1
    setName(run, district, nameOf(run, district) + NAME.walked * (why === 'gouge' ? 4 : 1))
  },
  hourPasses(run: Shift, legsFactor = 1) {
    run.hour += 1
    run.today.hours += 1
    run.gas = Math.max(0, +(run.gas - GAS.idlePerHour).toFixed(2))
    run.legs = Math.max(0, run.legs - LEGS.hour * legsFactor)
  },
  cha(run: Shift) {
    if (run.today.cha >= LEGS.chaMax || run.money < LEGS.chaCost) return false
    run.money -= LEGS.chaCost
    run.today.spent += LEGS.chaCost
    run.today.cha += 1
    run.legs = Math.min(100, run.legs + LEGS.cha)
    return true
  },
  own(run: Run, id: string) {
    const u = UPGRADES[id]
    if (!u || run.own.includes(id) || run.money < u.cost) return false
    run.money -= u.cost
    run.own.push(id)
    return true
  },
  /** The order is settled when its hour comes: full pay, or a share for what was ready. */
  settleOrder(run: Shift) {
    const o = run.plan.order
    if (!o || o.done) return 0
    o.done = true
    const share = Math.min(1, run.today.order / o.n),
      pay = Math.round(o.pay * (share >= 1 ? 1 : share * 0.8))
    run.money += pay
    run.today.sales += pay
    if (share >= 1) run.stats.orders += 1
    return pay
  },
  /** Close up. Leftovers spoil, legs rest, the month may end. Returns the card: { profit, waste, month }. */
  close(run: Shift, _day: Day, spoil = 1) {
    const t = run.today,
      ice = run.own.includes('icebox')
    let waste = 0
    for (const i of Object.keys(STOCK)) {
      const keep = Math.min(1, STOCK[i].keeps * spoil + (ice ? (1 - STOCK[i].keeps * spoil) * 0.5 : 0)),
        n = Math.floor(run.stock[i] * keep)
      waste += (run.stock[i] - n) * STOCK[i].cost
      run.stock[i] = n
    }
    t.waste = Math.round(waste)
    if (run.helper && !run.lent) {
      run.money -= HELPER.wage
      t.spent += HELPER.wage
    }
    const profit = t.sales + t.tips - t.spent,
      over = Math.max(0, t.hours - (DAY.usual[1] - DAY.usual[0]))
    run.earned += profit
    run.monthEarned += profit
    run.stats.days += 1
    run.stats.bestDay = Math.max(run.stats.bestDay, profit)
    run.legs = Math.max(45, LEGS.rest - over * LEGS.overtime)
    for (const id of Object.keys(run.name))
      if (id !== run.plan.district && run.name[id] > 1) setName(run, id, 1 + (run.name[id] - 1) * NAME.away)
    run.recent.districts = push(run.recent.districts, run.plan.district, MEMORY.districts)
    if (run.plan.big) run.recent.big = push(run.recent.big, run.plan.type, MEMORY.big)
    run.log = [...run.log, profit].slice(-DAY.perMonth)
    if (run.lent) run.helper = false
    let month = null
    if (daysLeft(run) === 1) {
      const due = goal(run),
        ok = run.money >= due
      month = {
        due,
        earned: run.monthEarned,
        ok,
        spare: ok ? run.money - due : 0,
        short: ok ? 0 : due - run.money,
      }
      if (ok) {
        run.money -= due
        run.stats.months += 1
      } else {
        run.marks -= 1
        run.money = Math.min(run.money, GOAL.keep)
        if (run.marks <= 0) run.over = { why: 'cart', day: run.day }
      }
      if (run.money < GOAL.keep && !run.over) run.money = GOAL.keep
      run.monthEarned = 0
    }
    run.day += 1
    Object.assign(run, { plan: null, hour: null, pitch: run.home, openState: 'home', lent: false })
    return { profit, waste: t.waste, month, today: t }
  },
}
/** The row kept in Past runs and drawn on the share card. Score is everything earned. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.day}:${run.earned}`,
  seed: run.seed,
  season: run.season,
  score: run.earned,
  when,
  home: run.home,
  ...run.stats,
})
