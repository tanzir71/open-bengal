import { BOATS, LIFE, LIMITS, STEP_S as dt } from '../tuning'
import { Run } from '../jobs/run'
import { Boat } from './boat'
export function consume(run: Run, b: Boat, tow = false) {
  const n = run.needs,
    rate = b.key === 'haor_houseboat' ? 0.5 : 1
  n.water = Math.max(0, n.water - (dt * rate) / LIFE.waterS)
  n.food = Math.max(0, n.food - (dt * rate) / LIFE.foodS)
  n.fuel = Math.max(0, n.fuel - (b.moved * (tow ? 1.3 : 1)) / BOATS[b.key].rangeM)
}
export function openCan(r: Run) {
  if (!r.cans || r.needs.fuel >= 1 || !Number.isFinite(BOATS[r.boat].rangeM)) return
  r.needs.fuel = Math.min(1, r.needs.fuel + LIMITS.fuelCanM / BOATS[r.boat].rangeM)
  r.cans--
}
export const hour = (r: Run) => (LIFE.startHour + (r.clockS * 24) / LIFE.dayS) % 24
export const night = (r: Run) => !!r.job?.mods.includes('night') || hour(r) < 5 || hour(r) >= 19
export const timeText = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
export function buy(r: Run, k: keyof Run['needs'], cost: number) {
  const n = r.needs,
    amount = Math.min(1 - n[k], dt / LIFE.fillS, cost ? r.money / cost : 1)
  if (amount <= 0) return false
  n[k] += amount
  r.money = Math.max(0, r.money - cost * amount)
  return true
}
