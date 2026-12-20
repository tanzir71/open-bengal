// From places/dhaka/src/ui/offline.ts. Only report readiness after the worker has cached the whole requested group.
export function watchOffline(seen: Record<string, number>) {
  let sw: ServiceWorkerContainer | undefined
  try {
    sw = navigator.serviceWorker
  } catch {
    /* Cookies or storage may be blocked. */
  }
  let status = 'Preparing the road for offline play…'
  const wanted = new Set(['road', ...Object.keys(seen).filter((id) => seen[id])])
  const done = new Set<string>()
  const request = (id: string) => {
    wanted.add(id)
    sw?.controller?.postMessage({ save: id })
  }
  if (import.meta.env.PROD && sw) {
    const worker = sw
    const check = () => {
      done.clear()
      for (const id of wanted) request(id)
    }
    sw.addEventListener('controllerchange', check)
    sw.addEventListener('message', (e) => {
      if (e.source !== worker.controller) return
      if (e.data?.saved) done.add(e.data.saved)
      status = e.data?.missed
        ? 'Offline copy incomplete'
        : done.has('road')
          ? 'Road ready offline · ' + (done.size - 1) + ' trades saved'
          : 'Saving offline…'
    })
    sw.register('./sw.js')
      .then(() => worker.ready)
      .then(check)
      .catch(() => {
        status = 'Offline copy unavailable'
      })
  } else status = 'Offline copy unavailable'
  return {
    request,
    get status() {
      return status
    },
  }
}
