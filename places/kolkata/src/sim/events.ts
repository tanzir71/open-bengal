import { blockOf, LIMITS, weather } from '../tuning'
import type { Game } from './game'
import { hash } from '../jobs/rng'
export const conditions = () => ({
  gust: 0,
  held: false,
  closed: 0,
  warning: 0,
  visited: false,
  pulling: 0,
  stacking: 0,
  stacked: false,
  tidied: 0,
  inspection: 0,
  rivalPerfect: 0,
  signal: '',
})
export function edge(g: Game) {
  const f = g.state.fx
  return (
    weather.insideM +
    Math.floor((g.run.today.plates - f.tidied) / weather.platesPerStep) *
      weather.creepM *
      (g.run.own.includes('stools') && !f.stacked ? 2 : 1)
  )
}
export function events(g: Game, dt: number) {
  const s = g.state,
    r = g.run,
    f = s.fx,
    d = s.day,
    h = r.hour,
    b = blockOf(h)
  g.wet = d.wet.includes(b)
  g.fog = d.sky === 'fog' && h < 11
  g.rival = g.dark = g.flood = g.change = false
  let round = false
  for (const o of d.on) {
    if (o.id === 'dark' && h >= o.hour! && h < o.hour! + 2) g.dark = true
    if (o.id === 'rival' && b >= 2) g.rival = true
    if (o.id === 'change' && !r.own.includes('qr')) g.change = true
    if (o.id === 'flood' && o.at === g.district.id) g.flood = true
    if (o.id === 'round' && o.hour === h) round = true
  }
  if (!g.roundEnabled) {
    f.warning = f.inspection = 0
    if (f.signal === 'round') f.closed = 0
  }
  if (f.closed > 0) f.closed = Math.max(0, f.closed - dt)
  if (f.inspection > 0) f.inspection = Math.max(0, f.inspection - dt)
  if (!g.open) return
  if (f.pulling > 0) {
    f.pulling = Math.max(0, f.pulling - dt)
    if (!f.pulling) {
      f.tidied = r.today.plates
      g.pop('Inside the line')
    }
  }
  if (f.stacking > 0) {
    f.stacking = Math.max(0, f.stacking - dt)
    if (!f.stacking) {
      f.stacked = true
      g.pop('Stools stacked')
    }
  }
  if (g.wet && d.sky === 'storm') {
    if (!f.gust) {
      f.gust = weather.gustMinS + (hash(r.seed + '-' + r.day + '-' + r.hour + '-' + Math.round(s.clock)) % 31)
      f.held = false
    }
    f.gust = Math.max(0, f.gust - dt)
    if (!f.gust && !f.held) {
      f.closed = Math.max(f.closed, weather.recoverS)
      f.signal = 'wind'
    }
  } else f.gust = 0
  if (round && g.roundEnabled && !f.visited) {
    f.visited = true
    f.warning = LIMITS.warnS
    g.pop('Whistle')
  }
  if (f.warning > 0) {
    f.warning = Math.max(0, f.warning - dt)
    if (!f.warning) {
      f.inspection = 3
      if (edge(g) > weather.lineM) {
        r.streak = 1
        f.closed = weather.tidyS
        f.signal = 'round'
        f.tidied = r.today.plates
      } else {
        const id = r.plan.district
        r.name[id] = Math.min(5, (r.name[id] ?? 1) + 0.05)
        g.pop('A nod · Name +0.05')
      }
    }
  }
}
