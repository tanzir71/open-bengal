// The one place where the player is told what to do. It sits over the road and over every trade alike, lower left, where none of
// the eight games has anything but its gauges. It never takes a click or a key.
import { bangla, icon, panelCss } from './pixel'
import './pixel.css'
import './lower-third.css'
import type { Note } from '../life/notes'

let styled = false
export function makeLowerThird(box: HTMLElement, keyLabel: (key: string) => string) {
  if (!styled) document.head.append(Object.assign(document.createElement('style'), { textContent: panelCss() }))
  styled = true
  const el = document.createElement('aside')
  el.className = 'lower-third'
  el.setAttribute('role', 'status')
  box.append(el)
  let timer = 0,
    now: Note | null = null
  const hide = () => {
    clearTimeout(timer)
    now = null
    el.classList.remove('in')
  }
  return {
    get showing() {
      return now?.kind ?? null
    },
    hide,
    show(n: Note) {
      clearTimeout(timer)
      now = n
      const keys = n.keys.filter(([, what]) => what).map(([k, what]) => {
        const primary = k === n.primaryKey
        return `<span class="key${primary ? ' must' : ''}"><span class="cap">${primary ? keyLabel('Key' + k) : k}</span><span class="t-body">${what}</span></span>`
      })
      el.dataset.kind = n.kind
      el.innerHTML =
        n.kind === 'remind'
          ? `<div class="p-ink row g16"><span class="t-body">${n.goal}</span>${keys.join('')}</div>`
          : `<div class="p-ink row g16"><span class="badge p-mustard">${n.icon ? icon(n.icon as Parameters<typeof icon>[0]) : ''}</span><div class="col g6"><span class="row g8 who">${n.bn ? bangla(n.bn, 18) : ''}<span class="t-title must">${n.place ?? ''}</span><span class="t-body mut">${n.job ?? ''}</span></span><span class="t-title">${n.goal}</span>${keys.length ? `<span class="row g16 keys">${keys.join('')}</span>` : ''}</div></div>`
      el.classList.remove('in')
      void el.offsetWidth // start the steps again
      el.classList.add('in')
      // Count from the second frame it is on: a game that has just loaded can hold the first one for a while
      if (n.stayS) requestAnimationFrame(() => requestAnimationFrame(() => now === n && (timer = window.setTimeout(hide, n.stayS * 1000))))
    },
  }
}
