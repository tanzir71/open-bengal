import { HELIS, SEASONS } from '../tuning'
import { fronts } from '../world/world'
import { LOGO } from './logo'
import { bangla, icon, C } from './pixel'
import { btn, panel } from './parts'
import { type Run } from '../sim/run'
import { type makeSaves } from '../dispatch/save'
import { cards, summary } from '../dispatch/tour'
import { clock } from '../dispatch/front'
import { type Front } from '../world/world'
export const heading = (s: string) => `<span class="t-head">${s}</span>`
export const menu = (s: string) => panel(s)
export function title(s: ReturnType<typeof makeSaves>) {
  const old = s.loadRun() as Run | null
  return `<div class="title col g16">
 <div class="must">${bangla('পক্ষীরাজ', 20, 3)}</div>
 <h1><svg role="img" aria-label="Pokkhiraj" viewBox="0 0 63 12" shape-rendering="crispEdges">${[
   [1, C.ink],
   [0.75, C.red],
   [0, C.paper],
 ]
   .map(([y, c]) => `<path transform="translate(0 ${y})" d="${LOGO.d}" fill="${c}"/>`)
   .join('')}</svg></h1>
 <p class="t-title">A helicopter rescue game set in Bangladesh</p>
 <div class="col g8 options">
 ${old ? btn(`${icon('play')} Resume · Day ${old.T.day} · ${clock(old.D)}`, 'resume', 'mustard') : ''}
 ${btn('New tour', 'new', old ? 'ink' : 'mustard')}
 ${btn('Past tours', 'past') + btn('How to fly', 'how') + btn('Settings', 'settings') + btn('About', 'about') + btn('Credits', 'credits')}
 ${s.persistent ? '' : '<span class="p-ink">Storage blocked. Progress cannot be saved.</span>'}
 </div></div><div class="credit">Map data · EC JRC/Google, ESA WorldCover, © OpenStreetMap contributors</div>`
}
export const about = () =>
  menu(
    heading('About Pokkhiraj') +
      `<p>I’m <a href="https://tanziro.com" target="_blank" rel="noopener">Tanzir Rahman</a>. I work as a UX and product design engineer. I design tools for financial analysts and build games set in Bangladesh. In Thirteen Rivers, you travel by boat. Here you fly over those rivers and choose which call to answer first.</p><p>Pokkhiraj is the winged horse of Bangla fairy tales.</p><p>Towns are roughly placed. Posts, camps, aircraft, the smugglers’ ring and every event are fictional. Borders are simplified for play.</p>` +
      btn('Back', 'title', 'mustard'),
  )
export const how = () =>
  menu(
    heading('How to fly') +
      `<p>Board a team at a camp. Check the flight time against the time left on each call. Tap a call to guide the helicopter there. Steer to take over.</p><p>Use WASD, arrows or the stick. Shift changes altitude. Release the controls or hold Space over a clear ring to land. Red means you cannot land here.</p><p>Open the map with M or tap it to find a pump. Lost posts cost a mark. At zero the tour ends.</p>` +
      btn('Back', 'title', 'mustard'),
  )
export const report = (r: Run) =>
  menu(
    heading('Day ' + r.T.day + ' · Flight report') +
      `<span class="t-big">${r.T.score.toLocaleString()}</span><p>${r.D.stats.held} held · ${r.D.stats.lost} lost · ${r.D.stats.landed} teams delivered</p><p>${Math.round(r.D.stats.litres)} L used · ${r.T.marks} marks left</p>` +
      btn('Save flight PNG', 'png') +
      btn('Choose a card', 'cards', 'mustard'),
  )
export const choices = (r: Run) => cards(r.T)
export const upgrades = (r: Run) =>
  menu(
    heading('Choose one for tomorrow') +
      choices(r)
        .map((c, i) =>
          btn(
            c.type === 'kit'
              ? c.en + ' · ' + c.line
              : `<img class="px" src="./heli_m_${c.id}.png" alt="">${HELIS[c.id].en} · ${HELIS[c.id].seats} seats`,
            'card' + i,
            'paper',
          ),
        )
        .join('') +
      (!choices(r).length ? btn('Next day', 'card0', 'mustard') : ''),
  )
export const over = (r: Run, front: Front) => {
  const s = summary(r.T)
  return menu(
    heading('Tour over · ' + front.en) +
      `<span class="t-hero">${s.score.toLocaleString()}</span><p>${s.days} days · ${s.held} posts held · ${s.home} home · ${s.km} km</p><p>Seed ${s.seed}</p>` +
      btn('Save flight PNG', 'png', 'mustard') +
      btn('Share score', 'share') +
      btn('Export', 'export') +
      btn('Past tours', 'past') +
      btn('Title', 'title'),
  )
}
export function setup(seed: string) {
  return menu(
    heading('New tour') +
      `<label>Starting front<select id="front">${fronts.map((f) => `<option value="${f.key}" ${f.key === 'chengi' ? 'selected' : ''}>${f.en} · ${f.bn}</option>`).join('')}</select></label>
 <label>Season<select id="season">${Object.entries(SEASONS)
   .map(([key, s]) => `<option value="${key}" ${key === 'autumn' ? 'selected' : ''}>${s}</option>`)
   .join('')}</select></label>
 <span class="mut">Winter fog · Summer heat · Monsoon floods · Autumn clear skies</span>
 <label>Tour seed<input id="seed" maxlength="32" value="${seed}" autocomplete="off"></label>
 <span>Start in the Chil. Other helicopters appear as cards after a day’s flying.</span>` +
      btn('Morning board', 'start', 'mustard') +
      btn('Back', 'title'),
  )
}
