import { Comment, Fragment, Text, isVNode, type VNode } from 'vue'

/**
 * Whether a slot renders something: not only comments or blank text. A slide body of only
 * HTML comments is a slot Vue calls filled, though it shows nothing (Vue's own fallback
 * content uses the same test, ensureValidVNode, without the blank text).
 */
export function hasSlotContent(vnodes: unknown): boolean {
  if (!Array.isArray(vnodes)) return false
  return vnodes.some((child) => {
    if (!isVNode(child)) return child !== null && child !== undefined && child !== false && String(child).trim() !== ''
    const node = child as VNode
    if (node.type === Comment) return false
    if (node.type === Text) return typeof node.children === 'string' && node.children.trim() !== ''
    if (node.type === Fragment) return hasSlotContent(node.children)
    return true
  })
}
