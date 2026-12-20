import { Run, Start, Season, canDrive } from '../jobs/run'
import { Site, Atlas } from '../jobs/world'
import { places } from '../world/world'
import { newSeed } from '../jobs/rng'
import { BOATS, BoatKey, SEASONS, FLEET } from '../tuning'
import { screen, btn, row, sheet, esc } from './screens'
import { el } from './hud'
import { icon, bar, C } from './pixel'
export let draft: Start
export function prepare(seed = newSeed(), season: Season = 'pre_monsoon', siteId = 0) {
  draft = { seed, season, siteId, majhi: 'majhi', gunfire: 'on' }
  setup()
}
export function setup() {
  const seasons = Object.keys(SEASONS) as Season[]
  const idx = seasons.indexOf(draft.season)
  const names = ['Dry', 'Pre-monsoon', 'Monsoon', 'Cyclone']
  screen(
    'setup',
    `<div class="sheet col g16" id="launch">
 <span class="t-big">New run</span>
 <div class="row g24"><div class="row g12">${['majhi', 'majhi_woman'].map((m, i) => `<button class="col g8 p-${draft.majhi === m ? 'pick' : 'ink'} person" data-act="person-${m}"><img class="px" src="./img/person_c_${m}.png"><span class="t-title">Majhi</span><span>${i ? 'Work sari, gamcha' : 'Lungi, genji, gamcha'}</span></button>`).join('')}</div>
 <div class="col g12">
 <span class="t-title must">Season</span>
 ${row(names.map((n, i) => `<button class="col g6 season p-${idx === i ? 'pick' : 'ink'}" data-act="season-${seasons[i]}">${icon((['sun', 'wind', 'rain', 'cyclone'] as const)[i], 48)}<span class="t-title">${n}</span></button>`).join(''))}
 <span class="mut">${['Sandbars show. Fog settles at night.', 'Clear mornings. Sudden squalls after noon.', 'Fast currents. Shallow boats can cross flooded fields.', 'Big seas. Watch the storm signals.'][idx]}</span>
 <label class="row g12"><span class="t-title">Start from</span><select id="port">${places
   .filter((p) => p.key !== 'rangamati')
   .map(
     (p, i) => `<option value="${i}" ${i === draft.siteId ? 'selected' : ''}>${p.en} · ${p.country}</option>`,
   )
   .join('')}</select></label>
 ${row('<span class="t-title">Border patrol</span>' + btn('mode', draft.gunfire === 'on' ? 'Gunfire on' : 'Searchlight only', 'teal'))}
 ${row('<label class="row g12"><span class="t-title">Run seed</span><input id="seed" value="' + esc(draft.seed) + '" maxlength="40"></label>' + btn('random', 'Roll', 'ink', 'reload'))}
 ${row(btn('launch', 'Set out', 'mustard', 'play') + btn('home', 'Back', 'plain'))}
 </div></div></div>`,
  )
  el('port').onchange = () => (draft.siteId = Number((el('port') as HTMLSelectElement).value))
  el('seed').oninput = () => (draft.seed = (el('seed') as HTMLInputElement).value.trim())
}
export function changeSetup(a: string) {
  if (a === 'mode') draft.gunfire = draft.gunfire === 'on' ? 'searchlight' : 'on'
  if (a.startsWith('person-')) draft.majhi = a.slice(7)
  if (a.startsWith('season-')) draft.season = a.slice(7) as Season
  if (a === 'random') draft.seed = newSeed()
  setup()
}
export const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replaceAll('_', ' ')
export function yard(r: Run, d: Site) {
  const choices = (Object.keys(BOATS) as BoatKey[]).filter(
    (k) => d.boats || r.owned.includes(k) || k === 'dingi',
  )
  sheet(
    'Boatyard · Tk ' + Math.floor(r.money),
    row(btn('dock', 'Back') + btn('repair', 'Repair · Tk ' + FLEET.repairTk)) +
      choices
        .map((k) => {
          const spec = BOATS[k],
            own = r.owned.includes(k),
            price = own ? 0 : spec.rent
          const available = canDrive(r, k) && price <= r.money && k !== r.boat && !r.lost?.includes(k)
          const l =
            k === r.boat
              ? 'At the helm'
              : r.lost?.includes(k)
                ? 'Lost'
                : k === 'baich_boat'
                  ? 'Races only'
                  : !canDrive(r, k)
                    ? 'Job ' + spec.unlock
                    : own
                      ? 'Step across'
                      : 'Hire · Tk ' + price
          return `<button class="row g12 p-${k === r.boat ? 'pick' : 'line'} offer" ${available ? 'data-act="hire-' + k + '"' : 'disabled'}><img class="px" src="./img/boat_c_${k}.png"><span class="col g4"><span class="t-title">${label(k)}</span><span>${spec.cruise} m/s · ${spec.seats} ${spec.seats === 1 ? 'seat' : 'seats'} · ${spec.draughtM} m draught</span>${bar(spec.cruise / 34, C.teal)}</span><span>${l}</span></button>`
        })
        .join(''),
  )
}
export function ferries(r: Run, a: Atlas) {
  const here = a.sites[r.siteId]
  const stops = a
    .linksFrom(here)
    .filter((l) => a.isDock(l.to) && l.to.country === here.country)
    .slice(0, 5)
    .map((l) => l.to)
  if (here.key === 'kaptai' || here.key === 'chattogram')
    stops.unshift(a.sites[here.key === 'kaptai' ? 39 : 40])
  if (!stops.length) stops.push(a.sites[0])
  sheet(
    'Ferry · Tk ' + FLEET.ferryTk,
    '<span>Take your boat with you. You have Tk ' +
      Math.floor(r.money) +
      '.</span>' +
      (here.key === 'kaptai' ? btn('lake', 'Rangamati · Local boat') : '') +
      stops.map((d) => btn('ferry-' + d.id, d.en)).join('') +
      btn('dock', 'Back', 'teal'),
  )
}
