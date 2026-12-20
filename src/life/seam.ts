// The seam between Open Bengal and the eight games it is made of.
// Every one of them already saves its whole run as plain JSON, through the same save module, with the same checksum.
// So a game is given a shelf instead of the browser's storage, and everything that crosses goes through that shelf.

/** One game's storage, key by key, exactly as that game writes it. Lives inside the one Open Bengal save. */
export type Shelf = Record<string, string>
// A run belongs to the game that wrote it. Only roles.ts looks inside, and only at the few fields named there.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Run = any

/** Same function as in every game's rng.ts. The save modules check it, so a slot written here is accepted there. */
export function hash(s: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

interface Slot {
  key: string
  v: number
  n: number
  run: Run
}
function slots(shelf: Shelf): Slot[] {
  const out: Slot[] = []
  for (const key of Object.keys(shelf)) {
    if (!/\.run\.[ab]$/.test(key)) continue
    try {
      const o = JSON.parse(shelf[key])
      if (hash(o.body) === o.sum) out.push({ key, v: o.v, n: o.n, run: JSON.parse(o.body) })
    } catch {
      /* a slot cut off mid-write: the other one is whole */
    }
  }
  return out.sort((a, b) => b.n - a.n)
}
/** The run a game would resume, or null if it has none. */
export const readRun = (shelf: Shelf): Run | null => slots(shelf)[0]?.run ?? null

/** Puts a changed run back as the newest one. False if there was no run to replace. */
export function writeRun(shelf: Shelf, run: Run) {
  const top = slots(shelf)[0]
  if (!top) return false
  const body = JSON.stringify(run)
  shelf[top.key] = JSON.stringify({ v: top.v, n: top.n + 1, sum: hash(body), body })
  return true
}

/** What the game gets in place of localStorage. After close() it can still read but no longer write:
 *  a page that is being taken down saves once more, and that late save must not undo the hand-over. */
export function shelfStore(shelf: Shelf, changed: () => void) {
  let open = true
  return {
    getItem: (k: string) => shelf[k] ?? null,
    setItem(k: string, v: string) {
      if (!open) return
      shelf[k] = String(v)
      changed()
    },
    removeItem(k: string) {
      if (!open) return
      delete shelf[k]
      changed()
    },
    close: () => void (open = false),
  }
}

/** Keeps only the newest of a game's two slots. The host's own two slots guard the whole life, so one copy in it is enough. */
export function trim(shelf: Shelf) {
  for (const old of slots(shelf).slice(1)) delete shelf[old.key]
}
