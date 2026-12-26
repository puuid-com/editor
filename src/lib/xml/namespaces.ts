import { escapeAttr } from './entities'
import { isElement } from './model'
import type { XmlAttr, XmlElement, XmlNode } from './model'
import type { XmlRange } from './prefixes'
import type { TextChange } from './edit'

export function declaration(name: string) {
  return name === 'xmlns' || name.startsWith('xmlns:')
}

/** A name with at most one prefix, excluding namespace declarations. */
export function xmlName(name: string) {
  return (
    !declaration(name) &&
    /^[\p{L}_][\p{L}\p{N}\p{M}_.·-]*(?::[\p{L}_][\p{L}\p{N}\p{M}_.·-]*)?$/u.test(
      name,
    )
  )
}

export function dropAttribute(text: string, attr: XmlAttr): TextChange {
  let from = attr.from
  while (from > 0 && /\s/.test(text[from - 1])) from--
  return { from, to: attr.to, insert: '' }
}

/** Resolve at the point of use, including declarations on the element itself.
 * Default namespaces can change unprefixed descendants, so keep them intact.
 */
export function inspectNamespaces(nodes: Array<XmlNode>) {
  const missing: Array<XmlRange> = []
  const unused = new Set<XmlAttr>()
  const scope = new Map<string, XmlAttr>()
  function recordName(name: string, from: number) {
    const colon = name.indexOf(':')
    if (colon <= 0) return
    const prefix = name.slice(0, colon)
    if (prefix === 'xml') return
    const attr = scope.get(prefix)
    if (attr?.value) unused.delete(attr)
    else missing.push({ from, to: from + colon })
  }
  // QName-valued attributes (xsi:type, XPath expressions) and text can
  // reference a prefix without a corresponding element or attribute name.
  function keepReferences(value: string) {
    if (!value.includes(':')) return
    for (const match of value.matchAll(/([\p{L}_][\p{L}\p{N}\p{M}_.·-]*):/gu)) {
      const attr = scope.get(match[1])
      if (attr) unused.delete(attr)
    }
  }
  function visit(el: XmlElement) {
    const restore = new Map<string, XmlAttr | undefined>()
    for (const attr of el.attrs) {
      if (!attr.name.startsWith('xmlns:')) continue
      const prefix = attr.name.slice(6)
      restore.set(prefix, scope.get(prefix))
      scope.set(prefix, attr)
      if (prefix !== 'xml') unused.add(attr)
    }
    recordName(el.name, el.nameFrom)
    for (const attr of el.attrs) {
      if (declaration(attr.name)) continue
      recordName(attr.name, attr.nameFrom)
      keepReferences(attr.value)
    }
    for (const node of el.children) {
      if (isElement(node)) visit(node)
      else if (node.kind === 'text') keepReferences(node.value)
      else if (node.kind === 'cdata') keepReferences(node.raw)
    }
    for (const [prefix, attr] of restore) {
      if (attr) scope.set(prefix, attr)
      else scope.delete(prefix)
    }
  }
  for (const node of nodes) if (isElement(node)) visit(node)
  return { missing, unused }
}

/** Declare once on the smallest common ancestor of all selected elements. */
export function declareNamespace(
  root: XmlElement,
  elements: Array<XmlElement>,
  prefix: string,
  uri: string,
): Array<TextChange> {
  if (!elements.length) return []
  const start = elements[0].from
  const end = elements.reduce((max, el) => Math.max(max, el.to), 0)
  let parent = root
  for (;;) {
    const child = parent.children.find(
      (node) => isElement(node) && node.from <= start && node.to >= end,
    )
    if (!child || !isElement(child)) break
    parent = child
  }
  const name = 'xmlns:' + prefix
  if (parent.attrs.some((attr) => attr.name === name)) return []
  const from = parent.nameTo
  return [{ from, to: from, insert: ` ${name}="${escapeAttr(uri)}"` }]
}
