import { compileScript, parse } from 'vue/compiler-sfc'
import { ElementTypes, NodeTypes } from '@vue/compiler-dom'
import { camelProp, parseMarker, propName } from './visual-prop-marker.ts'

/**
 * A deck component that shows a text prop must mark the element showing it with
 * `data-visual-prop`, or the visual editor cannot save a change to it. This finds
 * the places it does not: `{{ label }}`, `{{ steps[1] }}` and the item of a
 * `v-for` over a text-list prop, where `label` is declared as `string` and
 * `steps` as `string[]`. SVG text is left alone; the editor does not edit it.
 */
export type PropTextProblem = { line: number; column: number; message: string }

type PropKind = 'string' | 'list'

// Babel 7 calls a node's type arguments `typeParameters`; Babel 8 calls them `typeArguments`.
const typeArguments = (node: any): any[] | undefined => (node?.typeArguments ?? node?.typeParameters)?.params

/** The props `defineProps` declares as text or a list of text, by name. */
function textProps(ast: any[]): Map<string, PropKind> {
  const found = new Map<string, PropKind>()
  const declarations = new Map<string, any>()
  for (const statement of ast) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    if (declaration?.type === 'TSInterfaceDeclaration') declarations.set(declaration.id.name, declaration.body.body)
    if (declaration?.type === 'TSTypeAliasDeclaration' && declaration.typeAnnotation.type === 'TSTypeLiteral')
      declarations.set(declaration.id.name, declaration.typeAnnotation.members)
  }
  const typeKind = (type: any): PropKind | undefined => {
    if (type?.type === 'TSStringKeyword') return 'string'
    if (type?.type === 'TSArrayType' && type.elementType.type === 'TSStringKeyword') return 'list'
    if (type?.type === 'TSTypeReference' && type.typeName.name === 'Array' && typeArguments(type)?.[0]?.type === 'TSStringKeyword') return 'list'
    if (type?.type === 'TSTypeOperator' && type.operator === 'readonly') return typeKind(type.typeAnnotation) === 'list' ? 'list' : undefined
    return undefined
  }
  const runtimeKind = (value: any): PropKind | undefined => {
    if (value?.type === 'Identifier') return value.name === 'String' ? 'string' : undefined
    if (value?.type === 'TSAsExpression' && value.expression.type === 'Identifier' && value.expression.name === 'Array')
      return typeKind(typeArguments(value.typeAnnotation)?.[0])
    if (value?.type === 'ObjectExpression') {
      const type = value.properties.find((property: any) => property.key?.name === 'type')
      return type && runtimeKind(type.value)
    }
    return undefined
  }
  const key = (node: any) => node.key?.type === 'Identifier' ? node.key.name : node.key?.type === 'StringLiteral' ? node.key.value : undefined
  const visit = (node: any) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(visit); return }
    if (node.type === 'CallExpression' && node.callee?.name === 'defineProps') {
      const typed = typeArguments(node)?.[0]
      const members = typed?.type === 'TSTypeLiteral' ? typed.members
        : typed?.type === 'TSTypeReference' ? declarations.get(typed.typeName.name) : undefined
      for (const member of members ?? []) {
        const kind = member.type === 'TSPropertySignature' && typeKind(member.typeAnnotation?.typeAnnotation)
        if (kind && key(member)) found.set(key(member), kind)
      }
      const runtime = node.arguments[0]
      if (runtime?.type === 'ObjectExpression') for (const property of runtime.properties) {
        const kind = property.type === 'ObjectProperty' && runtimeKind(property.value)
        if (kind && key(property)) found.set(key(property), kind)
      }
      return
    }
    // compileScript hangs its type resolution on nodes as `_`-keys, which point back into the tree.
    for (const [name, value] of Object.entries(node)) if (!name.startsWith('_') && !['loc', 'leadingComments', 'trailingComments'].includes(name)) visit(value)
  }
  visit(ast)
  return found
}

const vForSource = /^\s*\(?\s*([\w$]+)\s*(?:,\s*([\w$]+)\s*)?(?:,\s*[\w$]+\s*)?\)?\s+(?:in|of)\s+(.+?)\s*$/

/**
 * The text an interpolation shows, or a marker names: a prop, and for an item of
 * a list prop its index, as a number or the expression that computes it.
 * `index: null` is an item whose index the template does not name.
 */
type Shown = { prop: string; index?: string | null }

/**
 * An index the check can compare: a whole number, or one variable such as a v-for's
 * index. Anything else (`1+1`, `i - 1`) is undefined, since comparing it as written
 * would be wrong: `'steps.' + 1 + 1` names item 11, while `steps[1+1]` shows item 2.
 */
const indexOf = (expression: string) => /^\s*\d+\s*$/.test(expression) ? String(Number(expression))
  : /^\s*[a-z_$][\w$]*\s*$/i.test(expression) ? expression.trim() : undefined

const templateMarker = new RegExp(String.raw`^\`(${propName})\.\$\{(.+)\}\`$`, 'i')
const concatenatedMarker = new RegExp(String.raw`^['"](${propName})\.['"]\s*\+\s*(.+)$`, 'i')

/** What a `data-visual-prop` attribute names, if it is written in a form this can read. */
function markerNames(marker: any): Shown | undefined {
  const fromValue = (value: string): Shown | undefined => {
    const parsed = parseMarker(value)
    return parsed && { prop: parsed.prop, ...(parsed.index !== undefined && { index: String(parsed.index) }) }
  }
  if (marker.type === NodeTypes.ATTRIBUTE) return fromValue(marker.value?.content ?? '')
  const expression: string = marker.exp?.content.trim() ?? ''
  const quoted = expression.match(/^(['"`])([^'"`$]*)\1$/)
  if (quoted) return fromValue(quoted[2])
  // `steps.${i}` or 'steps.' + i
  const built = expression.match(templateMarker) ?? expression.match(concatenatedMarker)
  const index = built && indexOf(built[2])
  return built && index !== undefined ? { prop: camelProp(built[1]), index } : undefined
}

export function uneditablePropText(source: string, filename: string): PropTextProblem[] {
  const { descriptor } = parse(source, { filename })
  if (!descriptor.template?.ast || !descriptor.scriptSetup) return []
  let ast: any[]
  // A script that does not compile is reported by Vue itself.
  try { ast = compileScript(descriptor, { id: filename }).scriptSetupAst ?? [] }
  catch { return [] }
  const props = textProps(ast)
  if (!props.size) return []
  const named = (expression: string) => expression.trim().replace(/^props\./, '')
  const problems: PropTextProblem[] = []
  // `parent` is the element the text renders in: not the SFC root, nor a `<template v-if>` or `<template v-for>`.
  const walk = (node: any, aliases: Map<string, Shown>, inSvg: boolean, parent?: any) => {
    if (node.type === NodeTypes.INTERPOLATION && !inSvg) {
      const expression = node.content.content.trim()
      const item = expression.match(/^([\w$.]+)\s*\[(.+)\]$/)
      if (item && props.get(named(item[1])) === 'list' && indexOf(item[2]) === undefined) {
        problems.push({ line: node.loc.start.line, column: node.loc.start.column, message: `{{ ${expression} }} picks its item of "${named(item[1])}" with an expression the check cannot follow, so it cannot tell which item a marker should name. Use a number or a single variable as the index.` })
        return
      }
      const shown: Shown | undefined = props.get(named(expression)) === 'string' ? { prop: named(expression) }
        : item && props.get(named(item[1])) === 'list' ? { prop: named(item[1]), index: indexOf(item[2])! }
          : aliases.get(expression)
      if (!shown) return
      const { prop, index } = shown
      const where = { line: node.loc.start.line, column: node.loc.start.column }
      const example = index === undefined ? `data-visual-prop="${prop}"`
        : index !== null && /^\d+$/.test(index) ? `data-visual-prop="${prop}.${index}"`
          : `:data-visual-prop="\`${prop}.\${${index ?? 'i'}}\`"`
      if (!parent) {
        problems.push({ ...where, message: `{{ ${expression} }} shows the text prop "${prop}" outside an element, so it cannot be marked with data-visual-prop and the visual editor cannot save a change to it. Wrap it in a marked element: <span ${example}>{{ ${expression} }}</span>.` })
        return
      }
      const marker = parent.props?.find((attribute: any) => attribute.type === NodeTypes.ATTRIBUTE
        ? attribute.name === 'data-visual-prop'
        : attribute.name === 'bind' && attribute.arg?.content === 'data-visual-prop')
      const alone = parent.children.filter((child: any) => child.type !== NodeTypes.COMMENT
        && !(child.type === NodeTypes.TEXT && !child.content.trim())).length === 1
      const written = marker?.type === NodeTypes.ATTRIBUTE ? `data-visual-prop="${marker.value?.content ?? ''}"` : `:data-visual-prop="${marker?.exp?.content.trim() ?? ''}"`
      const names = marker && markerNames(marker)
      if (!marker)
        problems.push({ ...where, message: `{{ ${expression} }} shows the text prop "${prop}" without data-visual-prop, so the visual editor cannot save a change to it. Mark the element that shows it: <span ${example}>{{ ${expression} }}</span>.` })
      else if (!alone)
        problems.push({ ...where, message: `{{ ${expression} }} must be the only content of the element marked data-visual-prop, so the element's text is exactly the prop.` })
      else if (index === null)
        problems.push({ ...where, message: `{{ ${expression} }} is an item of "${prop}", but its v-for names no index of its own, so ${written} cannot be checked against it. Write v-for="(${expression}, i) in ${prop}" and mark the element ${example}.` })
      else if (!names && marker.type !== NodeTypes.ATTRIBUTE)
        problems.push({ ...where, message: `${written} is written in a form the check cannot read, so it cannot tell which text it names. Write it as ${example}.` })
      else if (names?.prop !== prop || names.index !== index)
        problems.push({ ...where, message: `${written} names another prop or item than {{ ${expression} }} shows. Mark it ${example}.` })
      return
    }
    if (node.type !== NodeTypes.ELEMENT && node.type !== NodeTypes.ROOT) return
    let scope = aliases
    const loop = node.props?.find((attribute: any) => attribute.type === NodeTypes.DIRECTIVE && attribute.name === 'for')
    const parsed = loop?.exp?.content.match(vForSource)
    if (parsed) {
      // The loop's names hide an outer item, or an outer item's index, of the same name.
      const declared = [parsed[1], parsed[2]].filter(Boolean)
      scope = new Map([...aliases].filter(([name]) => !declared.includes(name))
        .map(([name, shown]) => [name, shown.index && declared.includes(shown.index) ? { ...shown, index: null } : shown]))
      if (props.get(named(parsed[3])) === 'list') scope.set(parsed[1], { prop: named(parsed[3]), index: parsed[2] ?? null })
    }
    const svg = inSvg || node.tag === 'svg'
    const element = node.type === NodeTypes.ELEMENT && node.tagType !== ElementTypes.TEMPLATE
    for (const child of node.children ?? []) walk(child, scope, svg, element ? node : undefined)
  }
  walk(descriptor.template.ast, new Map(), false)
  return problems
}
