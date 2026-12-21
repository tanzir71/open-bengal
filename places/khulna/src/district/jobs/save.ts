import type { Host } from '../../district'
type StoragePort = Host['storage']
// Saves in this browser only. Two slots written in turn, so a tab closed mid-write can never lose the run.
import { hash } from '../jobs/rng'
import { SAVE } from '../tuning'
// Save files may come from another player. Keep markup and prototype keys out of restored UI state.
function safeFields(v: unknown, depth = 0): boolean {
  if (depth > 36) return false
  if (typeof v === 'string') return !/[<>"&]/.test(v)
  if (typeof v === 'number') return Number.isFinite(v)
  if (v && typeof v === 'object')
    return Object.entries(v).every(
      ([key, value]) =>
        /^[\w.-]+$/.test(key) &&
        !['constructor', '__proto__', 'prototype'].includes(key) &&
        safeFields(value, depth + 1),
    )
  return true
}
const TAG = SAVE.key + '1.'
const MIGRATE: Record<number, (data: any) => any> = {
  /* 1: (data) => ({ ...data, newField: default }) lifts version 1 to 2 */
}
const pack = (data: unknown, n: number) => {
  const body = JSON.stringify(data)
  return JSON.stringify({ v: SAVE.version, n, sum: hash(body), body })
}
function unpack(text: string) {
  try {
    const o = JSON.parse(text)
    if (hash(o.body) !== o.sum || o.v > SAVE.version) return null
    let d = JSON.parse(o.body)
    for (let v = o.v; v < SAVE.version; v++) d = MIGRATE[v] ? MIGRATE[v](d) : d
    return { n: o.n, data: d }
  } catch {
    return null
  }
}
const toB64 = (s: string) => {
  const data = new TextEncoder().encode(s)
  let out = ''
  for (let i = 0; i < data.length; i += 8192) out += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(out)
}
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))

/** @param {Storage} [storage] pass a fake in tests. If the browser refuses storage, play goes on and persistent is false: say so on the title screen. */
/** prefix: Open Bengal passes its own, such as 'openbengal.khulna', so every region keeps its run apart. */
export function makeSaves(storage: StoragePort, prefix = SAVE.key) {
  const K = {
    a: prefix + '.run.a',
    b: prefix + '.run.b',
    runs: prefix + '.runs',
    set: prefix + '.settings',
    cards: prefix + '.cards',
  }
  let st = storage,
    persistent = true
  const ram = new Map()
  try {
    st = st || globalThis.localStorage
    st.setItem(prefix + '.probe', '1')
    st.removeItem(prefix + '.probe')
  } catch {
    persistent = false
    st = {
      getItem: (k) => ram.get(k) ?? null,
      setItem: (k, v) => ram.set(k, v),
      removeItem: (k) => ram.delete(k),
    }
  }
  const read = (k: string) => {
    try {
      const t = st.getItem(k)
      return t ? unpack(t) : null
    } catch {
      return null
    }
  }
  const write = (k: string, d: unknown, n = 0) => {
    try {
      st.setItem(k, pack(d, n))
      return true
    } catch {
      return false
    }
  }
  const slots = (): any[] =>
    (
      [
        ['a', read(K.a)],
        ['b', read(K.b)],
      ] as any[]
    )
      .filter((s) => s[1])
      .sort((x, y) => y[1].n - x[1].n)
  const api = {
    get persistent() {
      return persistent
    },
    /** Autosave. If storage is full, drop the oldest half of past runs and try once more. */
    saveRun(run: unknown) {
      const [top] = slots()
      const n = (top ? top[1].n : 0) + 1
      const k = top && top[0] === 'a' ? K.b : K.a
      if (write(k, run, n)) return true
      const r = api.runs()
      write(K.runs, r.slice(0, Math.ceil(r.length / 2)))
      return write(k, run, n)
    },
    /** The newest save that reads back clean, or null. */
    loadRun() {
      const [top] = slots()
      return top && !top[1].data.over ? top[1].data : null
    },
    clearRun() {
      for (const k of [K.a, K.b])
        try {
          st.removeItem(k)
        } catch {
          /* nothing to clear */
        }
    },
    runs(): any[] {
      const r = read(K.runs)
      return r && Array.isArray(r.data) ? r.data : []
    },
    /** Keeps the best runs, best first. Returns the place this one took, from 1, or 0. */
    addRun(row: any) {
      const l = [...api.runs().filter((x) => x.id !== row.id), row]
        .sort((x, y) => y.score - x.score || y.when - x.when)
        .slice(0, SAVE.keepRuns)
      write(K.runs, l)
      return l.findIndex((x) => x.id === row.id) + 1
    },
    /** The firefly album: place keys, kept across runs. A new run starts with these cards already found. */
    cards() {
      const c = read(K.cards)?.data
      return Array.isArray(c) ? c : []
    },
    addCards(keys: string[]) {
      const l = [...new Set([...api.cards(), ...keys])]
      write(K.cards, l)
      return l
    },
    settings() {
      return read(K.set)?.data || {}
    },
    saveSettings(s: unknown) {
      return write(K.set, s)
    },
    /** One string with everything, for a file or the clipboard. */
    exportAll() {
      return (
        TAG +
        toB64(pack({ run: api.loadRun(), runs: api.runs(), cards: api.cards(), settings: api.settings() }, 0))
      )
    },
    /** Adds past runs and cards, never removes any. Replaces the current run only if asked. */
    importAll(text: string, replaceRun = false) {
      const t = String(text).trim()
      if (!t.startsWith(TAG)) return { ok: false, added: 0 }
      let o
      try {
        o = unpack(fromB64(t.slice(TAG.length)))
      } catch {
        o = null
      }
      if (!o || !Array.isArray(o.data?.runs) || !Array.isArray(o.data.cards) || !safeFields(o.data))
        return { ok: false, added: 0 }
      const d = o.data.run?.district
      if (
        d &&
        (!o.data.run.host ||
          !d.run?.farm ||
          !Number.isFinite(d.p?.x) ||
          !Number.isFinite(d.p.z) ||
          !['woman', 'man'].includes(d.who))
      )
        return { ok: false, added: 0 }
      const before = api.runs().length
      for (const r of o.data.runs || []) if (r && r.id && Number.isFinite(r.score)) api.addRun(r)
      if (Array.isArray(o.data.cards))
        api.addCards(o.data.cards.filter((k: unknown) => typeof k === 'string'))
      if (replaceRun && o.data.run) api.saveRun(o.data.run)
      return { ok: true, added: api.runs().length - before, hasRun: !!o.data.run }
    },
  }
  return api
}
/** Call once. getRun returns the live run, or null when there is nothing to save. */
export function autosave(saves: ReturnType<typeof makeSaves>, getRun: () => unknown) {
  const go = () => {
    const r = getRun()
    if (r) saves.saveRun(r)
  }
  const t = setInterval(go, SAVE.everyS * 1000)
  const hid = () => {
    if (document.visibilityState === 'hidden') go()
  }
  document.addEventListener('visibilitychange', hid)
  addEventListener('pagehide', go)
  return {
    now: go,
    stop() {
      clearInterval(t)
      document.removeEventListener('visibilitychange', hid)
      removeEventListener('pagehide', go)
    },
  }
}
