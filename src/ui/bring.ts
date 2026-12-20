// From places/kolkata/src/ui/export.ts. Read external slots only on request and never write into the original game.
import type { Life } from '../life/life'
import { ROLES, type Role } from '../life/roles'
import { readRun, type Shelf } from '../life/seam'
import type { Net } from '../road/net'
import { SAVE, decodeTrade } from '../life/save'
import { panel, title, body, btn, wrap, escape } from './parts'
export function bring(life: Life, net: Net) {
  const found = new Map<Role, Shelf>()
  let message = '',
    backup: Life | null = null
  function clear() {
    found.clear()
    message = ''
    backup = null
  }
  function offer(r: Role, s: Shelf) {
    if (readRun(life.shelves[r.id] ?? {})) return
    const run = readRun(s)
    if (!run || run.over) return
    try {
      if (
        !r.at(run).every(Number.isFinite) ||
        r.progress(run).some((v) => v === undefined) ||
        !r.when(run) ||
        !r.now(run).text
      )
        return
      if (r.money && !Number.isFinite(r.money.get(run))) return
      found.set(r, s)
    } catch {}
  }
  function scan() {
    clear()
    try {
      for (const r of ROLES) {
        const s: Shelf = {}
        for (const k of ['a', 'b']) {
          const key = r.saveKey + '.run.' + k,
            value = localStorage.getItem(key)
          if (value) s[key] = value
        }
        offer(r, s)
      }
      message = found.size ? 'Choose a save to copy.' : 'No unused trade saves found here.'
    } catch {
      message = 'The browser blocked access to those saves.'
    }
  }
  function paste(text: string) {
    clear()
    const shelf = decodeTrade(SAVE.key, text.trim())
    if (shelf) {
      const data = readRun(shelf),
        s = data?.road
      // Backups are made on the road. Keep local preferences and the photo album on this device.
      const validStop = (id: string) => Object.hasOwn(net.by, id)
      if (
        data?.version === 1 &&
        data.role === 'road' &&
        ['m', 'f'].includes(data.who) &&
        typeof data.seed === 'string' &&
        data.shelves &&
        data.seen &&
        data.float &&
        Number.isFinite(data.purse?.Tk) &&
        Number.isFinite(data.purse?.['₹']) &&
        validStop(s?.stop) &&
        Number.isFinite(s.t) &&
        Array.isArray(s.needs) &&
        s.feet &&
        Array.isArray(s.tickets) &&
        s.tickets.every(
          (t: Life['road']['tickets'][number]) => validStop(t?.to) && t.ride && Array.isArray(t.legs) && t.legs.length,
        ) &&
        (!s.ride || (validStop(s.ride.from) && validStop(s.ride.to) && Number.isFinite(s.ride.d)))
      ) {
        backup = data
        message = (data.who === 'm' ? 'Rahim' : 'Rima') + ' · ' + net.by[s.stop].en + ' · Tk ' + data.purse.Tk
      } else message = 'This backup could not be opened.'
      return
    }
    for (const r of ROLES) {
      const s = decodeTrade(r.saveKey, text.trim())
      if (s) offer(r, s)
    }
    message = found.size ? 'Choose a save to copy.' : 'No compatible, unused trade save found.'
  }
  function take(id: string) {
    for (const [r, s] of found)
      if (r.id === id && !readRun(life.shelves[id] ?? {})) {
        life.shelves[id] = s
        found.delete(r)
        message = 'Copied ' + r.place + '.'
        return true
      }
    return false
  }
  function page(resume: boolean) {
    return panel(
      'ink',
      title('Bring old saves', 'must') +
        body(
          'Copy a trade into an empty spot in this life. Your original game stays as it was. You can also open an Open Bengal backup to restore a whole life.',
        ) +
        btn('scan', 'Look for saves on this site', 'teal') +
        '<input type="file" id="tradeFile" class="t-body" accept=".txt,text/plain"><textarea class="t-body" id="tradeText" aria-label="Paste a backup" placeholder="Paste a trade save or an Open Bengal backup"></textarea>' +
        wrap(btn('paste', 'Read pasted save') + btn('back', 'Back')) +
        body(message, 'must') +
        (backup
          ? btn('restore', resume ? 'Replace my current life' : 'Restore this life', resume ? 'red' : 'mustard')
          : '') +
        [...found]
          .map(([r, s]) => btn('copy:' + r.id, 'Copy ' + r.place + ' · ' + escape(r.when(readRun(s))), 'paper'))
          .join(''),
      'col g12 textcard',
    )
  }
  return {
    page,
    paste,
    take,
    scan,
    clear,
    get backup() {
      return backup
    },
    failed() {
      message = 'Could not save the backup here. Your current life is unchanged.'
    },
  }
}
