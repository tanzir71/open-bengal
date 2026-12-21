import type { Pot } from './bhar'
import type { Batch, Day, Kind, Mix, Month, Plan, Run, Size } from './types'
// One run: nights at the karai, days with the bhar, taka in, until the gowala stops bringing milk. Plain data and small changes, so it can be saved at any moment.
// The order of a day: dawn (lift the domes, keep the beej, load up), the day (walk, sell, deliver), evening (the board, the milk), night (the karai, pour, cover).
import {
  BOARD,
  COST,
  DAY,
  DUES,
  HELPER,
  KIND,
  MEMORY,
  MILK,
  MOVE,
  NAME,
  SHOULDERS,
  SOUR,
  START,
  TIP,
  UPGRADES,
} from '../tuning'
import { FAR, monthOf, potPrice } from './generator'
import { nextBeej, settle, splitPots } from './setting'
/** home: your door in Chelopara. Regulars know you round there, so your name starts higher. who: 'm' or 'f', the models doiwala and doiwali. Open Bengal reads it to dress the player, so keep these two values. */
export const newRun = ({
  seed,
  season = 'winter',
  home,
  homeDistrict = 'chelopara',
  who = 'm',
}: {
  seed: string
  home: number
  who?: string
  season?: string
  homeDistrict?: string
}) =>
  ({
    seed,
    season,
    home,
    homeDistrict,
    who,
    day: 0,
    marks: START.marks,
    money: START.money,
    account: 0,
    earned: 0,
    monthEarned: 0,
    streak: 1,
    own: [],
    helper: false,
    shoulders: START.shoulders,
    beej: { strength: START.beej, line: 0 },
    stock: [],
    setting: null,
    board: { shada: 2, lal: 2, tok: 2 },
    name: { [homeDistrict]: START.name },
    regulars: {},
    recent: { districts: [], big: [] },
    plan: null,
    next: null,
    hour: null,
    pitch: home,
    state: 'evening',
    pose: null,
    safePose: null,
    today: null,
    log: [],
    stats: {
      days: 0,
      pots: 0,
      firm: 0,
      lost: 0,
      walked: 0,
      metres: 0,
      months: 0,
      bestDay: 0,
      bestStreak: 1,
      orders: 0,
      bestLine: 0,
      litres: 0,
    },
    over: null,
  }) as unknown as Run
export const dues = (run: Run) => DUES.at(monthOf(run.day)),
  daysLeft = (run: Run) => DAY.perMonth - (run.day % DAY.perMonth)
const blank = () => ({
  sales: 0,
  tips: 0,
  spent: 0,
  pots: 0,
  walked: 0,
  lost: 0,
  waste: 0,
  hours: 0,
  order: 0,
  milk: 0,
})
const push = (list: string[], v: string, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n),
  nameOf = (run: Run, id: string) => run.name[id] ?? START.elsewhere
const setName = (run: Run, id: string, v: number) => {
  run.name[id] = +Math.min(NAME.max, Math.max(0, v)).toFixed(3)
}
const pay = (run: Run, n: number) => {
  run.money -= n
  if (run.today) run.today.spent += n
}
/** Pots in hand, grouped: kind, size, state. A state of 'turning' or 'sour' comes with the hours. */
export const count = (run: Run, f: (p: Pot) => boolean = () => true) => run.stock.filter(f).length
export const groups = (run: Run) => {
  const g: Record<string, number> = {}
  for (const p of run.stock) {
    const k = `${p.kind}.${p.size}.${p.state}`
    g[k] = (g[k] || 0) + 1
  }
  return g
}
/** The pot to hand over for a want: same kind and size, the best state first. Or null. */
export function pick(run: Run, kind: Kind, size: Size) {
  const rank: Record<string, number> = { firm: 0, set: 1, soft: 2, turning: 3, runny: 4, sour: 5 }
  let best = null
  for (const p of run.stock)
    if (
      p.kind === kind &&
      p.size === size &&
      p.state !== 'sour' &&
      (!best || rank[p.state] < rank[best.state])
    )
      best = p
  if (!best && kind === 'tok')
    for (const p of run.stock)
      if (p.size === size && p.state === 'sour') {
        best = p
        break
      }
  return best
}
/** run.state is the moment: evening (the board), night (the karai), dawn (the domes), day (out selling). Open Bengal reads it: keep these four names. */
export const act = {
  /** Evening: take a plan for tomorrow. The batch on its card is only a suggestion. */
  choose(run: Run, plan: Plan) {
    run.next = plan
    run.today = blank()
    run.state = 'night'
  },
  /** Evening: milk on account from the gowala. Watered milk counts for less. Returns litres you really have. */
  milk(run: Run, day: Day, litres: number, { refuseWatered = false } = {}) {
    const L = Math.max(0, Math.min(litres, day.milk.supply, MILK.maxNight)),
      watered = day.on.some((o) => o.id === 'watered')
    run.account += L * day.milk.price
    run.stats.litres += L
    if (run.today) run.today.milk += L * day.milk.price
    return watered && !refuseWatered ? L * MILK.watered : L
  },
  /** Night: what the karai made becomes pots under the domes. batches: results from karai.js. mix: shares of sizes. wrap: 0..3. Sugar, wood and pots are paid in cash. */
  cook(run: Run, day: Day, batches: Batch[], { mix, wrap }: { mix: Mix; wrap: number }) {
    let cash = 0
    const pots = []
    const why = new Set<string>()
    let warm = 0
    for (const b of batches) {
      const n = splitPots(b.soraEq, mix)
      cash +=
        b.litres * COST.woodPerL +
        (KIND[b.kind].sugar ? b.litres * COST.sugarPerL * COST.sugarKg : 0) +
        Object.entries(n).reduce(
          (s, [k, q]) => s + q * COST.pots[k as Size] * day.pots * (run.own.includes('potter') ? 0.8 : 1),
          0,
        )
      const r = settle(b, {
        day,
        wrap: Math.min(wrap, run.own.includes('sacks') ? 3 : 2),
        beej: run.beej.strength,
        cheapPots: !run.own.includes('potter'),
        seed: run.seed,
        mix,
      })
      pots.push(...r.pots)
      r.why.forEach((w) => why.add(w))
      warm = r.warm
    }
    pay(run, Math.round(cash))
    run.setting = { pots, why: [...why], warm, day: day.day }
    run.state = 'dawn'
    return run.setting
  },
  /** Dawn: lift the domes. Cracked pots go; the rest are yours to sell. keep: set a bowl aside as tomorrow's beej. */
  dawn(run: Run, keep = true) {
    const s = run.setting || { pots: [] }
    run.beej = nextBeej(s.pots, run.beej, keep && s.pots.length > 0)
    run.stats.bestLine = Math.max(run.stats.bestLine, run.beej.line)
    const fresh = s.pots.filter((p) => p.state !== 'cracked').map((p) => ({ ...p, age: 0 }))
    run.stats.firm += fresh.filter((p) => p.state === 'firm').length
    run.stats.lost += s.pots.length - fresh.length
    if (keep && fresh.length) {
      const i =
        fresh.findIndex((p) => p.state === 'firm') >= 0 ? fresh.findIndex((p) => p.state === 'firm') : 0
      fresh.splice(i, 1)
    } // the beej bowl comes out of one pot
    run.stock = [...run.stock, ...fresh]
    run.setting = null
    run.state = 'day'
    return { pots: fresh.length, beej: run.beej }
  },
  /** Buy a spoon of beej from a neighbour when your line breaks. */
  buyBeej(run: Run) {
    if (run.money < COST.beejBuy) return false
    pay(run, COST.beejBuy)
    run.beej = { strength: Math.max(run.beej.strength, 0.72), line: 0, bought: true }
    return true
  },
  /** Start the day you chose last night. Big jobs lend a helper; far ones lend a van and take a transfer. */
  begin(run: Run, plan?: Plan) {
    run.plan = plan || run.next!
    run.next = null
    run.pitch = run.plan.pitch ?? run.home
    run.hour = run.plan.hours[0]
    run.helper = run.helper || run.plan.lend === 'helper' || run.plan.lend === 'van'
    run.lent = run.plan.lend || null
    run.today ||= blank()
    run.state = 'day'
    if (run.plan.far) run.hour += FAR[run.plan.far].hours
    return run.plan
  },
  /** Walking with the bhar. rickshaw: pay to be carried, bhar on your knees. Returns seconds it takes. */
  move(run: Run, pitch: number, metres: number, rickshaw = false) {
    run.stats.metres += metres
    run.pitch = pitch
    if (rickshaw) {
      const c = MOVE.rickshaw.base + Math.round((metres / 100) * MOVE.rickshaw.per100m)
      if (c <= run.money) {
        pay(run, c)
        return metres / MOVE.rickshaw.mps + 8
      }
    }
    const kg = run.stock.length * 0.7
    run.shoulders = Math.max(0, run.shoulders - metres * (SHOULDERS.metre + (kg * SHOULDERS.perKg) / 100))
    return metres / 2.8
  },
  /** Riding out a bump calmly, or slipping between two rickshaws without a wobble. Keeps the streak warm while you walk. */
  clean(run: Run) {
    run.streak = Math.min(TIP.streakCap, +(run.streak + TIP.streakStep).toFixed(2))
    run.stats.bestStreak = Math.max(run.stats.bestStreak, run.streak)
    return run.streak
  },
  /** A pot jumped out of the tray, or a dog got it. */
  lose(run: Run, pot: Pot) {
    const i = run.stock.indexOf(pot)
    if (i >= 0) run.stock.splice(i, 1)
    run.today.lost += 1
    run.stats.lost += 1
    run.streak = 1
  },
  chalk(run: Run, kind: Kind, step: number) {
    run.board[kind] = Math.min(BOARD.length - 1, Math.max(0, run.board[kind] + step))
    return BOARD[run.board[kind]]
  },
  /** One pot leaves the bhar. tie: tied for a journey, and how well (perfect, good, poor). regular: one of the six. order: counted toward the job, paid when it is settled. Returns taka in. */
  serve(
    run: Run,
    _day: Day,
    district: string,
    pot: Pot,
    {
      tie = null as string | null,
      regular = false,
      order = false,
      h: _hour = run.hour,
      plan: _plan = run.plan,
    } = {},
  ) {
    const i = run.stock.indexOf(pot)
    if (i < 0) return 0
    run.stock.splice(i, 1)
    run.today.pots += 1
    run.stats.pots += 1
    if (order) {
      run.today.order += 1
      return 0
    }
    const price = Math.round(potPrice(pot) * BOARD[run.board[pot.kind]] * (tie === 'poor' ? 0.9 : 1))
    let tip = 0
    const top = pot.state === 'firm' && (!tie || tie === 'perfect')
    if (top) {
      tip = Math.round(price * TIP.share * run.streak)
      run.streak = Math.min(TIP.streakCap, +(run.streak + TIP.streakStep).toFixed(2))
      run.stats.bestStreak = Math.max(run.stats.bestStreak, run.streak)
    } else if (pot.state === 'runny' || pot.state === 'sour' || tie === 'poor')
      run.streak = Math.max(1, +(run.streak - TIP.streakDrop).toFixed(2))
    run.money += price + tip
    run.today.sales += price
    run.today.tips += tip
    const q =
      tie === 'poor'
        ? 'leaked'
        : { firm: 'firm', set: 'set', soft: 'soft', turning: 'soft', runny: 'runny', sour: 'sour' }[pot.state]
    setName(
      run,
      district,
      nameOf(run, district) + (NAME[q as keyof typeof NAME] as number) * (regular ? 1.5 : 1),
    )
    return price + tip
  },
  walked(run: Run, district: string, why = 'wait') {
    run.today.walked += 1
    run.stats.walked += 1
    setName(run, district, nameOf(run, district) + NAME.walked * (why === 'gouge' ? 4 : 1))
  },
  /** An hour goes by. Pots in the sun turn: sweet doi stays sweet for some hours, then it is turning, then sour. Ice and shade slow it. */
  hourPasses(run: Run, day: Day, shade = false) {
    run.hour += 1
    run.today.hours += 1
    run.shoulders = Math.max(0, run.shoulders - SHOULDERS.hour)
    const rate =
      2 ** ((day.temp - 25) / SOUR.heatHalf) *
      (run.own.includes('icebox') ? SOUR.ice : 1) *
      (shade ? SOUR.shade : 1)
    for (const p of run.stock) {
      p.age = (p.age ?? 0) + rate
      if (p.kind === 'tok') continue
      if (p.age > SOUR.keepH * 1.5) p.state = 'sour'
      else if (p.age > SOUR.keepH && p.state !== 'sour' && p.state !== 'runny') p.state = 'turning'
    }
  },
  cha(run: Run) {
    if ((run.today.cha || 0) >= SHOULDERS.chaMax || run.money < SHOULDERS.chaCost) return false
    pay(run, SHOULDERS.chaCost)
    run.today.cha = (run.today.cha || 0) + 1
    run.shoulders = Math.min(100, run.shoulders + SHOULDERS.cha)
    return true
  },
  own(run: Run, id: string) {
    const u = UPGRADES[id as keyof typeof UPGRADES]
    if (!u || run.own.includes(id) || run.money < u.cost) return false
    pay(run, u.cost)
    run.own.push(id)
    return true
  },
  hire(run: Run) {
    run.helper = true
    run.hired = true
  },
  /** The order is settled at its hour: full pay, or 80% of a share for what came. */
  settleOrder(run: Run) {
    const o = run.plan.order
    if (!o || o.done) return 0
    o.done = true
    const share = Math.min(1, run.today.order / o.n),
      p = Math.round(o.pay * (share >= 1 ? 1 : share * 0.8))
    run.money += p
    run.today.sales += p
    if (share >= 1) run.stats.orders += 1
    return p
  },
  /** Home for the evening. Leftovers keep a night in the cold months or with ice; in the heat they go. The month may end. Returns the card. */
  close(run: Run, day: Day) {
    const t = run.today,
      keep = run.own.includes('icebox') || ['winter', 'spring'].includes(day.season)
    let waste = 0
    run.stock = run.stock.filter((p) => {
      if (keep && p.state !== 'sour') {
        p.state = p.kind === 'tok' ? p.state : 'turning'
        p.age = Math.max(p.age ?? 0, SOUR.keepH)
        return true
      }
      waste += potPrice(p) * 0.4
      return false
    })
    t.waste = Math.round(waste)
    if (run.hired && !run.lent) pay(run, HELPER.wage)
    if (run.lent && run.plan.far && run.plan.lend !== 'van')
      pay(run, MOVE.transfer[FAR[run.plan.far].by as 'bus' | 'cng'])
    const profit = t.sales + t.tips - t.spent - t.milk
    run.earned += profit
    run.monthEarned += profit
    run.stats.days += 1
    run.stats.bestDay = Math.max(run.stats.bestDay, profit)
    run.shoulders = SHOULDERS.rest
    for (const id of Object.keys(run.name))
      if (id !== run.plan.district && run.name[id] > 1) setName(run, id, 1 + (run.name[id] - 1) * NAME.away)
    run.recent.districts = push(run.recent.districts, run.plan.district, MEMORY.districts)
    if (run.plan.big) run.recent.big = push(run.recent.big, run.plan.type, MEMORY.big)
    run.log = [...run.log, profit].slice(-DAY.perMonth)
    if (run.lent && !run.hired) run.helper = false
    let month: Month | null = null
    if (daysLeft(run) === 1) {
      const due = dues(run) + run.account,
        ok = run.money >= due
      month = {
        due,
        rent: dues(run),
        milk: run.account,
        earned: run.monthEarned,
        ok,
        spare: ok ? run.money - due : 0,
        short: ok ? 0 : due - run.money,
      }
      if (ok) {
        run.money -= due
        run.account = 0
        run.stats.months += 1
        const home = Math.max(0, Math.round(((run.money - DUES.homeAbove) * DUES.homeShare) / 100) * 100)
        run.money -= home
        month.home = home
        month.spare -= home
        run.stats.sentHome = (run.stats.sentHome || 0) + home
      } else {
        const paid = Math.max(0, run.money - DUES.keep)
        run.money -= paid
        run.account = Math.max(0, run.account - paid)
        run.marks -= 1
        if (run.marks <= 0) run.over = { why: 'milk', day: run.day }
      }
      run.monthEarned = 0
    }
    run.day += 1
    Object.assign(run, { plan: null, hour: null, pitch: run.home, state: 'evening', lent: null, today: null })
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
