// Puts a role's game on the screen and takes it off again. A page inside the page, from the same site, so the host can
// hand it a shelf directly, and closing it frees everything that game ever made. Nothing has to be torn down by hand.
import { enter, leave, shelf, type Life } from './life'
import { readRun, shelfStore } from './seam'
import { role, type RoleId } from './roles'
import clothes from '../../public/person/index.json'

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
    entered = false,
    deadline = 0
  const page = () => frame?.contentWindow as PlaceWindow | null
  const host = {
    visit(id: RoleId) {
      if (!frame || frame.dataset.role !== id) return null
      store?.close()
      store = shelfStore(shelf(life, id), on.changed)
      entered ||= enter(life, id)
      // The game asks for its own player model and gets you, in that trade's clothes
      const set = (clothes as Record<string, Record<'m' | 'f', { for: string; file: string }>>)[id],
        wear = set ? { instead: [set.m.for, set.f.for], file: set[life.who].file } : { instead: [], file: '' }
      return { store, first: role(id).first, pause: role(id).pause, wear }
    },
    born: (id: RoleId) => !!readRun(shelf(life, id)),
    ready: (id: RoleId) => {
      if (!frame || frame.dataset.role !== id) return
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
    show(id: RoleId) {
      this.close()
      entered = false
      frame = document.createElement('iframe')
      frame.dataset.role = id
      frame.title = role(id).job + ', ' + role(id).place
      frame.allow = 'autoplay; fullscreen; gamepad'
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden'
      frame.src = 'places/' + id + '/index.html'
      deadline = window.setTimeout(() => host.failed(id), 60000)
      frame.onerror = () => host.failed(id)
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
      if (entered) leave(life)
      entered = false
      on.changed()
    },
  }
}
