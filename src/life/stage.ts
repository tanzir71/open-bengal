// Puts a role's game on the screen and takes it off again. A page inside the page, from the same site, so the host can
// hand it a shelf directly, and closing it frees everything that game ever made. Nothing has to be torn down by hand.
import { enter, leave, shelf, type Life } from './life'
import { readRun, shelfStore } from './seam'
import { role, type RoleId } from './roles'
import { pack } from './save'
import clothes from '../../public/person/index.json'

// Optional pure constructors reuse a game's new-run defaults. Games without one use the first buttons.
const starts = import.meta.glob<{ default: () => unknown; preload?: string[] }>('../starts/*.mjs')

interface PlaceWindow extends Window {
  OBX?: { save(): void; tap(a: string): boolean; retire?(): void }
}
export interface StageEvents {
  ready(id: RoleId): void
  failed(id: RoleId): void
  /** The player asked for the regional map, or the game went back to its title */
  map(): void
  title(): void
  /** The game's own pause card went up or down */
  paused(id: RoleId, on: boolean): void
  /** A key, a tap or a stick moved in there */
  touched(): void
  changed(): void
}
export function makeStage(life: Life, box: HTMLElement, on: StageEvents) {
  let frame: HTMLIFrameElement | null = null,
    store: ReturnType<typeof shelfStore> | null = null,
    opening: Life | null = null,
    entered = false,
    deadline = 0
  const page = () => frame?.contentWindow as PlaceWindow | null
  const warmed = new Set<string>()
  const dataSaver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  const warmFile = (path: string) => {
    if (warmed.has(path)) return
    warmed.add(path)
    // Use the normal HTTP cache and the existing worker. No extra copy in the game heap.
    void fetch(path, { priority: 'low' })
      .then((response) => response.blob())
      .catch(() => warmed.delete(path))
  }
  // Even without an active run a returning player may have cards or other history.
  // Let that game's own menu create the next run from its saved records.
  const starter = (id: string) =>
    Object.keys(life.shelves[id] ?? {}).length ? undefined : starts[`../starts/${id}.mjs`]
  const host = {
    visit(id: RoleId) {
      if (!frame || frame.dataset.role !== id) return null
      store?.close()
      const active = opening ?? life
      store = shelfStore(shelf(active, id), () => {
        if (!opening) on.changed()
      })
      entered ||= enter(active, id)
      // The game asks for its own player model and gets you, in that trade's clothes
      const set = (clothes as Record<string, Record<'m' | 'f', { for: string; file: string }>>)[id],
        wear = set ? { instead: [set.m.for, set.f.for], file: set[life.who].file } : { instead: [], file: '' }
      return { store, first: role(id).first, pause: role(id).pause, wear, prepared: !!opening }
    },
    born: (id: RoleId) => !!readRun(shelf(opening ?? life, id)),
    playable(id: RoleId) {
      if (!frame || frame.dataset.role !== id) return false
      if (!opening) return true
      page()?.OBX?.save()
      const run = readRun(shelf(opening, id))
      try {
        return !!run && role(id).at(run).every(Number.isFinite)
      } catch {
        return false
      } // waiting for the game to set the first position
    },
    ready: (id: RoleId) => {
      if (!frame || frame.dataset.role !== id) return
      if (opening) {
        life.shelves[id] = opening.shelves[id]
        life.float = opening.float
        life.purse = opening.purse
        life.role = opening.role
        opening = null
      }
      clearTimeout(deadline)
      frame.style.visibility = 'visible'
      page()?.focus()
      on.ready(id)
    },
    failed: (id: RoleId) => {
      if (frame?.dataset.role === id) on.failed(id)
    },
    title: () => on.title(),
    paused: (id: RoleId, up: boolean) => on.paused(id, up),
    touched: () => on.touched(),
    map: () => on.map(),
  }
  Object.assign(window, { OB: host })
  return {
    get open() {
      return !!frame
    },
    /** The run as the game last saved it by itself. Costs the game nothing */
    saved: (id: RoleId) => readRun(shelf(life, id)),
    /** Fresh look at the role's run, for the map and the role card */
    peek(id: RoleId) {
      if (frame?.dataset.role === id) page()?.OBX?.save()
      return readRun(shelf(life, id))
    },
    warm(id: RoleId) {
      if (dataSaver) return
      const dir = 'places/' + id + '/'
      warmFile('places/bridge.js')
      warmFile(dir + 'index.html')
      void starter(id)?.()
        .then(({ preload }) => preload?.forEach((file) => warmFile(dir + file)))
        .catch(() => {})
    },
    async show(id: RoleId) {
      this.close()
      entered = false
      frame = document.createElement('iframe')
      frame.dataset.role = id
      frame.title = role(id).job + ', ' + role(id).place
      frame.allow = 'autoplay; fullscreen; gamepad'
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden'
      const next = frame
      deadline = window.setTimeout(() => host.failed(id), 60000)
      frame.onerror = () => host.failed(id)
      const start = starter(id)
      if (start) {
        try {
          const { default: make } = await start()
          if (frame !== next) return
          // Do not leave a partial run or transfer money if the lift is cancelled or fails.
          const slot = { ...life.shelves[id], [role(id).saveKey + '.run.a']: pack(make(), 1) }
          opening = { ...life, shelves: { [id]: slot }, float: { ...life.float }, purse: { ...life.purse } }
        } catch {
          if (frame !== next) return
          // The ordinary button sequence still works if an optional module is unavailable.
        }
      }
      frame.src = 'places/' + id + '/index.html'
      box.append(frame)
    },
    /** Save, shut the shelf, take the page down, then move the money. In that order. */
    close() {
      if (!frame) return
      clearTimeout(deadline)
      if (entered) page()?.OBX?.save()
      store?.close()
      page()?.OBX?.retire?.()
      frame.remove()
      frame = store = null
      if (entered && !opening) leave(life)
      opening = null
      entered = false
      on.changed()
    },
  }
}
