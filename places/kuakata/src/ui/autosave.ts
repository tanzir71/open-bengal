import { SAVE } from '../rules/tuning'
/** Call once. getRun returns the live run, or null when there is nothing to save. */
export function autosave<T>(saves: { saveRun: (data: T) => boolean }, getRun: () => T | null) {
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
  navigator.storage?.persist?.()
  return {
    now: go,
    stop() {
      clearInterval(t)
      document.removeEventListener('visibilitychange', hid)
      removeEventListener('pagehide', go)
    },
  }
}
