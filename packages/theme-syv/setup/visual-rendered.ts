import { Comment, Text } from 'vue'

/** The part of a Vue vnode this file reads. */
export interface RenderedNode {
  type: unknown
  el: any
  children?: unknown
}

/**
 * Puts an element's content back as Vue last rendered it, so a re-render of its
 * slide patches it cleanly. The editor types and formats text in the page itself,
 * and Vue patches an element's children one by one against what it last rendered:
 * text the editor added beside Vue's own would be kept and shown twice. Returns
 * false, leaving the content as it is, when it holds anything but elements and text.
 */
export function restoreRendered(vnode: RenderedNode): boolean {
  const { el, children } = vnode
  if (!el)
    return false
  if (vnode.type === Text || vnode.type === Comment) {
    if (el.data !== children)
      el.data = children
    return true
  }
  if (typeof vnode.type !== 'string')
    return false
  if (typeof children === 'string') {
    if (el.childNodes.length !== 1 || el.firstChild.nodeType !== 3 || el.textContent !== children)
      el.textContent = children
    return true
  }
  if (children == null) {
    if (el.childNodes.length)
      el.replaceChildren()
    return true
  }
  if (!Array.isArray(children) || !children.every(child => child && typeof child === 'object' && restoreRendered(child)))
    return false
  if (children.some((child, i) => el.childNodes[i] !== child.el) || el.childNodes.length !== children.length)
    el.replaceChildren(...children.map(child => child.el))
  return true
}

/** The vnode Vue last rendered an element from; Vue keeps it on the element in development. */
export const renderedVNode = (el: Element): RenderedNode | undefined => (el as any).__vnode
