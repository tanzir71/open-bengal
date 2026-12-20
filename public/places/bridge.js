// Runs inside a place's page before its game does. Plain script, no build step.
// Opened on its own, outside Open Bengal, it does nothing and the game plays as it always did.
;(() => {
  const id = window.OB_PLACE
  let host = null
  try {
    host = window.parent !== window ? window.parent.OB : null
  } catch {}
  const visit = host && host.visit(id) // { store, first: [buttons], pause: button, wear: { instead: [model files], file } }
  if (!visit) return
  // 1. The game thinks it saves to the browser. It saves onto its own shelf in the one Open Bengal save.
  Object.defineProperty(window, 'localStorage', { value: visit.store, configurable: true })
  // 2. The host keeps one offline copy of everything, so the games do not each make their own.
  const never = new Promise(() => {})
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { register: () => never, ready: never, controller: null, addEventListener() {} },
    configurable: true,
  })
  // 3. One person, many clothes. When the game loads its own player, it gets the person this life is about, dressed for the trade.
  const load = window.fetch.bind(window)
  window.fetch = (what, how) => {
    const url = typeof what === 'string' ? what : what.url || String(what)
    if (visit.wear.instead.some((f) => url.endsWith('/models/' + f) || url === 'models/' + f)) return load('../../' + visit.wear.file, how)
    return load(what, how)
  }
  // 4. One watermark, the host's. Nothing shows until the game is in play, so its title screen is never seen.
  const css = document.createElement('style')
  css.textContent = '.mark{display:none!important} body:not(.ob-live)>*{opacity:0!important}'
  document.head.append(css)
  // On the page and laid out: some games hide their menus instead of removing them.
  const find = (a) =>
    [...document.querySelectorAll(`[data-act="${a}"],[data-do="${a}"]`)].find((b) => b.getClientRects().length)
  const tap = (a) => {
    const b = find(a)
    if (!b) return false
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    b.click()
    return true
  }
  const onTitle = () => !!(find('new') && !find('play'))
  // 5. Every game saves when its page is hidden. That is the host's way to ask for a save at any moment.
  window.OBX = { save: () => window.dispatchEvent(new Event('pagehide')), tap }
  // 6. The one key no game uses opens the regional map.
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyK' && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT/.test(e.target.tagName)) {
      e.preventDefault()
      e.stopImmediatePropagation()
      host.map()
    }
  }, true)
  const until = (test, then, late = 1200) => {
    let n = 0
    const t = setInterval(() => {
      if (test()) clearInterval(t), then()
      else if (++n > late) clearInterval(t), host.failed(id)
    }, 50)
  }
  const live = () => {
    document.body.classList.add('ob-live')
    host.ready(id)
    // The host tells the player what the goal is while the game is paused, and notices when they look lost.
    for (const e of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(e, () => host.touched(), { capture: true, passive: true })
    let up = !!find(visit.pause) // some games come back on that card. Going on from it is not a pause
    const t = setInterval(() => {
      // Back on its title screen means the player quit, or the run ended. The regional map takes over.
      if (onTitle()) return clearInterval(t), host.title(id)
      if (!!find(visit.pause) !== up) host.paused(id, (up = !up))
    }, 250)
  }
  until(() => find('resume') || find('new'), () => {
    if (find('resume')) {
      tap('resume')
      // Some games come back on their pause card. One more press and it is in play.
      return void setTimeout(() => (tap('resume'), until(() => !onTitle(), live)), 350)
    }
    // No run yet: press through the game's own new-run screen, save, and let the host put the purse in.
    const steps = [...visit.first]
    const next = () => {
      const a = steps.shift()
      if (a) return until(() => find(a), () => (tap(a), setTimeout(next, 250)))
      until(() => (window.OBX.save(), host.born(id)), () => location.reload())
    }
    next()
  })
})()
