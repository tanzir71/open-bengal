import { button, card, escapeText } from './screens'
import { jobText, payText, stageText, twistText } from '../jobs/text.en'
import { ERAS, HOME, duesAt, GOODS } from '../tuning'
import { short } from '../jobs/money'
import { cartRoom, type Job, type Run, type News, type summary } from '../jobs/run'
import { dist, places } from '../world/map'
import type { Life } from '../sim/street'
import { here } from '../sim/work'
import { townAt, rentOf } from '../jobs/timeline'
type Row = ReturnType<typeof summary>
export function orderFunds(r: Run, j: Job) {
  if (j.type !== 'order') return ''
  const era = j.stages[0].p.era,
    good = j.p.good
  const need = j.p.n - r.cart.filter((item) => item.good === good).length
  const cost = need * GOODS[good].buy[era]
  return cost > r.purse[era] ? 'Needs ' + short(cost) + ' ' + ERAS[era].coin + ' in ' + ERAS[era].year : ''
}
export function board(jobs: Job[], run: Run) {
  const e = ERAS[run.era]
  return card(
    'Work in ' + e.year,
    `<p>${places()[run.siteId].name} · ${short(run.purse[run.era])} ${e.coin}</p>
 ${jobs
   .map((j, i) => {
     const { title, line } = jobText(j),
       funds = orderFunds(run, j)
     return `<button class="p-${i ? 'line' : 'pick'} col g4 offer" data-act="take${i}" ${funds ? 'disabled' : ''}>
 <span class="row sp"><span class="t-title">${i + 1} · ${['Calm', 'Fair', 'Bold'][i]}</span><span class="teal">${payText(j)}</span></span>
 <span class="t-title">${title}</span><span class="mutp">${line} · ${Math.ceil(j.expectedS / 60)} min ${twistText(j)} ${funds}</span></button>`
   })
   .join('')}<div class="row g8">${button('reroll', 'Other work')}${button('play', 'Back')}</div>`,
  )
}
export function strip(life: Life) {
  const { run: r, p } = life,
    j = r.job
  if (!j) return ''
  const s = j.stages[r.stage],
    distM = dist(s, p)
  const arrow = Math.atan2(s.x - p.x - s.z + p.z, -s.x + p.x - s.z + p.z)
  const hint =
    s.kind === 'load' && cartRoom(r) < 1
      ? 'Make room on the cart'
      : s.kind === 'buy'
        ? 'E · Market'
        : s.kind === 'sleep' && here(life)
          ? 'Hold E · Stay the night'
          : life.drops.length
            ? 'Recover the load · E'
            : s.kind === 'jump'
              ? 'E at the loom'
              : !p.cart
                ? 'Space · Take cart'
                : here(life)
                  ? (s.kind === 'board' ? 'Hold E · ' : 'Stop · ') + Math.floor(r.stageProgress) + ' s'
                  : Math.round(distM * 2) + ' m'
  const clock = j.timeLimitS
    ? ' · ' + (r.jobClockS > j.timeLimitS ? 'Late' : Math.ceil(j.timeLimitS - r.jobClockS) + ' s')
    : ''
  return `<button data-act="job" id="strip" class="p-paper row g8"><span class="t-head teal" style="transform:rotate(${arrow}rad)">↑</span><span class="col"><span class="t-title">${stageText(j, r.stage)}</span><span class="mutp">${hint}${clock}</span>
 ${s.p.gavel ? `<progress value="${r.stageProgress}" max="45"></progress>${life.bid.answer ? 'E · Bid now! ' + life.bid.answer.toFixed(1) : life.bid.away ? 'Return · ' + (3 - life.bid.away).toFixed(1) + ' s' : 'Hold for ' + Math.ceil(45 - r.stageProgress) + ' s'}` : ''}</span></button>`
}
export function account(r: Run, news?: News) {
  const home = townAt(places(), r, HOME)
  return card(
    'The munshi’s account',
    `<p>Throw ${r.throws} · ${3 - r.lives} of 3 red marks on the door</p>
 ${news ? `<p>Rent collected · ${short(news.rent)} ${ERAS[r.era].coin} in ${ERAS[r.era].year}</p>${news.dues ? `<p class="${news.dues.paid ? 'teal' : 'red'}">${news.dues.paid ? 'Paid' : 'Missed'} ${short(news.dues.amount)} taka</p>` : ''}${news.opened.map((i) => `<p>${ERAS[i].year} is open</p>`).join('')}` : ''}
 ${ERAS.map((e, i) => `<div class="row sp"><span>${e.year} · ${e.title}</span><span>${short(r.purse[i])} ${e.coin}</span></div>`).join('')}
 <p>Rent at home · ${short(home.reduce((n, p) => n + rentOf(p), 0))} taka per season</p>
 <p class="t-title">Next dues · ${short(duesAt(r.dues.n))} taka in ${r.dues.inThrows} throws</p><p>Only your 2026 purse pays for the house.</p>
 ${button('play', 'Return to town', 'mustard')}`,
  )
}
export function result(row: Row) {
  return card(
    'The house is sold',
    `<p>The third mark went on the door. The house and the loom have a new owner.</p>
 <span class="t-hero">${short(row.score)}</span>
 <p>${row.throws} throws · ${row.jobs} jobs · ${row.plots} plots · ${row.motifs} motifs</p>
 <p>Town seed · ${escapeText(row.seed)}</p><div class="row g8">${button('again', 'Play this seed', 'mustard')}${button('share', 'Share card')}${button('export', 'Export saves')}${button('title', 'Title screen')}</div>`,
  )
}
export function past(rows: Row[]) {
  return card(
    'Past runs',
    `${rows.length ? '' : '<p>Your best 50 completed runs will appear here.</p>'}${rows.map((r, i) => `<button data-act="row${i}" class="p-line row sp"><span class="t-title">${short(r.score)}</span>${escapeText(r.seed)} · ${r.throws} throws</button>`).join('')}
 <p>Save a copy before clearing site data. Safari may remove local saves after a period of inactivity.</p>
 <div class="row g8">${button('export', 'Export saves', 'mustard')}${button('import', 'Import')}${button('title', 'Back')}</div>`,
  )
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function share(row: Row) {
  const canvas = document.createElement('canvas')
  canvas.width = 840
  canvas.height = 440
  const c = canvas.getContext('2d')!
  c.fillStyle = '#1b2342'
  c.fillRect(0, 0, 840, 440)
  c.fillStyle = '#f0ebdc'
  c.font = '56px "Jersey 10"'
  c.fillText('Tana Poren  ·  Sonargaon', 44, 88)
  c.fillStyle = '#e9b44c'
  c.font = '74.667px "Jersey 10"'
  c.fillText(short(row.score) + ' points', 44, 195)
  c.fillStyle = '#f0ebdc'
  c.font = '37.333px "Jersey 10"'
  c.fillText(`${row.throws} throws    ${row.plots} plots    ${row.jobs} jobs`, 44, 257)
  c.font = '27px "Jersey 15"'
  c.fillText('Play my seed · ' + row.seed.slice(0, 32), 44, 317)
  c.globalAlpha = 0.8
  c.textAlign = 'right'
  c.fillText('tanziro.com', 816, 418)
  canvas.toBlob((b) => {
    if (b) download(b, 'tana-poren.png')
  })
}
