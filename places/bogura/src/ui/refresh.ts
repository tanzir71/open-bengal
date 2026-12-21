// Keep pressed controls, focus and scroll positions intact as the clock and gauges change.
const template = document.createElement('template')
function sync(node: Node, fresh: Node) {
  if (node.nodeType !== fresh.nodeType || node.nodeName !== fresh.nodeName) {
    node.parentNode!.replaceChild(fresh, node)
    return
  }
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.nodeValue !== fresh.nodeValue) node.nodeValue = fresh.nodeValue
    return
  }
  if (node instanceof Element && fresh instanceof Element) {
    for (let i = node.attributes.length - 1; i >= 0; i--) {
      const key = node.attributes[i].name
      if (!fresh.hasAttribute(key)) node.removeAttribute(key)
    }
    for (const attr of fresh.attributes)
      if (node.getAttribute(attr.name) !== attr.value) node.setAttribute(attr.name, attr.value)
    if (node.tagName === 'svg' && node.isEqualNode(fresh)) return
  }
  syncChildren(node, fresh)
}
function syncChildren(node: Node, fresh: Node) {
  let prev = node.firstChild,
    next = fresh.firstChild
  while (next) {
    const sibling = next.nextSibling
    if (prev) {
      const after = prev.nextSibling
      sync(prev, next)
      prev = after
    } else node.appendChild(next)
    next = sibling
  }
  while (prev) {
    const after = prev.nextSibling
    node.removeChild(prev)
    prev = after
  }
}
export function refreshUI(main: HTMLElement, s: string) {
  template.innerHTML = s
  syncChildren(main, template.content)
}
