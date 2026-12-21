// Keep pointer targets and scroll positions stable as the tide ticks.
let fragment: HTMLTemplateElement
export function paint(root: HTMLElement, html: string) {
  fragment ??= document.createElement('template')
  fragment.innerHTML = html
  const nodes = fragment.content.children
  while (root.children.length > nodes.length) root.lastElementChild!.remove()
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i],
      prev = root.children[i]
    if (!prev) continue
    if (prev.isEqualNode(node)) {
      node.remove()
      continue
    }
    const work = prev.querySelector('.work-list')?.scrollTop
    const y = prev.scrollTop,
      x = prev.scrollLeft
    prev.replaceWith(node)
    if (work && node.querySelector('.work-list')) node.querySelector('.work-list')!.scrollTop = work
    if (y) node.scrollTop = y
    if (x) node.scrollLeft = x
  }
  // Remaining new nodes were beyond the previous child count.
  root.append(...fragment.content.children)
}
