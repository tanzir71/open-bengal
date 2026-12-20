import type { Job } from './run'
// Every word the job loop says. Another language is another file with the same two functions.
import { CAUSES, ERAS, GOODS } from '../tuning.js'
import { TWISTS } from './generator.js'
import { short } from './money.js'
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const name = (k: string, n: number) =>
  `${n} ${GOODS[k].name.toLowerCase()}${n > 1 && !/s$|lin$|seed$/.test(GOODS[k].name) ? 's' : ''}`
/** Four words or so, then one line. */
export function jobText(j: Job) {
  const p = j.p,
    m = `${Math.max(0.1, (j.metres / 1000) * 2).toFixed(1)} km`
  switch (j.type) {
    case 'carry':
      return {
        title: `${cap(p.load)} to ${p.to}`,
        line: `${m}${j.timeLimitS ? `, ${Math.ceil(j.timeLimitS / 60)} minutes` : ''}`,
      }
    case 'rounds':
      return { title: `${cap(p.load)}, ${p.stops} doors`, line: `${m} in all` }
    case 'guide':
      return {
        title: `Take ${p.n === 1 ? 'a visitor' : 'two visitors'} round`,
        line: `${p.via}, then ${p.to}`,
      }
    case 'paper':
      return {
        title: 'Before the book closes',
        line: p.own !== null ? `One more paper for ${p.plot}` : `Papers to the land office, ${m}`,
      }
    case 'order':
      return { title: `${cap(name(p.good, p.n))} from ${p.from}`, line: `For ${p.to}. Two throws` }
    case 'build':
      return {
        title: `Raise ${/^(a|e|i|o|u)/.test(p.what) ? 'an' : /s$/.test(p.what) ? 'the' : 'a'} ${p.what}`,
        line: `At ${p.to}. The years will keep it`,
      }
    case 'reclaim':
      return {
        title: `Win back ${p.plot}`,
        line: p.far
          ? `${p.year}. Too far for one day. Sleep at ${p.meet}`
          : `${p.year}. ${p.n} witnesses, then hold for the gavel`,
      }
    default:
      return { title: j.type, line: m }
  }
}
export const twistText = (j: Job) => j.twists.map((t) => TWISTS[t].line).join('. ')
/** What to do now, for the job strip. */
export function stageText(j: Job, i: number) {
  const s = j.stages[i],
    p = s.p
  switch (s.kind) {
    case 'jump':
      return `Back to the loom, throw to ${ERAS[p.era].year}`
    case 'load':
      return `Load at ${p.at}`
    case 'buy':
      return `Find ${name(p.good, p.n)}`
    case 'board':
      return `${cap(p.who)} wait at ${p.at}`
    case 'sleep':
      return `Spend the night at ${p.at}`
    case 'reach':
      return `Stop at ${p.at}`
    case 'hold':
      return p.gavel ? 'Stand your ground until the gavel' : `Raise the ${CAUSES[p.raise].name.toLowerCase()}`
    case 'escape':
      return 'Follow the thread home'
    case 'deliver':
      return `Deliver at ${p.at}`
    default:
      return s.kind
  }
}
export const payText = (j: Job) => `${short(j.pay)} ${ERAS[j.era].coin}`
