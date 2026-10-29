/**
 * The value of `data-visual-prop`, which a component puts on the element that
 * shows one of its text props: the prop's name, or `name.N` for item N of a
 * list prop. A kebab-case name means the camelCase prop, as Vue reads
 * attributes. The editor, the server and the render check all read it here.
 */
export type PropMarker = { prop: string; index?: number }

export const camelProp = (name: string) => name.replace(/-([a-z\d])/g, (_, char: string) => char.toUpperCase())

export function parseMarker(value: string): PropMarker | undefined {
  const parsed = value.match(/^([a-z_$][\w$-]*)(?:\.(\d+))?$/i)
  return parsed ? { prop: camelProp(parsed[1]), ...(parsed[2] !== undefined && { index: Number(parsed[2]) }) } : undefined
}

export const formatMarker = ({ prop, index }: PropMarker) => index === undefined ? prop : `${prop}.${index}`
